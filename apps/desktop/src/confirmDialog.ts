import type { ConfirmRequest } from "@spacevibe/contracts";
import { type BrowserWindow, dialog } from "electron";
import { t } from "./i18n";
import { DESKTOP_IPC_CHANNELS } from "./ipcChannels";
import {
  clipConfirmRequest,
  confirmRequestFromLegacyMessage,
} from "@spacevibe/shared/confirmRequest";
import { confirmRequestToNativeMessage, type RendererConfirmBroker } from "./rendererConfirm";

const CONFIRM_BUTTON_INDEX = 1;

/** The native No/Yes box: the fallback when no window can show the in-app confirm. */
export async function showDesktopConfirmDialog(
  input: string | ConfirmRequest,
  ownerWindow: BrowserWindow | null,
): Promise<boolean> {
  const message = typeof input === "string" ? input : confirmRequestToNativeMessage(input);
  const normalizedMessage = message.trim();
  if (normalizedMessage.length === 0) {
    return false;
  }

  const options = {
    type: "question" as const,
    buttons: [t("desktop:common_no"), t("desktop:common_yes")],
    defaultId: CONFIRM_BUTTON_INDEX,
    cancelId: 0,
    noLink: true,
    message: normalizedMessage,
  };
  const result = ownerWindow
    ? await dialog.showMessageBox(ownerWindow, options)
    : await dialog.showMessageBox(options);
  return result.response === CONFIRM_BUTTON_INDEX;
}

/**
 * Calls `onGone` when the window or its page can no longer answer: closed, destroyed, reloaded
 * or navigated away (the in-app confirm lives in the page and is gone with it), or crashed.
 */
function watchRendererGone(ownerWindow: BrowserWindow, onGone: () => void): () => void {
  const contents = ownerWindow.webContents;
  ownerWindow.once("closed", onGone);
  contents.once("destroyed", onGone);
  // Not `did-start-loading`: it is the tab spinner and also starts for a subframe (a remote
  // workspace iframe) while the page, and its confirm, are still there.
  const onNavigationStart = (details: {
    readonly isMainFrame: boolean;
    readonly isSameDocument: boolean;
  }) => {
    if (details.isMainFrame && !details.isSameDocument) onGone();
  };
  contents.on("did-start-navigation", onNavigationStart);
  contents.once("render-process-gone", onGone);
  return () => {
    ownerWindow.removeListener("closed", onGone);
    contents.removeListener("destroyed", onGone);
    contents.removeListener("did-start-navigation", onNavigationStart);
    contents.removeListener("render-process-gone", onGone);
  };
}

/**
 * Asks the owner window's renderer to show the in-app confirm and resolves with its answer. With
 * no ready window (missing, destroyed, no ack in time, reload or crash), the native box answers
 * instead.
 */
export async function confirmInDesktop(
  input: string | ConfirmRequest,
  ownerWindow: BrowserWindow | null,
  broker: RendererConfirmBroker,
): Promise<boolean> {
  // Clipped to the contract caps: the renderer validates what it receives, and a long thread title
  // must not turn a valid action into a silent "no".
  const request = clipConfirmRequest(
    typeof input === "string" ? confirmRequestFromLegacyMessage(input) : input,
  );
  if (request.title.trim().length === 0) return false;
  if (ownerWindow && !ownerWindow.isDestroyed() && !ownerWindow.webContents.isDestroyed()) {
    const answer = await broker.ask({
      request,
      targetId: ownerWindow.webContents.id,
      send: (message) => ownerWindow.webContents.send(DESKTOP_IPC_CHANNELS.confirmRequest, message),
      isRendererAvailable: () =>
        !ownerWindow.isDestroyed() && !ownerWindow.webContents.isDestroyed(),
      watchGone: (onGone) => watchRendererGone(ownerWindow, onGone),
    });
    if (answer !== null) return answer;
  }
  return showDesktopConfirmDialog(input, ownerWindow);
}

/** Keep ordinary closes behind one confirmation, without changing app quit policy. */
export function guardDesktopWindowClose(
  window: BrowserWindow,
  message: string | (() => string),
  shouldConfirm: () => boolean,
  confirm: (message: string, window: BrowserWindow) => Promise<boolean> = showDesktopConfirmDialog,
): void {
  let confirmed = false;
  let pending = false;
  window.on("close", (event) => {
    if (confirmed) {
      confirmed = false;
      return;
    }
    if (!shouldConfirm()) return;
    event.preventDefault();
    if (pending) return;
    pending = true;
    void confirm(typeof message === "function" ? message() : message, window)
      .then((allowed) => {
        if (allowed && !window.isDestroyed()) {
          confirmed = true;
          window.close();
        }
      })
      .catch((error) => {
        console.warn("[desktop] Failed to confirm window close", error);
      })
      .finally(() => {
        pending = false;
      });
  });
}
