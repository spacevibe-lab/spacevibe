// FILE: useDesktopConfirmRequests.ts
// Purpose: Answers the desktop main process's confirm questions with the in-app confirm.
// Layer: Root web hook
// Depends on: the desktop bridge confirm IPC.

import { useEffect } from "react";

import { showConfirmDialogFallback } from "~/confirmDialogFallback";

/** Main asks the window that owns a confirm to show it in the app; this window always can. */
export function useDesktopConfirmRequests(): void {
  useEffect(() => {
    const subscribe = window.desktopBridge?.onConfirmRequest;
    const reply = window.desktopBridge?.replyConfirm;
    if (typeof subscribe !== "function" || typeof reply !== "function") return;
    const open = new Map<string, AbortController>();
    const unsubscribe = subscribe((message) => {
      if ("cancel" in message) {
        // Main gave up on this request and the native box answers: close ours without a reply.
        open.get(message.requestId)?.abort();
        return;
      }
      const controller = new AbortController();
      open.set(message.requestId, controller);
      reply({ requestId: message.requestId, phase: "ready" });
      void showConfirmDialogFallback(message.request, { signal: controller.signal }).then(
        (confirmed) => {
          const cancelled = controller.signal.aborted;
          open.delete(message.requestId);
          if (!cancelled) reply({ requestId: message.requestId, phase: "decision", confirmed });
        },
        () => {
          open.delete(message.requestId);
          reply({ requestId: message.requestId, phase: "decision", confirmed: false });
        },
      );
    });
    return unsubscribe;
  }, []);
}
