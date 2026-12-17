import { type ThreadId } from "@spacevibe/contracts";
import { useCallback, useEffect, useState } from "react";

import { selectThreadTerminalState, useTerminalStateStore } from "../../terminalStateStore";
import { type Thread } from "../../types";
import {
  confirmTerminalTabClose,
  resolveTerminalCloseTitle,
  shouldPromptForTerminalClose,
} from "../../lib/terminalCloseConfirmation";
import { readNativeApi } from "../../nativeApi";
import { isTerminalStripFocused } from "../../lib/terminalFocus";
import { shouldAutoDeleteTerminalThreadOnLastClose } from "../ChatView.logic";
import { randomTerminalId } from "../terminal/terminalIds";
import { toastManager } from "../ui/toast";
import { disposeAndCloseTerminalSession } from "../terminal/terminalSession";
import { registerWorkspaceTerminalCreation } from "../../lib/hosts/workspaceCommands";

type AutoDeleteCandidateThread = Pick<
  Thread,
  "activities" | "latestTurn" | "messages" | "proposedPlans" | "session" | "title"
>;

interface UseChatTerminalControllerInput {
  readonly threadId: ThreadId;
  readonly activeThreadId: ThreadId | null;
  readonly activeThread: AutoDeleteCandidateThread | null | undefined;
  readonly activeProjectPresent: boolean;
  /** The editor's chat rail has no room to split, so its terminal fills the rail. */
  readonly isEditorRail: boolean;
  readonly isFocusedPane: boolean;
  readonly isServerThread: boolean;
  readonly confirmTerminalClose: boolean;
  readonly onDeletePlaceholderThread: (threadId: ThreadId) => Promise<void> | void;
}

