export const DEFAULT_TOAST_TIMEOUT_MS = 8_000;

/** Messages the island shows in full; older ones collapse behind a "+N" button. */
export const ISLAND_FULL_MESSAGE_COUNT = 2;

/** Padding of the dialog stage viewport (`p-4`), on each side of the dialog. */
const STAGE_VIEWPORT_PADDING_PX = 16;

// Errors stay until dismissed (timeout 0) unless the caller set a timeout, even to a number.
export function withDefaultToastTimeout<
  T extends { readonly type?: string | undefined; readonly timeout?: number | undefined },
>(options: T): T {
  if (options.type !== "error" || Object.hasOwn(options, "timeout")) return options;
  return { ...options, timeout: 0 };
}

export type IslandMessageVisibility = {
  readonly visible: boolean[];
  readonly hiddenCount: number;
};

/**
 * Decides which island messages show. `toasts` are newest first. Messages animating out stay
 * rendered so they can finish; only active ones count toward the limit. `expanded` shows all;
 * `stageCollapsed` (a dialog needs the room) shows only the newest.
 */
export function resolveIslandMessageVisibility(
  toasts: ReadonlyArray<{ readonly transitionStatus?: string | undefined }>,
  options: { readonly expanded: boolean; readonly stageCollapsed: boolean },
): IslandMessageVisibility {
  const limit = options.stageCollapsed
    ? 1
    : options.expanded
      ? Number.POSITIVE_INFINITY
      : ISLAND_FULL_MESSAGE_COUNT;
  let activeIndex = 0;
  let hiddenCount = 0;
  const visible = toasts.map((toast) => {
    if (toast.transitionStatus === "ending") return true;
    const show = activeIndex < limit;
    activeIndex += 1;
    if (!show) hiddenCount += 1;
    return show;
  });
  return { visible, hiddenCount };
}

/**
 * True when the dialog stage does not fit above the island, so the island must show only its
 * newest message. `islandTopPx` is the island's top edge from the window top with its full stack.
 * A dialog the stage squeezes (max height) fills the space exactly, so a touch counts as not
 * fitting; one that fits on its own has room to spare.
 */
export function islandMustCollapseForStage({
  islandTopPx,
  dialogHeightPx,
}: {
  islandTopPx: number;
  dialogHeightPx: number;
}): boolean {
  return dialogHeightPx > 0 && dialogHeightPx + STAGE_VIEWPORT_PADDING_PX * 2 >= islandTopPx - 1;
}

// A named text the user can copy from a toast action (e.g. a path left on
// disk). Each item renders its own button so every path is copyable.
export type ToastCopyItem = {
  readonly label: string;
  readonly text: string;
};

// Compact toasts have no description or actions row.
export function shouldUseCompactToast(toast: {
  readonly description?: unknown;
  readonly actionProps?: unknown;
  readonly data?:
    | {
        readonly compactContextual?: boolean;
        readonly copyItems?: ReadonlyArray<unknown>;
        readonly copyText?: string;
        readonly secondaryActionProps?: unknown;
      }
    | undefined;
}): boolean {
  if (toast.data?.compactContextual) {
    return true;
  }
  return (
    !toast.description &&
    !toast.data?.copyText &&
    !toast.data?.copyItems?.length &&
    !toast.actionProps &&
    !toast.data?.secondaryActionProps
  );
}

export function shouldRunVisibleToastAutoDismiss({
  paused,
  documentVisible,
  windowFocused,
  toastFocused,
}: {
  paused: boolean;
  documentVisible: boolean;
  windowFocused: boolean;
  toastFocused: boolean;
}): boolean {
  return !paused && documentVisible && windowFocused && !toastFocused;
}
