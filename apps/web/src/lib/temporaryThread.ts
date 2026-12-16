// FILE: temporaryThread.ts
// Purpose: Isolates temporary-thread auto-delete decisions from route lifecycle effects.
// Layer: Web route/domain helpers
// Exports: switch-aware resolver for temporary thread cleanup

import type { ThreadId } from "@spacevibe/contracts";
import type { DraftThreadState } from "../composerDraftStore";

export function resolveTemporaryThreadIdToDelete(input: {
  previousThreadId: ThreadId | null;
  nextThreadId: ThreadId | null;
  previousThreadWasTemporary?: boolean;
  draftThreadsByThreadId: Record<string, DraftThreadState | undefined>;
}): ThreadId | null {
  const previousThreadId = input.previousThreadId;
  if (!previousThreadId || previousThreadId === input.nextThreadId) {
    return null;
  }
  const previousDraftThread = input.draftThreadsByThreadId[previousThreadId];
  if (input.previousThreadWasTemporary !== true && previousDraftThread?.isTemporary !== true) {
    return null;
  }
  return previousThreadId;
}

/**
 * The composer offers the Temporary chat switch only while a chat can still be made
 * temporary: a local draft that is not a sidechat and has no messages. Offering it in a saved
 * thread would let one click delete that thread's history when the user leaves.
 */
export function shouldOfferTemporaryChatSwitch(input: {
  isLocalDraftThread: boolean;
  isSidechat: boolean;
  messageCount: number;
}): boolean {
  return input.isLocalDraftThread && !input.isSidechat && input.messageCount === 0;
}
