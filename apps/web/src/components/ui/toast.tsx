"use client";

import { canvasDockHostId } from "~/rightDockStore.logic";

import { Toast, type ToastObject } from "@base-ui/react/toast";
import { useMemo, useEffect, useEffectEvent, useRef, useState, type CSSProperties } from "react";
import { useParams } from "@tanstack/react-router";
import { ThreadId } from "@spacevibe/contracts";
import { CopyTextButton } from "./copyTextButton";
import {
  CircleAlertIcon,
  CircleCheckIcon,
  CheckIcon,
  CopyIcon,
  InfoIcon,
  LoaderCircleIcon,
  TriangleAlertIcon,
  XIcon,
} from "~/lib/icons";

import { cn } from "~/lib/utils";
import { Button, buttonVariants } from "~/components/ui/button";
import { APP_TOOLTIP_SURFACE_CLASS_NAME } from "~/components/chat/composerPickerStyles";
import { FLOATING_OVERLAY_SURFACE_CLASS_NAME } from "~/surfaceStyles";
import { useCopyToClipboard } from "~/hooks/useCopyToClipboard";
import {
  DEFAULT_TOAST_TIMEOUT_MS,
  islandMustCollapseForStage,
  resolveIslandMessageVisibility,
  shouldRunVisibleToastAutoDismiss,
  shouldUseCompactToast,
  withDefaultToastTimeout,
  type ToastCopyItem,
} from "./toast.logic";
import { setMessageIslandHeight } from "~/lib/messageIsland";
import {
  NOTIFICATION_ICON_CLASS_NAME,
  notificationSurfaceClassName,
  type NotificationTone,
} from "./notificationSurface";
import { useDiffRouteSearch } from "../../hooks/useDiffRouteSearch";
import { selectSplitView, useSplitViewStore } from "../../splitViewStore";
import { selectRightDockState, useRightDockStore } from "../../rightDockStore";
import {
  resolveVisibleToastThreadIds,
  shouldRenderToastForVisibleThreads,
} from "./toastRouteVisibility";
import { useTranslation } from "~/i18n";

type ThreadToastData = {
  allowCrossThreadVisibility?: boolean;
  compactContextual?: boolean;
  copyItems?: ReadonlyArray<ToastCopyItem>;
  copyText?: string;
  onClose?: () => void;
  secondaryActionProps?: React.ComponentProps<typeof Button>;
  threadId?: ThreadId | null;
  tooltipStyle?: boolean;
  dismissAfterVisibleMs?: number;
  /** Compact Undo toast for chat actions. Archive links to Settings; Done and snooze pass a message. */
  archiveUndo?: {
    onUndo: () => boolean | Promise<boolean>;
    onViewArchived?: () => void | Promise<void>;
    onNoUndo?: () => void;
    message?: string;
  };
};

export type ThreadUndoToastDetails = NonNullable<ThreadToastData["archiveUndo"]>;

// The island docks above a composer through the variables `lib/mainColumnStage.ts` publishes.
// Without a composer it is centred in the main column, 16px over its bottom, at most the chat
// width and never wider than the column minus 32px. Without a column it falls back to the window.
const ISLAND_FALLBACK_WIDTH =
  "min(var(--app-chat-max-width, 46rem), calc(var(--main-column-width, 100%) - 2rem))";
const ISLAND_VIEWPORT_STYLE = {
  left: `var(--message-island-left, calc(var(--main-column-left, 0px) + (var(--main-column-width, 100%) - ${ISLAND_FALLBACK_WIDTH}) / 2))`,
  width: `var(--message-island-width, ${ISLAND_FALLBACK_WIDTH})`,
  bottom: "var(--message-island-bottom, calc(100% - var(--main-column-bottom, 100%) + 1rem))",
} satisfies React.CSSProperties;

const toastManager = Toast.createToastManager<ThreadToastData>();
// Errors stay until dismissed. Callers that set a timeout keep it. Wrapping the manager keeps
// every existing `toastManager.add` and `update` call on the same rule.
const addToast = toastManager.add.bind(toastManager);
const updateToast = toastManager.update.bind(toastManager);
toastManager.add = (options) => addToast(withDefaultToastTimeout(options));
toastManager.update = (id, updates) =>
  updateToast(id, updates.type === "error" ? withDefaultToastTimeout(updates) : updates);
