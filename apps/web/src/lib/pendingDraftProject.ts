// FILE: pendingDraftProject.ts
// Purpose: Turns the folder a new-thread draft picked (not a project yet) into a real project, at
//          the moment the first message is sent or the user adds the folder without a chat.
// Layer: Web orchestration helper
// Exports: resolvePendingDraftProject, tryResolvePendingDraftProject, addPendingProjectWithoutChat

import type { NativeApi, ProjectId, ThreadId } from "@spacevibe/contracts";

import type { NewChatDefault } from "../appSettings";
import { useComposerDraftStore } from "../composerDraftStore";
import { readNativeApi } from "../nativeApi";
import { useStore } from "../store";
import {
  PROJECT_CREATE_EXISTING_SYNC_ERROR,
  PROJECT_CREATE_SYNC_ERROR,
  createOrRecoverProjectFromPath,
} from "./projectCreation";

interface PendingDraftProjectInput {
  threadId: ThreadId;
  newChatDefault: NewChatDefault;
  /** Defaults to the connected native API. */
  api?: NativeApi | undefined;
}

// A double send must not create the project twice; the second caller shares the first one's run.
const inFlightByThreadId = new Map<ThreadId, Promise<ProjectId>>();

async function createProjectForPendingDraft(
  input: PendingDraftProjectInput,
  pending: { root: string; createFolder: boolean },
): Promise<ProjectId> {
  const api = input.api ?? readNativeApi();
  if (!api) {
    throw new Error("App is still connecting. Try again in a moment.");
  }
  const creationResult = await createOrRecoverProjectFromPath({
    api,
    workspaceRoot: pending.root,
    createIfMissing: pending.createFolder,
    newChatDefault: input.newChatDefault,
    loadSnapshot: () => api.orchestration.getShellSnapshot().catch(() => null),
  });
  if (creationResult.snapshot) {
    useStore.getState().syncServerShellSnapshot(creationResult.snapshot);
  }
  if (!creationResult.created && !creationResult.project) {
    throw new Error(PROJECT_CREATE_EXISTING_SYNC_ERROR);
  }
  if (!creationResult.project) {
    throw new Error(PROJECT_CREATE_SYNC_ERROR);
  }
  const projectId = creationResult.project.id;
  // The draft may have been discarded while the server worked; the project stays either way.
  // Branch, worktree and the staged folder belong to the old project, so the move resets them.
  useComposerDraftStore.getState().moveDraftThreadToProject(input.threadId, projectId, {
    envMode: "local",
    worktreePath: null,
    branch: null,
    lastKnownPr: null,
    workingDirectory: null,
    pendingProject: null,
  });
  return projectId;
}

/**
 * Creates (or recovers) the project for a draft's pending folder, moves the draft to it and clears
 * the pending state. Returns the project id, or null when the draft has no pending folder. Throws
 * when creation fails; the draft keeps its pending folder so the caller can retry.
 *
 * Draft promotion paths call this before they read anything from the project.
 */
export function resolvePendingDraftProject(
  input: PendingDraftProjectInput,
): Promise<ProjectId | null> {
  const running = inFlightByThreadId.get(input.threadId);
  if (running) {
    return running;
  }
  const pending =
    useComposerDraftStore.getState().draftThreadsByThreadId[input.threadId]?.pendingProject;
  if (!pending) {
    return Promise.resolve(null);
  }
  const run = createProjectForPendingDraft(input, pending).finally(() => {
    inFlightByThreadId.delete(input.threadId);
  });
  inFlightByThreadId.set(input.threadId, run);
  return run;
}

export type PendingDraftProjectOutcome =
  | { kind: "none" }
  | { kind: "resolved"; projectId: ProjectId }
  | { kind: "failed"; message: string };

/**
 * Same as resolvePendingDraftProject, but reports a failure as a value. Send paths use it so the
 * error goes through their own handling and a React component never needs a try block for it.
 */
export async function tryResolvePendingDraftProject(
  input: PendingDraftProjectInput,
): Promise<PendingDraftProjectOutcome> {
  try {
    const projectId = await resolvePendingDraftProject(input);
    return projectId === null ? { kind: "none" } : { kind: "resolved", projectId };
  } catch (error) {
    return {
      kind: "failed",
      message: error instanceof Error ? error.message : "Failed to create the project.",
    };
  }
}

/**
 * "Add without a chat": creates the pending folder's project at once and clears the pending state.
 * The draft moves to the new project like it does on send.
 */
export async function addPendingProjectWithoutChat(
  input: PendingDraftProjectInput,
): Promise<ProjectId> {
  const projectId = await resolvePendingDraftProject(input);
  if (!projectId) {
    throw new Error("There is no picked folder to add.");
  }
  return projectId;
}
