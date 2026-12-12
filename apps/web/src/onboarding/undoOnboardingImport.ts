// FILE: undoOnboardingImport.ts
// Purpose: Takes back an onboarding import: deletes the conversation copies it created, then
//          the projects that did not exist before it. The originals in Claude Code and Codex
//          are never touched. A copy the user has continued since the import stays, and so does
//          its project (the server only deletes a project with no conversations left). Each
//          item is tried on its own, so one failure does not strand the rest.
// Layer: Web domain helper

import type { NativeApi, ProjectId, ThreadId } from "@spacevibe/contracts";

import { reconcileDeletedThreadFromClient } from "~/lib/deletedThreadClientReconciliation";
import { deleteProjectFromClient } from "~/lib/projectDelete";
import { newCommandId } from "~/lib/utils";
import { useStore } from "~/store";

export interface OnboardingImportUndoResult {
  /** Items kept: continued since the import, or the server refused the delete. */
  readonly kept: number;
}

export async function undoOnboardingImport(input: {
  readonly api: Pick<NativeApi, "orchestration">;
  readonly threadIds: readonly ThreadId[];
  readonly projectIds: readonly ProjectId[];
  /** When the import finished; a copy updated after this was continued by the user. */
  readonly importedAt: string;
}): Promise<OnboardingImportUndoResult> {
  let kept = 0;
  for (const threadId of input.threadIds) {
    const thread = useStore.getState().sidebarThreadSummaryById[threadId];
    // Copies keep the source's timestamps, so any later update is the user's own work.
    const continued = (thread?.updatedAt ?? "") > input.importedAt;
    if (continued) {
      kept += 1;
      continue;
    }
    try {
      await input.api.orchestration.dispatchCommand({
        type: "thread.delete",
        commandId: newCommandId(),
        threadId,
      });
      void reconcileDeletedThreadFromClient({
        threadId,
        removeDeletedThreadFromClientState: useStore.getState().removeDeletedThreadFromClientState,
      });
    } catch {
      kept += 1;
    }
  }
  for (const projectId of input.projectIds) {
    try {
      await deleteProjectFromClient({
        api: input.api.orchestration,
        projectId,
        removeDeletedProjectFromClientState:
          useStore.getState().removeDeletedProjectFromClientState,
      });
    } catch {
      // Still holds a conversation (continued, or not deletable): it stays.
      kept += 1;
    }
  }
  return { kept };
}