const anchoredToastManager = Toast.createToastManager<ThreadToastData>();
type ToastId = ReturnType<typeof toastManager.add>;
const threadToastVisibleTimeoutRemainingMs = new Map<ToastId, number>();

const TOAST_ICONS = {
  error: CircleAlertIcon,
  info: InfoIcon,
  loading: LoaderCircleIcon,
  success: CircleCheckIcon,
  warning: TriangleAlertIcon,
} as const;

function isArchiveUndoToast(toast: ToastObject<ThreadToastData>): boolean {
  return Boolean(toast.data?.archiveUndo);
}

// Archive undo uses the tooltip chrome from the original design, but keeps the
// toast root no-drag so Electron titlebar hit testing cannot swallow clicks.
const ARCHIVE_UNDO_TOAST_SURFACE_CLASS_NAME = cn(
  APP_TOOLTIP_SURFACE_CLASS_NAME,
  "relative w-full rounded-[var(--radius-toast)] [--notification-fg:var(--popover-foreground)] [-webkit-app-region:no-drag]",
);

// Toast actions are ghost buttons on the notification foreground. They keep the
// toast body's UI font size and family instead of the smaller `xs` button text.
const TOAST_ACTION_BUTTON_SIZE = "xs";
const TOAST_ACTION_BUTTON_VARIANT = "ghost";
const TOAST_ACTION_BUTTON_CLASS_NAME =
  "self-start rounded-md px-2 font-sans font-medium text-ui text-[var(--notification-fg)]/80 sm:text-ui [:hover,[data-pressed]]:bg-[var(--notification-fg)]/10 [:hover,[data-pressed]]:text-[var(--notification-fg)] data-pressed:bg-[var(--notification-fg)]/10 data-pressed:text-[var(--notification-fg)] focus-visible:ring-[var(--notification-fg)]/35";

const ARCHIVE_UNDO_TOAST_LINK_CLASS_NAME =
  "rounded-sm font-medium text-[var(--info-foreground)] underline-offset-2 transition-colors hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--info-foreground)]/35 disabled:pointer-events-none disabled:opacity-55";

function toastTone(type: ToastObject<ThreadToastData>["type"]): NotificationTone {
  return type === "error" ? "error" : "default";
}

function toastRootClassName(compact: boolean, tone: NotificationTone): string {
  // Island messages are as wide as the composer, compact or not.
  return cn(notificationSurfaceClassName({ compact, tone }), "w-full max-w-none");
}

function toastIconClassName(type: ToastObject<ThreadToastData>["type"]): string {
  return cn(NOTIFICATION_ICON_CLASS_NAME, type === "loading" && "animate-spin opacity-90");
}

type ToastProviderProps = Toast.Provider.Props;

function shouldRenderForActiveThread(
  data: ThreadToastData | undefined,
  visibleThreadIds: ReadonlySet<ThreadId>,
): boolean {
  return shouldRenderToastForVisibleThreads({
    allowCrossThreadVisibility: data?.allowCrossThreadVisibility,
    toastThreadId: data?.threadId,
    visibleThreadIds,
  });
}

function useVisibleThreadIdsFromRoute(): ReadonlySet<ThreadId> {
  const canvasWorkId = useParams({ strict: false, select: (params) => params.workId ?? null });
  const activeThreadId = useParams({
    strict: false,
    select: (params) =>
      typeof params.threadId === "string" ? ThreadId.makeUnsafe(params.threadId) : null,
  });
  const routeSearch = useDiffRouteSearch();
  const splitView = useSplitViewStore(
    useMemo(() => selectSplitView(routeSearch.splitViewId ?? null), [routeSearch.splitViewId]),
  );
  const rightDockState = useRightDockStore(
    useMemo(
      () => selectRightDockState(canvasWorkId ? canvasDockHostId(canvasWorkId) : activeThreadId),
      [activeThreadId, canvasWorkId],
    ),
  );

  return resolveVisibleToastThreadIds({
    activeThreadId,
    splitView,
    rightDockRendered: routeSearch.view !== "editor",
    rightDockState,
  });
}

