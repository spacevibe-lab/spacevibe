// FILE: confirmDialogFallback.ts
// Purpose: Shows the in-app confirm for every confirmation that comes from the web or the native bridge.
// Layer: UI helper
// Depends on: InAppConfirmDialog and the document body.

import type { ConfirmRequest } from "@spacevibe/contracts";
import { createElement } from "react";
import { createRoot } from "react-dom/client";

import { InAppConfirmBoundary, InAppConfirmDialog } from "./components/InAppConfirmDialog";
import { confirmRequestFromLegacyMessage } from "./lib/confirmRequest";
import { notifyNativeSurfaceOcclusionChange } from "./lib/nativeSurfaceOcclusion";

/**
 * How long the next confirm waits for the exit transition (200 ms) of an answered one. If the
 * transition never reports completion, the host is removed after this and the queue moves on.
 */
export const CONFIRM_EXIT_WAIT_MS = 600;

// One modal at a time: a second confirm requested while one is open waits until the first has
// answered and left the screen, so Escape and Enter always answer the only dialog on screen and
// no confirm hides behind another.
let confirmQueueTail: Promise<unknown> = Promise.resolve();

export interface ConfirmDialogOptions {
  /**
   * Aborting closes the confirm without a user answer: a queued one never opens and a shown one
   * closes. The promise still resolves, with `false`.
   */
  readonly signal?: AbortSignal;
}

/**
 * Shows a confirm and resolves with the answer; it always resolves, with `false` when the dialog
 * cannot show, is removed or is aborted. A plain string keeps working everywhere; a
 * `ConfirmRequest` names its action. Confirms requested together are shown one after the other,
 * in request order.
 */
export function showConfirmDialogFallback(
  input: string | ConfirmRequest,
  options: ConfirmDialogOptions = {},
): Promise<boolean> {
  const turn = confirmQueueTail.then(() => showInAppConfirm(input, options.signal));
  confirmQueueTail = turn.then(
    ({ closed }) => closed,
    () => undefined,
  );
  return turn.then(
    ({ answer }) => answer,
    () => false,
  );
}

interface ShownConfirm {
  readonly answer: Promise<boolean>;
  /** Settles once the dialog is off the screen, which is when the next confirm may open. */
  readonly closed: Promise<unknown>;
}

function showInAppConfirm(input: string | ConfirmRequest, signal?: AbortSignal): ShownConfirm {
  if (signal?.aborted) return { answer: Promise.resolve(false), closed: Promise.resolve() };
  const request = typeof input === "string" ? confirmRequestFromLegacyMessage(input) : input;
  let resolveAnswer!: (confirmed: boolean) => void;
  let resolveClosed!: () => void;
  const answer = new Promise<boolean>((resolve) => (resolveAnswer = resolve));
  const closed = new Promise<void>((resolve) => (resolveClosed = resolve));
  let cleaned = false;
  let exitTimer: ReturnType<typeof setTimeout> | undefined;
  let host: HTMLElement | undefined;
  let root: ReturnType<typeof createRoot> | undefined;
  let observer: MutationObserver | undefined;

  const cleanup = () => {
    if (cleaned) return;
    cleaned = true;
    clearTimeout(exitTimer);
    observer?.disconnect();
    signal?.removeEventListener("abort", dismiss);
    try {
      root?.unmount();
    } catch {
      // The tree is already broken; the host goes away either way.
    }
    host?.remove();
    notifyNativeSurfaceOcclusionChange();
    resolveAnswer(false);
    resolveClosed();
  };
  const render = (dismissed: boolean) =>
    root?.render(
      createElement(
        InAppConfirmBoundary,
        {
          onFailed: () => {
            // Not inside React's commit: unmounting the root there is refused.
            resolveAnswer(false);
            setTimeout(cleanup, 0);
          },
        },
        createElement(InAppConfirmDialog, {
          request,
          dismissed,
          onAnswer: (confirmed: boolean) => {
            resolveAnswer(confirmed);
            // The exit transition frees the queue; this bound frees it if that never reports.
            exitTimer ??= setTimeout(cleanup, CONFIRM_EXIT_WAIT_MS);
          },
          onClosed: cleanup,
        }),
      ),
    );
  function dismiss() {
    resolveAnswer(false);
    exitTimer ??= setTimeout(cleanup, CONFIRM_EXIT_WAIT_MS);
    render(true);
  }

  try {
    host = document.createElement("div");
    host.dataset.slot = "in-app-confirm-host";
    document.body.appendChild(host);
    root = createRoot(host);
    // A host removed from the document leaves no dialog to answer: that is a "no".
    observer = new MutationObserver(() => {
      if (host && !host.isConnected) cleanup();
    });
    observer.observe(document.body, { childList: true });
    signal?.addEventListener("abort", dismiss, { once: true });
    render(false);
  } catch (error) {
    console.error("[confirm] The in-app confirm could not open", error);
    cleanup();
  }
  return { answer, closed };
}
