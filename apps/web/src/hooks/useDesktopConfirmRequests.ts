// FILE: useDesktopConfirmRequests.ts
// Purpose: Answers the desktop main process's confirm questions with the in-app confirm.
// Layer: Root web hook
// Depends on: the desktop bridge confirm IPC and the in-app confirm switch.

import { useEffect } from "react";

import { isInAppConfirmEnabled, showConfirmDialogFallback } from "~/confirmDialogFallback";

/**
 * Main asks the window that owns a confirm to show it in the app. With the `in-app-confirm`
 * switch off this window answers "unsupported" and main falls back to the native box, so the
 * switch state never has to reach the main process.
 */
export function useDesktopConfirmRequests(): void {
  useEffect(() => {
    const subscribe = window.desktopBridge?.onConfirmRequest;
    const reply = window.desktopBridge?.replyConfirm;
    if (typeof subscribe !== "function" || typeof reply !== "function") return;
    return subscribe((message) => {
      if (!isInAppConfirmEnabled()) {
        reply({ requestId: message.requestId, phase: "unsupported" });
        return;
      }
      reply({ requestId: message.requestId, phase: "ready" });
      void showConfirmDialogFallback(message.request).then(
        (confirmed) => reply({ requestId: message.requestId, phase: "decision", confirmed }),
        () => reply({ requestId: message.requestId, phase: "decision", confirmed: false }),
      );
    });
  }, []);
}