function ThreadToastVisibleAutoDismiss({
  toast,
  dismissAfterVisibleMs,
  paused: pausedProp,
}: {
  toast: ToastObject<ThreadToastData>;
  dismissAfterVisibleMs: number | undefined;
  // While paused (e.g. an Undo is in flight) the visible timer holds so the
  // toast can't auto-dismiss out from under an action the user just triggered.
  paused?: boolean;
}) {
  const paused = pausedProp ?? false;
  const toastId = toast.id;
  // Read when the timer runs, not during render: `toast.ref` is a DOM ref.
  const readToastElement = useEffectEvent(() => toast.ref?.current);
  const onNoUndo = toast.data?.archiveUndo?.onNoUndo;
  useEffect(() => {
    if (!dismissAfterVisibleMs || dismissAfterVisibleMs <= 0) return;
    if (typeof window === "undefined" || typeof document === "undefined") return;

    let remainingMs = threadToastVisibleTimeoutRemainingMs.get(toastId) ?? dismissAfterVisibleMs;
    let startedAtMs: number | null = null;
    let timeoutId: number | null = null;
    let closed = false;
    let disposed = false;

    const clearTimer = () => {
      if (timeoutId === null) return;
      window.clearTimeout(timeoutId);
      timeoutId = null;
    };

    const toastHasFocus = () => {
      const toastElement = readToastElement();
      const activeElement = document.activeElement;
      return Boolean(toastElement && activeElement && toastElement.contains(activeElement));
    };

    const closeToast = () => {
      if (closed) return;
      closed = true;
      threadToastVisibleTimeoutRemainingMs.delete(toastId);
      onNoUndo?.();
      toastManager.close(toastId);
    };

    const pause = () => {
      if (startedAtMs === null) return;
      remainingMs = Math.max(0, remainingMs - (Date.now() - startedAtMs));
      startedAtMs = null;
      clearTimer();
      threadToastVisibleTimeoutRemainingMs.set(toastId, remainingMs);
    };

    const start = () => {
      if (closed || startedAtMs !== null) return;
      if (remainingMs <= 0) {
        closeToast();
        return;
      }
      startedAtMs = Date.now();
      clearTimer();
      timeoutId = window.setTimeout(() => {
        remainingMs = 0;
        startedAtMs = null;
        closeToast();
      }, remainingMs);
    };

    const syncTimer = () => {
      // Focus events settle in a microtask, possibly after this effect was
      // cleaned up by navigation or an in-flight Undo changing `paused`.
      if (disposed) return;
      const shouldRun = shouldRunVisibleToastAutoDismiss({
        paused,
        documentVisible: document.visibilityState === "visible",
        windowFocused: document.hasFocus(),
        toastFocused: toastHasFocus(),
      });
      if (shouldRun) {
        start();
        return;
      }
      pause();
    };
    const syncTimerAfterFocusChange = () => {
      window.queueMicrotask(syncTimer);
    };

    syncTimer();
    document.addEventListener("visibilitychange", syncTimer);
    document.addEventListener("focusin", syncTimerAfterFocusChange);
    document.addEventListener("focusout", syncTimerAfterFocusChange);
    window.addEventListener("focus", syncTimer);
    window.addEventListener("blur", syncTimer);

    return () => {
      disposed = true;
      document.removeEventListener("visibilitychange", syncTimer);
      document.removeEventListener("focusin", syncTimerAfterFocusChange);
      document.removeEventListener("focusout", syncTimerAfterFocusChange);
      window.removeEventListener("focus", syncTimer);
      window.removeEventListener("blur", syncTimer);
      pause();
      clearTimer();
    };
  }, [dismissAfterVisibleMs, onNoUndo, toastId, paused]);

  return null;
}

// Each copyItems entry owns a hook instance, so its Copied state doesn't
// clear when a sibling path is copied.
function ToastCopyItemButton({ item }: { item: ToastCopyItem }) {
  return (
    <CopyTextButton
      text={item.text}
      label={item.label}
      className={TOAST_ACTION_BUTTON_CLASS_NAME}
    />
  );
}

