// FILE: confirmDialogFallback.ts
// Purpose: Shows the in-app confirm for every confirmation that comes from the web or the native bridge.
// Layer: UI helper
// Depends on: InAppConfirmDialog and the document body.

import type { ConfirmRequest } from "@spacevibe/contracts";
import { createElement } from "react";
import { createRoot } from "react-dom/client";

import { InAppConfirmDialog } from "./components/InAppConfirmDialog";
import { confirmRequestFromLegacyMessage } from "./lib/confirmRequest";
import { notifyNativeSurfaceOcclusionChange } from "./lib/nativeSurfaceOcclusion";

// One modal at a time: a second confirm requested while one is open waits until the first has
// answered and left the screen, so Escape and Enter always answer the only dialog on screen and
// no confirm hides behind another.
let confirmQueueTail: Promise<unknown> = Promise.resolve();

/**
 * Shows a confirm and resolves with the answer. A plain string keeps working everywhere; a
 * `ConfirmRequest` names its action. Confirms requested together are shown one after the other,
 * in request order.
 */
export function showConfirmDialogFallback(input: string | ConfirmRequest): Promise<boolean> {
  const turn = confirmQueueTail.then(() => showInAppConfirm(input));
  confirmQueueTail = turn.then(
    ({ closed }) => closed,
    () => undefined,
  );
  return turn.then(({ answer }) => answer);
}

interface ShownConfirm {
  readonly answer: Promise<boolean>;
  /** Settles once the dialog is off the screen, which is when the next confirm may open. */
  readonly closed: Promise<unknown>;
}

function showInAppConfirm(input: string | ConfirmRequest): ShownConfirm {
  const request = typeof input === "string" ? confirmRequestFromLegacyMessage(input) : input;
  let answer!: Promise<boolean>;
  const closed = new Promise<void>((resolveClosed) => {
    answer = new Promise<boolean>((resolve) => {
      const host = document.createElement("div");
      host.dataset.slot = "in-app-confirm-host";
      document.body.appendChild(host);
      const root = createRoot(host);
      root.render(
        createElement(InAppConfirmDialog, {
          request,
          onAnswer: resolve,
          onClosed: () => {
            root.unmount();
            host.remove();
            notifyNativeSurfaceOcclusionChange();
            resolveClosed();
          },
        }),
      );
    });
  });
  return { answer, closed };
}
