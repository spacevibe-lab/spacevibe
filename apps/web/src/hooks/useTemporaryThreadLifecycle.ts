// FILE: useTemporaryThreadLifecycle.ts
// Purpose: Deletes temporary threads when focus leaves them.
// Layer: Web route lifecycle hook
// Exports: useTemporaryThreadLifecycle, keepTemporaryThread, setDraftThreadTemporary

import type { ThreadId } from "@spacevibe/contracts";
import { useEffect, useRef } from "react";
import { useComposerDraftStore } from "../composerDraftStore";
import { reconcileDeletedThreadFromClient } from "../lib/deletedThreadClientReconciliation";
import { resolveTemporaryThreadIdToDelete } from "../lib/temporaryThread";
import { newCommandId } from "../lib/utils";
import { readNativeApi } from "../nativeApi";
import { useSplitViewStore } from "../splitViewStore";
import { useStore } from "../store";
import { useTemporaryThreadStore } from "../temporaryThreadStore";
import { useTerminalStateStore } from "../terminalStateStore";
import { getThreadFromState } from "../threadDerivation";

/**
 * Turns a temporary chat back into a saved one. The hook below re-reads "was temporary" only
 * when the marker store changes, and a reload drops the marker while the draft keeps its flag,
 * so this marks before it clears: clearing alone would change nothing and the hook would still
 * delete the chat on leave.
 */
export function keepTemporaryThread(threadId: ThreadId): void {
  const drafts = useComposerDraftStore.getState();
  if (drafts.getDraftThread(threadId)) {
    drafts.setDraftThreadContext(threadId, { isTemporary: false });
  }
  const temporary = useTemporaryThreadStore.getState();
  temporary.markTemporaryThread(threadId);
  temporary.clearTemporaryThread(threadId);
}

/**
 * Turns "Don't save" on or off for a draft. Off goes through `keepTemporaryThread`, because
 * clearing the marker alone changes nothing after a reload and the chat would still be deleted.
 */
export function setDraftThreadTemporary(threadId: ThreadId, temporary: boolean): void {
  if (!temporary) {
    keepTemporaryThread(threadId);
    return;
  }
  useComposerDraftStore.getState().setDraftThreadContext(threadId, { isTemporary: true });
  useTemporaryThreadStore.getState().markTemporaryThread(threadId);
}

export function useTemporaryThreadLifecycle(activeThreadId: ThreadId | null): void {
  const clearDraftThread = useComposerDraftStore((store) => store.clearDraftThread);
  const clearTerminalState = useTerminalStateStore((store) => store.clearTerminalState);
  const removeThreadFromSplitViews = useSplitViewStore((store) => store.removeThreadFromSplitViews);
  const temporaryThreadIds = useTemporaryThreadStore((store) => store.temporaryThreadIds);
  const clearTemporaryThread = useTemporaryThreadStore((store) => store.clearTemporaryThread);
  const initialDraftIsTemporary = useComposerDraftStore(
    (store) =>
      activeThreadId !== null && store.draftThreadsByThreadId[activeThreadId]?.isTemporary === true,
  );
  const previousThreadStateRef = useRef<{
    threadId: ThreadId | null;
    wasTemporary: boolean;
  }>({
    threadId: activeThreadId,
    wasTemporary:
      (activeThreadId ? temporaryThreadIds[activeThreadId] === true : false) ||
      initialDraftIsTemporary,
  });
  const disposingThreadIdsRef = useRef<Set<ThreadId>>(new Set());

  useEffect(() => {
    const previousThreadState = previousThreadStateRef.current;
    const draftThreadsByThreadId = useComposerDraftStore.getState().draftThreadsByThreadId;
    previousThreadStateRef.current = {
      threadId: activeThreadId,
      wasTemporary: activeThreadId
        ? temporaryThreadIds[activeThreadId] === true ||
          draftThreadsByThreadId[activeThreadId]?.isTemporary === true
        : false,
    };

    const temporaryThreadId = resolveTemporaryThreadIdToDelete({
      previousThreadId: previousThreadState.threadId,
      nextThreadId: activeThreadId,
      previousThreadWasTemporary: previousThreadState.wasTemporary,
      draftThreadsByThreadId,
    });
    if (!temporaryThreadId || disposingThreadIdsRef.current.has(temporaryThreadId)) {
      return;
    }

    disposingThreadIdsRef.current.add(temporaryThreadId);
    void disposeTemporaryThread({
      temporaryThreadId,
      disposingThreadIds: disposingThreadIdsRef.current,
      clearDraftThread,
      clearTerminalState,
      removeThreadFromSplitViews,
      clearTemporaryThread,
    });
  }, [
    activeThreadId,
    clearDraftThread,
    clearTerminalState,
    clearTemporaryThread,
    removeThreadFromSplitViews,
    temporaryThreadIds,
  ]);
}

// Module-level so the try/finally stays outside the compiled hook body —
// React Compiler does not yet support try/finally and would otherwise skip
// optimizing the whole hook.
async function disposeTemporaryThread(input: {
  temporaryThreadId: ThreadId;
  disposingThreadIds: Set<ThreadId>;
  clearDraftThread: (threadId: ThreadId) => void;
  clearTerminalState: (threadId: ThreadId) => void;
  removeThreadFromSplitViews: (threadId: ThreadId) => void;
  clearTemporaryThread: (threadId: ThreadId) => void;
}): Promise<void> {
  const { temporaryThreadId } = input;
  try {
    const api = readNativeApi();
    const storeState = useStore.getState();
    const serverThread = getThreadFromState(storeState, temporaryThreadId) ?? null;

    if (api) {
      if (serverThread?.session && serverThread.session.status !== "closed") {
        await api.orchestration
          .dispatchCommand({
            type: "thread.session.stop",
            commandId: newCommandId(),
            threadId: temporaryThreadId,
            createdAt: new Date().toISOString(),
          })
          .catch(() => undefined);
      }

      await api.terminal
        .close({ threadId: temporaryThreadId, deleteHistory: true })
        .catch(() => undefined);

      if (serverThread) {
        const deletedOnServer = await api.orchestration
          .dispatchCommand({
            type: "thread.delete",
            commandId: newCommandId(),
            threadId: temporaryThreadId,
          })
          .then(() => true)
          .catch(() => false);
        if (deletedOnServer) {
          void reconcileDeletedThreadFromClient({
            threadId: temporaryThreadId,
            removeDeletedThreadFromClientState:
              useStore.getState().removeDeletedThreadFromClientState,
          });
        }
      }
    }

    input.clearDraftThread(temporaryThreadId);
    input.clearTerminalState(temporaryThreadId);
    input.removeThreadFromSplitViews(temporaryThreadId);
    input.clearTemporaryThread(temporaryThreadId);
  } finally {
    input.disposingThreadIds.delete(temporaryThreadId);
  }
}