function ToastActions({
  actionProps,
  copyItems,
  copyText,
  secondaryActionProps,
}: {
  actionProps: ToastObject<ThreadToastData>["actionProps"];
  copyItems: ThreadToastData["copyItems"];
  copyText: string | undefined;
  secondaryActionProps: ThreadToastData["secondaryActionProps"];
}) {
  const { t } = useTranslation();

  const { copyToClipboard, isCopied } = useCopyToClipboard();

  if (!actionProps && !copyText && !secondaryActionProps && !copyItems?.length) return null;

  return (
    <div className="-ms-2 mt-2 flex flex-wrap items-center gap-1">
      {copyText && (
        <Button
          aria-label={isCopied ? t("common:toast_copiedError") : t("common:toast_copyError")}
          className={TOAST_ACTION_BUTTON_CLASS_NAME}
          onClick={() => {
            copyToClipboard(copyText, undefined);
          }}
          size={TOAST_ACTION_BUTTON_SIZE}
          title={isCopied ? t("common:toast_copiedError") : t("common:toast_copyError")}
          variant={TOAST_ACTION_BUTTON_VARIANT}
        >
          {isCopied ? <CheckIcon className="size-3" /> : <CopyIcon className="size-3" />}
          <span>{isCopied ? t("chat:theme_copied") : t("workspace:share_copy")}</span>
        </Button>
      )}
      {copyItems?.map((item) => (
        <ToastCopyItemButton item={item} key={item.label} />
      ))}
      {actionProps && (
        <Toast.Action
          className={cn(
            buttonVariants({
              size: TOAST_ACTION_BUTTON_SIZE,
              variant: TOAST_ACTION_BUTTON_VARIANT,
            }),
            TOAST_ACTION_BUTTON_CLASS_NAME,
            actionProps.className,
          )}
          data-slot="toast-action"
        >
          {actionProps.children}
        </Toast.Action>
      )}
      {secondaryActionProps && (
        <Button
          {...secondaryActionProps}
          className={cn(TOAST_ACTION_BUTTON_CLASS_NAME, secondaryActionProps.className)}
          size={TOAST_ACTION_BUTTON_SIZE}
          variant={TOAST_ACTION_BUTTON_VARIANT}
        />
      )}
    </div>
  );
}

function ToastCloseButton({
  compact: compactProp,
  disabled,
  onClose,
}: {
  compact?: boolean;
  disabled?: boolean;
  onClose?: (() => void) | undefined;
}) {
  const { t } = useTranslation();

  const compact = compactProp ?? false;
  return (
    <Toast.Close
      aria-label={t("common:toast_dismissToast")}
      className={cn(
        // pointer-events-auto keeps the X clickable even when a stacked/collapsed
        // toast still gates its content with pointer-events-none.
        "pointer-events-auto z-10 inline-flex shrink-0 items-center justify-center rounded-full text-[var(--notification-fg)]/65 transition-colors hover:bg-[var(--notification-fg)]/10 hover:text-[var(--notification-fg)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--notification-fg)]/35 disabled:pointer-events-none disabled:opacity-55",
        compact ? "size-5" : "absolute top-2 right-2 size-6",
      )}
      data-slot="toast-close"
      disabled={disabled}
      onClick={() => {
        onClose?.();
      }}
      title={t("common:toast_dismissToast")}
    >
      <XIcon className={compact ? "size-3" : "size-3.5"} />
    </Toast.Close>
  );
}

function blurFocusedToastElement(toast: ToastObject<ThreadToastData>) {
  if (typeof document === "undefined") return;
  const toastElement = toast.ref?.current;
  const activeElement = document.activeElement;
  if (
    toastElement &&
    activeElement instanceof HTMLElement &&
    toastElement.contains(activeElement)
  ) {
    activeElement.blur();
  }
}

