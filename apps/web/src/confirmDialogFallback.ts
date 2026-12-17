// FILE: confirmDialogFallback.ts
// Purpose: Renders the lightweight DOM-based confirm dialog used when confirmations come from the web/native bridge.
// Layer: UI fallback helper
// Depends on: global document/body and shared Tailwind theme tokens already loaded by the app.

import type { ConfirmRequest } from "@spacevibe/contracts";

import { isDevSwitchEnabled } from "./featureFlags";
import { confirmRequestFromLegacyMessage, confirmRequestToMessage } from "./lib/confirmRequest";
import { notifyNativeSurfaceOcclusionChange } from "./lib/nativeSurfaceOcclusion";
import { ELEVATED_HOVER_SURFACE_CLASS_NAME } from "./surfaceStyles";

/** Whether confirms open in the app (verb button, item block, Cancel focus on destructive ones). */
export function isInAppConfirmEnabled(): boolean {
  return isDevSwitchEnabled("in-app-confirm");
}

// One modal at a time: a second confirm requested while one is open waits until the first has
// answered and left the screen, so Escape and Enter always answer the only dialog on screen and
// no confirm hides behind another.
let confirmQueueTail: Promise<unknown> = Promise.resolve();

/**
 * Shows a confirm and resolves with the answer. A plain string keeps working everywhere; a
 * `ConfirmRequest` names its action. With the `in-app-confirm` switch off, both render through
 * the original dialog below (a request flattens to its title, item and body). Confirms requested
 * together are shown one after the other, in request order.
 */
export function showConfirmDialogFallback(input: string | ConfirmRequest): Promise<boolean> {
  const turn = confirmQueueTail.then(() => showNextConfirm(input));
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

async function showNextConfirm(input: string | ConfirmRequest): Promise<ShownConfirm> {
  if (isInAppConfirmEnabled()) {
    const request = typeof input === "string" ? confirmRequestFromLegacyMessage(input) : input;
    try {
      return await showInAppConfirm(request);
    } catch (error) {
      // A failed chunk load must not reject the ~35 callers that never catch: the legacy dialog
      // needs no chunk and says the same words.
      console.error("In-app confirm failed to open; using the basic dialog", error);
      const answer = showLegacyConfirmDialog(confirmRequestToMessage(request));
      return { answer, closed: answer };
    }
  }
  const answer = showLegacyConfirmDialog(
    typeof input === "string" ? input : confirmRequestToMessage(input),
  );
  return { answer, closed: answer };
}

async function showInAppConfirm(request: ConfirmRequest): Promise<ShownConfirm> {
  const [{ createElement }, { createRoot }, { InAppConfirmDialog }] = await Promise.all([
    import("react"),
    import("react-dom/client"),
    import("./components/InAppConfirmDialog"),
  ]);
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

function showLegacyConfirmDialog(message: string): Promise<boolean> {
  return new Promise<boolean>((resolve) => {
    // Split message into title (first line) and description (rest)
    const lines = message.split("\n");
    const title = lines[0] ?? message;
    const description = lines.slice(1).join("\n").trim();

    // Backdrop
    const backdrop = document.createElement("div");
    backdrop.className = "fixed inset-0 z-50 bg-black/50";
    // The data-slot markers let native surfaces (the browser panel) hide under this dialog.
    backdrop.dataset.slot = "alert-dialog-backdrop";
    backdrop.style.cssText = "animation:fadeIn .15s ease-out";

    // Viewport (centers the dialog)
    const viewport = document.createElement("div");
    viewport.className = "fixed inset-0 z-50 flex items-center justify-center p-4";
    viewport.dataset.slot = "alert-dialog-viewport";

    // Popup
    const popup = document.createElement("div");
    popup.dataset.slot = "alert-dialog-popup";
    popup.setAttribute("role", "alertdialog");
    popup.setAttribute("aria-modal", "true");
    popup.className =
      "flex w-full max-w-[22rem] flex-col rounded-xl border border-[color:var(--color-border-light)] bg-[var(--composer-surface)] text-[var(--color-text-foreground)] shadow-xl";
    popup.style.cssText = "animation:scaleIn .15s ease-out";

    // Header
    const header = document.createElement("div");
    header.className = "flex flex-col gap-1.5 px-4 py-3.5 text-center sm:text-left";

    const titleEl = document.createElement("h2");
    titleEl.className = "font-heading font-semibold text-base leading-snug";
    titleEl.textContent = title;
    header.appendChild(titleEl);

    if (description) {
      const descEl = document.createElement("p");
      descEl.className = "text-muted-foreground text-ui-lg leading-5";
      descEl.textContent = description;
      header.appendChild(descEl);
    }

    popup.appendChild(header);

    // Footer
    const footer = document.createElement("div");
    footer.className = "flex flex-col-reverse gap-2 px-4 py-3 sm:flex-row sm:justify-end";

    function cleanup(result: boolean) {
      document.removeEventListener("keydown", onKeyDown);
      backdrop.remove();
      viewport.remove();
      notifyNativeSurfaceOcclusionChange();
      resolve(result);
    }

    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") {
        e.preventDefault();
        cleanup(false);
      } else if (e.key === "Enter") {
        e.preventDefault();
        cleanup(true);
      }
    }

    document.addEventListener("keydown", onKeyDown);
    backdrop.addEventListener("mousedown", () => cleanup(false));

    // Cancel button (outline style)
    const cancelBtn = document.createElement("button");
    cancelBtn.type = "button";
    cancelBtn.textContent = "Cancel";
    cancelBtn.className =
      "inline-flex h-8 min-w-20 cursor-pointer items-center justify-center whitespace-nowrap rounded-md border border-[color:var(--color-border)] bg-[var(--color-background-elevated-primary-opaque)] px-3 text-ui-lg font-medium text-[var(--color-text-foreground)] outline-none focus-visible:ring-1 focus-visible:ring-ring/60 " +
      ELEVATED_HOVER_SURFACE_CLASS_NAME;
    cancelBtn.addEventListener("click", () => cleanup(false));

    // Confirm button mirrors the chat send action's foreground-on-background treatment.
    const confirmBtn = document.createElement("button");
    confirmBtn.type = "button";
    confirmBtn.textContent = "Confirm";
    confirmBtn.className =
      "inline-flex h-8 min-w-20 cursor-pointer items-center justify-center whitespace-nowrap rounded-md border border-foreground bg-foreground px-3 text-ui-lg font-medium text-background outline-none transition-all duration-150 hover:scale-[1.02] hover:bg-foreground/92 focus-visible:ring-1 focus-visible:ring-ring/60";

    confirmBtn.addEventListener("click", () => cleanup(true));

    footer.appendChild(cancelBtn);
    footer.appendChild(confirmBtn);
    popup.appendChild(footer);
    viewport.appendChild(popup);

    document.body.appendChild(backdrop);
    document.body.appendChild(viewport);
    notifyNativeSurfaceOcclusionChange();

    // Auto-focus confirm button
    requestAnimationFrame(() => confirmBtn.focus());
  });
}