export function useChatTerminalController({
  threadId,
  activeThreadId,
  activeThread,
  activeProjectPresent,
  isEditorRail,
  isFocusedPane,
  isServerThread,
  confirmTerminalClose,
  onDeletePlaceholderThread,
}: UseChatTerminalControllerInput) {
  const terminalState = useTerminalStateStore((state) =>
    selectThreadTerminalState(state.terminalStateByThreadId, threadId),
  );
  const setTerminalOpenInStore = useTerminalStateStore((state) => state.setTerminalOpen);
  const setPresentationModeInStore = useTerminalStateStore(
    (state) => state.setTerminalPresentationMode,
  );
  const setWorkspaceLayoutInStore = useTerminalStateStore(
    (state) => state.setTerminalWorkspaceLayout,
  );
  const openChatThreadPageInStore = useTerminalStateStore((state) => state.openChatThreadPage);
  const openTerminalThreadPageInStore = useTerminalStateStore(
    (state) => state.openTerminalThreadPage,
  );
  const addTerminalInStore = useTerminalStateStore((state) => state.addTerminal);
  const closeWorkspaceChatInStore = useTerminalStateStore((state) => state.closeWorkspaceChat);
  const setWorkspaceTabInStore = useTerminalStateStore((state) => state.setTerminalWorkspaceTab);
  const setTerminalMetadataInStore = useTerminalStateStore((state) => state.setTerminalMetadata);
  const setTerminalActivityInStore = useTerminalStateStore((state) => state.setTerminalActivity);
  const openFullWidthTerminalInStore = useTerminalStateStore(
    (state) => state.openNewFullWidthTerminal,
  );
  const setActiveTerminalInStore = useTerminalStateStore((state) => state.setActiveTerminal);
  const closeTerminalInStore = useTerminalStateStore((state) => state.closeTerminal);
  // `threadId` is the thread whose terminal the user last asked for. Switching threads clears
  // it, so a strip that is merely restored does not take the keyboard from the composer.
  const [focusRequest, setFocusRequest] = useState<{ id: number; threadId: ThreadId | null }>({
    id: 0,
    threadId: null,
  });
  if (focusRequest.threadId !== null && focusRequest.threadId !== activeThreadId) {
    setFocusRequest({ id: focusRequest.id, threadId: null });
  }
  const requestTerminalFocus = useCallback(() => {
    setFocusRequest((current) => ({ id: current.id + 1, threadId: activeThreadId }));
  }, [activeThreadId]);

  const terminalWorkspaceOpen =
    terminalState.presentationMode === "workspace" && terminalState.terminalOpen;
  // Keybinding context: which side of the workspace the user last chose.
  const terminalWorkspaceTerminalTabActive =
    terminalWorkspaceOpen &&
    (terminalState.workspaceLayout === "terminal-only" ||
      terminalState.workspaceActiveTab === "terminal");
  // A chat thread gets the strip, which stays on screen while the chat has the keyboard.
  // Terminal-first threads and the editor's chat rail keep the full-column terminal.
  const terminalFillsColumn = isEditorRail || terminalState.entryPoint === "terminal";
  const terminalVisible = terminalFillsColumn
    ? terminalWorkspaceTerminalTabActive
    : terminalWorkspaceOpen;
  const terminalMaximized =
    terminalVisible && (terminalFillsColumn || terminalState.workspaceLayout === "terminal-only");
  const terminalAutoFocus =
    terminalMaximized ||
    (focusRequest.threadId !== null && focusRequest.threadId === activeThreadId);
  const terminalWorkspaceChatTabActive =
    terminalWorkspaceOpen &&
    terminalState.workspaceLayout === "both" &&
    terminalState.workspaceActiveTab === "chat";

  const setTerminalOpen = useCallback(
    (open: boolean) => {
      if (activeThreadId) setTerminalOpenInStore(activeThreadId, open);
    },
    [activeThreadId, setTerminalOpenInStore],
  );
  const setTerminalPresentationMode = useCallback(
    (mode: "drawer" | "workspace") => {
      if (activeThreadId) setPresentationModeInStore(activeThreadId, mode);
    },
    [activeThreadId, setPresentationModeInStore],
  );
  const setTerminalWorkspaceLayout = useCallback(
    (layout: "both" | "terminal-only") => {
      if (activeThreadId) setWorkspaceLayoutInStore(activeThreadId, layout);
    },
    [activeThreadId, setWorkspaceLayoutInStore],
  );
  const setTerminalWorkspaceTab = useCallback(
    (tab: "terminal" | "chat") => {
      if (activeThreadId) setWorkspaceTabInStore(activeThreadId, tab);
    },
    [activeThreadId, setWorkspaceTabInStore],
  );
  const showTerminal = useCallback(() => {
    // A chat thread always reopens as the strip, even if it was maximized when last closed.
    if (terminalState.entryPoint === "chat") setTerminalWorkspaceLayout("both");
    setTerminalPresentationMode("workspace");
    requestTerminalFocus();
  }, [
    requestTerminalFocus,
    setTerminalPresentationMode,
    setTerminalWorkspaceLayout,
    terminalState.entryPoint,
  ]);
  const focusTerminal = useCallback(() => {
    setTerminalWorkspaceTab("terminal");
    requestTerminalFocus();
  }, [requestTerminalFocus, setTerminalWorkspaceTab]);
  const toggleTerminalVisibility = useCallback(() => {
    if (terminalVisible) {
      setTerminalOpen(false);
    } else {
      showTerminal();
    }
  }, [setTerminalOpen, showTerminal, terminalVisible]);
  const toggleTerminalMaximized = useCallback(() => {
    setTerminalWorkspaceLayout(
      terminalState.workspaceLayout === "terminal-only" ? "both" : "terminal-only",
    );
    requestTerminalFocus();
  }, [requestTerminalFocus, setTerminalWorkspaceLayout, terminalState.workspaceLayout]);
  const addTerminalTab = useCallback(() => {
    if (!activeThreadId) return;
    addTerminalInStore(activeThreadId, randomTerminalId());
    requestTerminalFocus();
  }, [activeThreadId, addTerminalInStore, requestTerminalFocus]);
  const createTerminalFromShortcut = useCallback(() => {
    if (!activeThreadId) return;
    if (terminalVisible && !terminalFillsColumn) {
      addTerminalTab();
    } else if (terminalWorkspaceOpen) {
      focusTerminal();
    } else {
      showTerminal();
    }
  }, [
    activeThreadId,
    addTerminalTab,
    focusTerminal,
    showTerminal,
    terminalFillsColumn,
    terminalVisible,
    terminalWorkspaceOpen,
  ]);
  const openNewFullWidthTerminal = useCallback(() => {
    if (!activeThreadId || !activeProjectPresent) return;
    openFullWidthTerminalInStore(activeThreadId);
    requestTerminalFocus();
  }, [activeProjectPresent, activeThreadId, openFullWidthTerminalInStore, requestTerminalFocus]);

  useEffect(() => {
    if (!isFocusedPane) return;
    return registerWorkspaceTerminalCreation(createTerminalFromShortcut);
  }, [createTerminalFromShortcut, isFocusedPane]);

  useEffect(() => {
    const onMenuAction = window.desktopBridge?.onMenuAction;
    if (typeof onMenuAction !== "function" || !isFocusedPane) return;
    return onMenuAction((action) => {
      if (action === "new-terminal-tab") createTerminalFromShortcut();
    });
  }, [createTerminalFromShortcut, isFocusedPane]);

  const activateTerminal = useCallback(
    (terminalId: string) => {
      if (!activeThreadId) return;
      setActiveTerminalInStore(activeThreadId, terminalId);
      requestTerminalFocus();
    },
    [activeThreadId, requestTerminalFocus, setActiveTerminalInStore],
  );
  const closeTerminal = useCallback(
    async (terminalId: string) => {
      const api = readNativeApi();
      if (!activeThreadId || !api) return;
      const isFinalTerminal = terminalState.terminalIds.length <= 1;
      const shouldDeletePlaceholderThread = shouldAutoDeleteTerminalThreadOnLastClose({
        isLastTerminal: isFinalTerminal,
        isServerThread,
        terminalEntryPoint: terminalState.entryPoint,
        thread: activeThread,
      });
      const confirmed = await confirmTerminalTabClose({
        api,
        enabled: shouldPromptForTerminalClose({
          confirmationEnabled: confirmTerminalClose,
          runningTerminalIds: terminalState.runningTerminalIds,
          terminalAttentionStatesById: terminalState.terminalAttentionStatesById,
          terminalId,
        }),
        terminalTitle: resolveTerminalCloseTitle({
          terminalId,
          terminalLabelsById: terminalState.terminalLabelsById,
          terminalTitleOverridesById: terminalState.terminalTitleOverridesById,
        }),
        willDeleteThread: shouldDeletePlaceholderThread,
      });
      if (!confirmed) return;
      try {
        await disposeAndCloseTerminalSession({
          api,
          threadId: activeThreadId,
          terminalId,
          requireStructuredClose: true,
        });
      } catch (error) {
        toastManager.add({
          type: "error",
          title: "Unable to close terminal",
          description: error instanceof Error ? error.message : "Please try again.",
        });
        return;
      }
      closeTerminalInStore(activeThreadId, terminalId);
      requestTerminalFocus();
      if (shouldDeletePlaceholderThread) {
        void onDeletePlaceholderThread(activeThreadId);
      }
    },
    [
      activeThread,
      activeThreadId,
      closeTerminalInStore,
      confirmTerminalClose,
      isServerThread,
      onDeletePlaceholderThread,
      requestTerminalFocus,
      terminalState.entryPoint,
      terminalState.runningTerminalIds,
      terminalState.terminalAttentionStatesById,
      terminalState.terminalIds.length,
      terminalState.terminalLabelsById,
      terminalState.terminalTitleOverridesById,
    ],
  );
  const handleTerminalSessionExited = useCallback(
    (terminalId: string) => {
      if (!activeThreadId) return;
      const isFinalTerminal = terminalState.terminalIds.length <= 1;
      disposeAndCloseTerminalSession({
        api: readNativeApi(),
        threadId: activeThreadId,
        terminalId,
        clearHistoryBeforeClose: isFinalTerminal,
        processAlreadyExited: true,
      });
      // A shell can end while the user is typing to the agent. Then the shell that takes its
      // place must not take the keyboard, or the rest of the message would run as a command.
      const stripHadFocus = isTerminalStripFocused(activeThreadId);
      closeTerminalInStore(activeThreadId, terminalId);
      if (stripHadFocus) {
        requestTerminalFocus();
      } else {
        setFocusRequest((current) => ({ id: current.id, threadId: null }));
      }
    },
    [activeThreadId, closeTerminalInStore, requestTerminalFocus, terminalState.terminalIds.length],
  );
  const closeActiveWorkspaceView = useCallback(() => {
    if (!activeThreadId || !terminalWorkspaceOpen) return;
    if (
      terminalFillsColumn &&
      terminalState.workspaceLayout === "both" &&
      terminalState.workspaceActiveTab === "chat"
    ) {
      if (terminalState.entryPoint === "chat") {
        setTerminalOpen(false);
      } else {
        closeWorkspaceChatInStore(activeThreadId);
      }
      return;
    }
    void closeTerminal(terminalState.activeTerminalId);
  }, [
    activeThreadId,
    closeTerminal,
    closeWorkspaceChatInStore,
    setTerminalOpen,
    terminalFillsColumn,
    terminalState.activeTerminalId,
    terminalState.entryPoint,
    terminalState.workspaceActiveTab,
    terminalState.workspaceLayout,
    terminalWorkspaceOpen,
  ]);

  return {
    terminalState,
    terminalFocusRequestId: focusRequest.id,
    requestTerminalFocus,
    terminalWorkspaceOpen,
    terminalWorkspaceTerminalTabActive,
    terminalWorkspaceChatTabActive,
    terminalFillsColumn,
    terminalVisible,
    terminalMaximized,
    terminalAutoFocus,
    setTerminalOpen,
    setTerminalPresentationMode,
    setTerminalWorkspaceLayout,
    setTerminalWorkspaceTab,
    setTerminalMetadataInStore,
    setTerminalActivityInStore,
    openChatThreadPageInStore,
    openTerminalThreadPageInStore,
    setActiveTerminalInStore,
    toggleTerminalVisibility,
    toggleTerminalMaximized,
    focusTerminal,
    addTerminalTab,
    createTerminalFromShortcut,
    openNewFullWidthTerminal,
    activateTerminal,
    closeTerminal,
    handleTerminalSessionExited,
    closeActiveWorkspaceView,
  };
}