function ArchiveUndoToastSurface({
  archiveUndo,
  toast,
  dismissAfterVisibleMs,
  onDismiss,
}: {
  archiveUndo: NonNullable<ThreadToastData["archiveUndo"]>;
  toast: ToastObject<ThreadToastData>;
  dismissAfterVisibleMs: number | undefined;
  onDismiss: () => void;
}) {
  const { t } = useTranslation();

  const [undoPending, setUndoPending] = useState(false);
  // A pending Undo owns the next navigation; keep the Settings path idle until it settles.
  const actionsDisabled = undoPending;

  const handleUndoClick = () => {
    if (actionsDisabled) return;
    setUndoPending(true);
    void (async () => {
      try {
        const restored = await archiveUndo.onUndo();
        if (restored) {
          blurFocusedToastElement(toast);
          onDismiss();
          return;
        }
        setUndoPending(false);
      } catch {
        setUndoPending(false);
      }
    })();
  };

  const handleViewArchivedClick = () => {
    if (actionsDisabled) return;
    archiveUndo.onNoUndo?.();
    void archiveUndo.onViewArchived?.();
  };

  return (
    <>
      <ThreadToastVisibleAutoDismiss
        toast={toast}
        dismissAfterVisibleMs={dismissAfterVisibleMs}
        paused={undoPending}
      />
      <Toast.Content
        className={cn(
          "pointer-events-auto relative flex items-center gap-2 overflow-hidden px-4 py-2 text-ui-sm leading-normal transition-opacity duration-250 data-expanded:opacity-100",
        )}
        data-slot="toast-archive-undo"
      >
        <Toast.Title
          className="min-w-0 flex-1 font-normal whitespace-nowrap"
          data-slot="toast-title"
          render={<div />}
        >
          {archiveUndo.message ? <>{archiveUndo.message}. </> : null}
          <button
            type="button"
            className={ARCHIVE_UNDO_TOAST_LINK_CLASS_NAME}
            data-base-ui-swipe-ignore
            disabled={actionsDisabled}
            onClick={handleUndoClick}
          >
            {t("workspace:toast_undo")}
          </button>
          {archiveUndo.onViewArchived ? (
            <>
              {" "}
              {t("common:toast_orViewArchivedIn")}{" "}
              <Toast.Close
                className={ARCHIVE_UNDO_TOAST_LINK_CLASS_NAME}
                data-base-ui-swipe-ignore
                disabled={actionsDisabled}
                onClick={handleViewArchivedClick}
              >
                {t("workspace:toast_settings")}
              </Toast.Close>
            </>
          ) : null}
        </Toast.Title>
        <ToastCloseButton compact disabled={undoPending} onClose={archiveUndo.onNoUndo} />
      </Toast.Content>
    </>
  );
}

function ToastSurface({
  toast,
  compact,
}: {
  toast: ToastObject<ThreadToastData>;
  compact: boolean;
}) {
  const Icon = toast.type ? TOAST_ICONS[toast.type as keyof typeof TOAST_ICONS] : null;
  const compactContextual = compact && toast.data?.compactContextual === true;

  return (
    <Toast.Content
      className={cn(
        "pointer-events-auto relative flex overflow-hidden transition-opacity duration-250 data-expanded:opacity-100",
        compact
          ? cn(
              "gap-2 px-3 py-2 pr-2 text-ui-sm leading-normal",
              compactContextual ? "items-start py-2" : "items-center",
            )
          : "items-start gap-2 px-4 py-3 pr-10 text-ui leading-normal",
      )}
    >
      {Icon ? (
        <div
          className={cn(
            "shrink-0 [&_svg]:pointer-events-none [&_svg]:shrink-0",
            compact
              ? cn("[&>svg]:size-3.5", compactContextual && "pt-0.5")
              : "[&>svg]:h-lh [&>svg]:w-4",
          )}
          data-slot="toast-icon"
        >
          <Icon className={toastIconClassName(toast.type)} />
        </div>
      ) : null}

      <div
        className={cn(
          "min-w-0 flex-1",
          compact && !compactContextual ? "flex items-center" : "flex flex-col gap-1",
        )}
      >
        <Toast.Title
          className={cn(
            "min-w-0 font-normal",
            compact && !compactContextual
              ? "truncate whitespace-nowrap"
              : compactContextual
                ? "truncate whitespace-nowrap font-medium"
                : "break-words",
          )}
          data-slot="toast-title"
        />
        {!compact || compactContextual ? (
          <Toast.Description
            className={cn(
              "min-w-0 text-[var(--notification-fg)]/72",
              compactContextual ? "line-clamp-2 max-w-80 break-words leading-snug" : "break-words",
            )}
            data-slot="toast-description"
          />
        ) : null}
        {!compact ? (
          <ToastActions
            actionProps={toast.actionProps}
            copyItems={toast.data?.copyItems}
            copyText={toast.data?.copyText}
            secondaryActionProps={toast.data?.secondaryActionProps}
          />
        ) : null}
      </div>

      {compactContextual && toast.actionProps ? (
        <Toast.Action
          className={cn(
            "mt-1 shrink-0 rounded-md px-2 py-1 font-medium text-[var(--notification-fg)]/76 transition-colors hover:bg-[var(--notification-fg)]/10 hover:text-[var(--notification-fg)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--notification-fg)]/35",
            toast.actionProps.className,
          )}
          data-slot="toast-action"
        >
          {toast.actionProps.children}
        </Toast.Action>
      ) : null}
      <ToastCloseButton compact={compact} onClose={toast.data?.onClose} />
    </Toast.Content>
  );
}

