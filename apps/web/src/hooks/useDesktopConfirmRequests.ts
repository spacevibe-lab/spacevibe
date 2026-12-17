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
    return subscribe((message) => {
      reply({ requestId: message.requestId, phase: "ready" });
      void showConfirmDialogFallback(message.request).then(
        (confirmed) => reply({ requestId: message.requestId, phase: "decision", confirmed }),
        () => reply({ requestId: message.requestId, phase: "decision", confirmed: false }),
      );
    });
  }, []);
}