// How tall the older messages may grow once expanded before the list scrolls.
const ISLAND_EXPANDED_MAX_HEIGHT = "min(60dvh,28rem)";

function ToastProvider({
  children,
  timeout = DEFAULT_TOAST_TIMEOUT_MS,
  // Base UI hides toasts past `limit`; the island collapses them itself behind "+N".
  limit = 50,
  ...props
}: ToastProviderProps) {
  return (
    <Toast.Provider limit={limit} timeout={timeout} toastManager={toastManager} {...props}>
      {children}
      <Toasts />
    </Toast.Provider>
  );
}

/**
 * Open dialogs and alert dialogs need the room above the island. When the space left above it is
 * shorter than the tallest open dialog, the island shows only its newest message.
 */
function useStageCollapse(
  viewportRef: React.RefObject<HTMLElement | null>,
  fullHeightRef: React.RefObject<number>,
  expanded: boolean,
  messageCount: number,
): boolean {
  const [collapsed, setCollapsed] = useState(false);
  const expandedRef = useRef(expanded);
  expandedRef.current = expanded;

  useEffect(() => {
    const observedPopups = new Set<Element>();
    const evaluate = () => {
      const popups = document.querySelectorAll<HTMLElement>(
        '[data-slot="dialog-popup"], [data-slot="alert-dialog-popup"]',
      );
      for (const popup of popups) {
        if (!observedPopups.has(popup)) {
          observedPopups.add(popup);
          popupObserver.observe(popup);
        }
      }
      for (const popup of observedPopups) {
        if (!popup.isConnected) {
          popupObserver.unobserve(popup);
          observedPopups.delete(popup);
        }
      }
      const viewport = viewportRef.current;
      let dialogHeightPx = 0;
      for (const popup of popups) dialogHeightPx = Math.max(dialogHeightPx, popup.offsetHeight);
      if (!viewport || dialogHeightPx === 0) {
        setCollapsed(false);
        return;
      }
      const rect = viewport.getBoundingClientRect();
      const heightPx = expandedRef.current ? rect.height : fullHeightRef.current;
      setCollapsed(
        islandMustCollapseForStage({ islandTopPx: rect.bottom - heightPx, dialogHeightPx }),
      );
    };
    const popupObserver = new ResizeObserver(evaluate);
    // Dialogs mount in a portal under the body, so direct children are enough to see them.
    const mutationObserver = new MutationObserver(evaluate);
    mutationObserver.observe(document.body, { childList: true });
    window.addEventListener("resize", evaluate);
    evaluate();
    return () => {
      mutationObserver.disconnect();
      popupObserver.disconnect();
      window.removeEventListener("resize", evaluate);
    };
  }, [fullHeightRef, messageCount, viewportRef]);

  return collapsed;
}

/**
 * The messages island: toasts docked above the composer (see `lib/mainColumnStage.ts` for the
 * frame), newest nearest the composer. Two messages show in full; older ones collapse behind a
 * "+N" button. Base UI's viewport already pauses every timer while it is hovered or focused.
 */
function Toasts() {
  const { t } = useTranslation();
  const { toasts } = Toast.useToastManager<ThreadToastData>();
  const visibleThreadIds = useVisibleThreadIdsFromRoute();
  const viewportRef = useRef<HTMLDivElement | null>(null);
  // The portal mounts after the first commit, so the viewport arrives late; state re-runs effects.
  const [viewportElement, setViewportElement] = useState<HTMLDivElement | null>(null);
  const setViewport = (element: HTMLDivElement | null) => {
    viewportRef.current = element;
    setViewportElement(element);
  };
  const fullHeightRef = useRef(0);
  const [expandedRequest, setExpandedRequest] = useState(false);

  // Base UI keeps toasts newest first; messages animating out go last so they finish in place.
  const visibleToasts = toasts
    .filter((toast) => shouldRenderForActiveThread(toast.data, visibleThreadIds))
    .toSorted((left, right) => {
      const leftEnding = left.transitionStatus === "ending";
      const rightEnding = right.transitionStatus === "ending";
      if (leftEnding === rightEnding) return 0;
      return leftEnding ? 1 : -1;
    });
  const stageCollapsed = useStageCollapse(
    viewportRef,
    fullHeightRef,
    expandedRequest,
    visibleToasts.length,
  );
  const expanded = expandedRequest && !stageCollapsed;
  const { visible, hiddenCount } = resolveIslandMessageVisibility(visibleToasts, {
    expanded,
    stageCollapsed,
  });
  // Messages past the two shown in full, whether or not the stack is open right now.
  const overflowCount = resolveIslandMessageVisibility(visibleToasts, {
    expanded: false,
    stageCollapsed: false,
  }).hiddenCount;
  const expandable = overflowCount > 0 || hiddenCount > 0;

  useEffect(() => {
    // A dismissed message re-evaluates the count; once nothing overflows, start collapsed again.
    if (overflowCount === 0) setExpandedRequest(false);
  }, [overflowCount]);

  useEffect(() => {
    const activeToastIds = new Set(toasts.map((toast) => toast.id));
    for (const toastId of threadToastVisibleTimeoutRemainingMs.keys()) {
      if (!activeToastIds.has(toastId)) {
        threadToastVisibleTimeoutRemainingMs.delete(toastId);
      }
    }
  }, [toasts]);

  const expandedRef = useRef(expanded);
  expandedRef.current = expanded;
  const stageCollapsedRef = useRef(stageCollapsed);
  stageCollapsedRef.current = stageCollapsed;

  // Publish the island's height once: the transcript reserves it and the dialog stage reads the
  // top edge derived from it (`lib/mainColumnStage.ts`).
  useEffect(() => {
    const viewport = viewportElement;
    if (!viewport) return;
    const measure = () => {
      const height = viewport.getBoundingClientRect().height;
      setMessageIslandHeight(height);
      if (!expandedRef.current && !stageCollapsedRef.current) fullHeightRef.current = height;
    };
    const observer = new ResizeObserver(measure);
    observer.observe(viewport);
    measure();
    return () => {
      observer.disconnect();
      setMessageIslandHeight(0);
    };
  }, [viewportElement]);
  // Stack order top to bottom is oldest to newest, so the newest sits against the composer.
  const ordered = visibleToasts
    .map((toast, index) => ({ toast, show: visible[index] ?? true }))
    .toReversed();

  return (
    <Toast.Portal data-slot="toast-portal">
      <Toast.Viewport
        className="pointer-events-none fixed z-[300] flex flex-col items-center gap-2 outline-none"
        style={ISLAND_VIEWPORT_STYLE}
        data-slot="toast-viewport"
        ref={setViewport}
      >
        {expandable ? (
          <button
            aria-expanded={expanded}
            aria-label={
              expanded ? undefined : t("common:toast_showMoreMessages", { count: hiddenCount })
            }
            className={cn(
              FLOATING_OVERLAY_SURFACE_CLASS_NAME,
              "pointer-events-auto inline-flex h-6 items-center rounded-full px-2.5 text-ui-sm font-medium text-[var(--popover-foreground)] transition-colors hover:bg-[var(--color-background-elevated-secondary)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-55",
            )}
            data-slot="toast-island-toggle"
            disabled={stageCollapsed}
            onClick={() => setExpandedRequest((current) => !current)}
            type="button"
          >
            {expanded
              ? t("common:toast_showFewerMessages")
              : t("common:toast_hiddenMessageCount", { count: hiddenCount })}
          </button>
        ) : null}
        <div
          className={cn(
            "pointer-events-none flex w-full flex-col gap-2",
            // Clipping to scroll would cut the card shadows, so only an opened stack scrolls.
            expanded && "pointer-events-auto -m-3 overflow-y-auto overscroll-contain p-3",
          )}
          data-slot="toast-island-list"
          style={expanded ? { maxHeight: ISLAND_EXPANDED_MAX_HEIGHT } : undefined}
        >
          {ordered.map(({ toast, show }) => {
            const compact = shouldUseCompactToast(toast);
            const archiveUndoToast = isArchiveUndoToast(toast);

            return (
              <Toast.Root
                className={cn(
                  "pointer-events-auto relative w-full shrink-0 select-none [transition:translate_.25s_cubic-bezier(.22,1,.36,1),opacity_.25s]",
                  archiveUndoToast
                    ? ARCHIVE_UNDO_TOAST_SURFACE_CLASS_NAME
                    : toastRootClassName(compact, toastTone(toast.type)),
                  // The swipe moves the card down toward the composer; enter and exit use `translate`.
                  "transform-[translateX(var(--toast-swipe-movement-x))_translateY(var(--toast-swipe-movement-y))]",
                  "data-starting-style:translate-y-2 data-starting-style:opacity-0",
                  "data-ending-style:translate-y-2 data-ending-style:opacity-0",
                  // Hidden older messages stay mounted so Base UI can still close them.
                  "[&[data-island-hidden]]:hidden",
                  "data-ending-style:pointer-events-none data-limited:pointer-events-none",
                )}
                data-island-hidden={show ? undefined : ""}
                key={toast.id}
                swipeDirection={["down"]}
                toast={toast}
              >
                {archiveUndoToast && toast.data?.archiveUndo ? (
                  <ArchiveUndoToastSurface
                    archiveUndo={toast.data.archiveUndo}
                    toast={toast}
                    dismissAfterVisibleMs={toast.data.dismissAfterVisibleMs}
                    onDismiss={() => toastManager.close(toast.id)}
                  />
                ) : (
                  <>
                    <ThreadToastVisibleAutoDismiss
                      dismissAfterVisibleMs={toast.data?.dismissAfterVisibleMs}
                      toast={toast}
                    />
                    <ToastSurface compact={compact} toast={toast} />
                  </>
                )}
              </Toast.Root>
            );
          })}
        </div>
      </Toast.Viewport>
    </Toast.Portal>
  );
}

function AnchoredToastProvider({
  children,
  timeout = DEFAULT_TOAST_TIMEOUT_MS,
  ...props
}: Toast.Provider.Props) {
  return (
    <Toast.Provider timeout={timeout} toastManager={anchoredToastManager} {...props}>
      {children}
      <AnchoredToasts />
    </Toast.Provider>
  );
}

function AnchoredToasts() {
  const { toasts } = Toast.useToastManager<ThreadToastData>();
  const visibleThreadIds = useVisibleThreadIdsFromRoute();

  return (
    <Toast.Portal data-slot="toast-portal-anchored">
      <Toast.Viewport className="outline-none" data-slot="toast-viewport-anchored">
        {toasts
          .filter((toast) => shouldRenderForActiveThread(toast.data, visibleThreadIds))
          .map((toast) => {
            const tooltipStyle = toast.data?.tooltipStyle ?? false;
            const positionerProps = toast.positionerProps;
            const compact = !tooltipStyle && shouldUseCompactToast(toast);

            if (!positionerProps?.anchor) {
              return null;
            }

            return (
              <Toast.Positioner
                className="z-50 max-w-[min(--spacing(64),var(--available-width))]"
                data-slot="toast-positioner"
                key={toast.id}
                sideOffset={positionerProps.sideOffset ?? 4}
                toast={toast}
              >
                <Toast.Root
                  className={cn(
                    "relative text-balance transition-[scale,opacity] data-ending-style:scale-98 data-starting-style:scale-98 data-ending-style:opacity-0 data-starting-style:opacity-0",
                    tooltipStyle
                      ? `${FLOATING_OVERLAY_SURFACE_CLASS_NAME} rounded-lg text-ui leading-snug [-webkit-app-region:no-drag] before:pointer-events-none before:absolute before:inset-0 before:rounded-[calc(var(--radius-lg)-1px)] before:shadow-[0_1px_--theme(--color-black/4%)] dark:before:shadow-[0_-1px_--theme(--color-white/6%)]`
                      : notificationSurfaceClassName({
                          compact,
                          tone: toastTone(toast.type),
                        }),
                  )}
                  data-slot="toast-popup"
                  toast={toast}
                >
                  {tooltipStyle ? (
                    <Toast.Content className="pointer-events-auto px-2 py-1">
                      <Toast.Title data-slot="toast-title" />
                    </Toast.Content>
                  ) : (
                    <ToastSurface compact={compact} toast={toast} />
                  )}
                </Toast.Root>
              </Toast.Positioner>
            );
          })}
      </Toast.Viewport>
    </Toast.Portal>
  );
}

export { ToastProvider, toastManager, AnchoredToastProvider, anchoredToastManager };
