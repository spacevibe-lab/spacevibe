import { useQuery } from "@tanstack/react-query";
import {
  useEffect,
  useEffectEvent,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
  type RefObject,
} from "react";

import type { TimestampFormat } from "~/appSettings";
import { gitBlameLineQueryOptions } from "~/lib/gitReactQuery";
import { CopyIcon, MessageCircleIcon } from "~/lib/icons";
import { cn } from "~/lib/utils";
import { Button } from "./ui/button";
import { ELEVATED_HOVER_SURFACE_RAISED_TEXT_CLASS_NAME } from "~/surfaceStyles";
import { formatShortDateTimestamp } from "~/timestampFormat";
import { resolveTranscriptSelectionActionLayout } from "./chat/chatSelectionActions";
import type { DiffLineClickProps } from "./chat/FileDiffView";
import type { DiffEditBaseRev } from "~/lib/diffEditBaseRev";
import { useTranslation } from "~/i18n";
import { useCopyToClipboard } from "~/hooks/useCopyToClipboard";

const BLAME_POPOVER_WIDTH_PX = 288;
const BLAME_POPOVER_HEIGHT_PX = 116;

export interface DiffLineBlameTarget {
  filePath: string;
  line: number;
  /** Deleted lines live in the diff's base tree; everything else is the working tree. */
  side: "base" | "workingTree";
  left: number;
  top: number;
  /** Clicked line's viewport box; the workspace variant places itself from it. */
  anchor?: { x: number; top: number; bottom: number };
}

export type DiffLineBlamePopoverVariant = "default" | "workspace";

const WORKSPACE_POPOVER_MAX_WIDTH_PX = 320;
const WORKSPACE_POPOVER_INSET_PX = 12;
const WORKSPACE_POPOVER_GAP_PX = 4;

/** Places the workspace popover inside `bounds`: under the line, above only when there is room. */
export function resolveWorkspaceBlamePlacement(input: {
  anchor: { x: number; top: number; bottom: number };
  bounds: { left: number; top: number; right: number; bottom: number };
  height: number;
}): { left: number; top: number; width: number } {
  const { anchor, bounds, height } = input;
  const inset = WORKSPACE_POPOVER_INSET_PX;
  const maxWidth = Math.max(bounds.right - bounds.left - 2 * inset, 0);
  const width = Math.min(WORKSPACE_POPOVER_MAX_WIDTH_PX, maxWidth);
  const left = Math.max(
    bounds.left + inset,
    Math.min(Math.round(anchor.x - width / 2), bounds.right - inset - width),
  );
  const below = anchor.bottom + WORKSPACE_POPOVER_GAP_PX;
  const above = anchor.top - WORKSPACE_POPOVER_GAP_PX - height;
  const fitsBelow = below + height <= bounds.bottom - inset;
  const fitsAbove = above >= bounds.top + inset;
  const top = fitsBelow || !fitsAbove ? below : above;
  const maxTop = Math.max(bounds.bottom - inset - height, bounds.top + inset);
  return { left, top: Math.max(bounds.top + inset, Math.min(top, maxTop)), width };
}

function resolveBlameBaseInput(base: DiffEditBaseRev): { rev: string } | { base: "branch" } | {} {
  if ("rev" in base) {
    return { rev: base.rev };
  }
  // Blame cannot read the index; index-backed scopes never enable it.
  return base.base === "branch" ? { base: "branch" } : {};
}

function hasActiveTextSelection(): boolean {
  const selection = window.getSelection();
  return selection !== null && selection.rangeCount > 0 && !selection.isCollapsed;
}

export function resolveDiffLineBlameTarget(
  filePath: string,
  line: DiffLineClickProps,
): DiffLineBlameTarget | null {
  if (!Number.isFinite(line.lineNumber) || line.lineNumber < 1) {
    return null;
  }
  if (hasActiveTextSelection()) {
    return null;
  }
  const lineRect = line.lineElement.getBoundingClientRect();
  const layout = resolveTranscriptSelectionActionLayout({
    selectionRect: new DOMRect(line.event.clientX, lineRect.top, 0, lineRect.height),
    pointer: { x: line.event.clientX, y: line.event.clientY },
    size: { width: BLAME_POPOVER_WIDTH_PX, height: BLAME_POPOVER_HEIGHT_PX },
  });
  return {
    filePath,
    line: line.lineNumber,
    side: line.lineType === "change-deletion" ? "base" : "workingTree",
    left: layout.left,
    top: layout.top,
    anchor: { x: line.event.clientX, top: lineRect.top, bottom: lineRect.bottom },
  };
}

function BlameActionButton(props: { label: string; icon: ReactNode; onClick: () => void }) {
  return (
    <button
      type="button"
      className={cn(
        "inline-flex h-6 items-center gap-1 rounded-sm px-1.5 text-ui-sm text-muted-foreground",
        ELEVATED_HOVER_SURFACE_RAISED_TEXT_CLASS_NAME,
      )}
      onClick={props.onClick}
    >
      {props.icon}
      <span>{props.label}</span>
    </button>
  );
}

export function DiffLineBlamePopover(props: {
  target: DiffLineBlameTarget;
  cwd: string | null;
  /** The diff's base revision, used to blame deleted lines where they still exist. */
  base: DiffEditBaseRev;
  timestampFormat: TimestampFormat;
  onReferenceInChat: ((target: DiffLineBlameTarget) => void) | undefined;
  onClose: () => void;
  variant?: DiffLineBlamePopoverVariant;
  /** Workspace variant: the pane the popover must stay inside. Falls back to the window. */
  boundsRef?: RefObject<HTMLElement | null>;
}) {
  const variant = props.variant ?? "default";
  const { t, formatLocale } = useTranslation();

  const { onClose } = props;
  const { copyToClipboard } = useCopyToClipboard<void>({ onCopy: () => onClose() });
  const containerRef = useRef<HTMLDivElement | null>(null);
  const blameQuery = useQuery(
    gitBlameLineQueryOptions({
      cwd: props.cwd,
      filePath: props.target.filePath,
      line: props.target.line,
      ...(props.target.side === "base" ? resolveBlameBaseInput(props.base) : {}),
    }),
  );

  // Subscribed once; the effect event always calls the latest `onClose`.
  const closePopover = useEffectEvent(() => onClose());
  useEffect(() => {
    const close = () => closePopover();
    const handlePointerDown = (event: PointerEvent) => {
      const target = event.target;
      if (target instanceof Node && containerRef.current?.contains(target)) {
        return;
      }
      close();
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        close();
      }
    };
    window.addEventListener("pointerdown", handlePointerDown);
    window.addEventListener("keydown", handleKeyDown);
    window.addEventListener("resize", close);
    window.addEventListener("scroll", close, true);
    return () => {
      window.removeEventListener("pointerdown", handlePointerDown);
      window.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("resize", close);
      window.removeEventListener("scroll", close, true);
    };
  }, []);

  const [workspacePlacement, setWorkspacePlacement] = useState<{
    left: number;
    top: number;
    width: number;
  } | null>(null);
  const { anchor } = props.target;
  const { boundsRef } = props;
  useLayoutEffect(() => {
    if (variant !== "workspace") return;
    const element = containerRef.current;
    if (!element || !anchor) return;
    const rect = boundsRef?.current?.getBoundingClientRect();
    const next = resolveWorkspaceBlamePlacement({
      anchor,
      bounds: rect
        ? { left: rect.left, top: rect.top, right: rect.right, bottom: rect.bottom }
        : { left: 0, top: 0, right: window.innerWidth, bottom: window.innerHeight },
      height: element.offsetHeight,
    });
    setWorkspacePlacement((prev) =>
      prev && prev.left === next.left && prev.top === next.top && prev.width === next.width
        ? prev
        : next,
    );
  });

  const blame = props.cwd === null ? undefined : blameQuery.data;
  const isLoadingBlame = props.cwd !== null && blameQuery.isPending;
  const referenceInChat = props.onReferenceInChat;
  const handleReferenceInChat = referenceInChat
    ? () => {
        referenceInChat(props.target);
        onClose();
      }
    : undefined;

  if (variant === "workspace") {
    const placement = workspacePlacement;
    return (
      <div
        ref={containerRef}
        data-diff-line-blame="true"
        data-variant="workspace"
        role="dialog"
        aria-label={t("common:blameForLine", { value0: props.target.line })}
        className="fixed z-50 flex flex-col gap-2 rounded-xl border border-border bg-[var(--color-background-elevated-primary-opaque)] p-3 text-ui"
        style={{
          left: placement?.left ?? props.target.left,
          top: placement?.top ?? props.target.top,
          width: placement?.width ?? WORKSPACE_POPOVER_MAX_WIDTH_PX,
          visibility: placement || !anchor ? "visible" : "hidden",
        }}
      >
        {isLoadingBlame ? (
          <p className="text-ui-sm text-muted-foreground">{t("common:loadingBlame")}</p>
        ) : !blame ? (
          <p className="text-ui-sm text-muted-foreground">{t("common:blameUnavailable")}</p>
        ) : blame.uncommitted ? (
          <>
            <p className="font-medium text-foreground">{t("common:notCommittedYet")}</p>
            <p className="text-ui-sm text-muted-foreground">
              {t("common:diffWorkspace_notCommittedBody")}
            </p>
          </>
        ) : (
          <>
            <p className="truncate font-medium text-foreground" title={blame.summary}>
              {blame.summary}
            </p>
            <p className="flex min-w-0 items-center gap-1 text-ui-sm text-muted-foreground">
              <span className="truncate">{blame.author}</span>
              <span aria-hidden="true">·</span>
              <span className="shrink-0 font-mono">{blame.shortSha}</span>
              {blame.authorTime.length > 0 ? (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="shrink-0">
                    {formatShortDateTimestamp(
                      blame.authorTime,
                      props.timestampFormat,
                      formatLocale,
                    )}
                  </span>
                </>
              ) : null}
            </p>
          </>
        )}
        {handleReferenceInChat || (blame && !blame.uncommitted) ? (
          <div className="flex items-center gap-1">
            {blame && !blame.uncommitted ? (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => {
                  copyToClipboard(blame.sha);
                }}
              >
                <CopyIcon className="size-3.5" aria-hidden="true" />
                {t("common:diffWorkspace_copySha")}
              </Button>
            ) : null}
            {handleReferenceInChat ? (
              <Button type="button" variant="ghost" size="sm" onClick={handleReferenceInChat}>
                <MessageCircleIcon className="size-3.5" aria-hidden="true" />
                {t("common:referenceLineInChat")}
              </Button>
            ) : null}
          </div>
        ) : null}
      </div>
    );
  }

  return (
    <div
      ref={containerRef}
      data-diff-line-blame="true"
      role="dialog"
      aria-label={t("common:blameForLine", { value0: props.target.line })}
      className="fixed z-50 flex flex-col gap-1.5 rounded-md border border-border bg-[var(--color-background-elevated-primary-opaque)] p-2 shadow-xl backdrop-blur-xl"
      style={{ left: props.target.left, top: props.target.top, width: BLAME_POPOVER_WIDTH_PX }}
    >
      {isLoadingBlame ? (
        <p className="text-ui-sm text-muted-foreground">{t("common:loadingBlame")}</p>
      ) : !blame ? (
        <p className="text-ui-sm text-muted-foreground">{t("common:blameUnavailable")}</p>
      ) : blame.uncommitted ? (
        <p className="text-ui text-foreground">{t("common:notCommittedYet")}</p>
      ) : (
        <>
          <p className="line-clamp-2 text-ui leading-snug text-foreground">{blame.summary}</p>
          <p className="flex items-center gap-1.5 text-ui-sm text-muted-foreground">
            <span className="truncate">{blame.author}</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono">{blame.shortSha}</span>
          </p>
          {blame.authorTime.length > 0 ? (
            <p className="text-ui-sm text-[var(--color-text-foreground-tertiary)]">
              {formatShortDateTimestamp(blame.authorTime, props.timestampFormat, formatLocale)}
            </p>
          ) : null}
        </>
      )}
      {handleReferenceInChat || (blame && !blame.uncommitted) ? (
        <div className="flex items-center gap-1 border-t border-border pt-1.5">
          {blame && !blame.uncommitted ? (
            <BlameActionButton
              label={t("common:copySha")}
              icon={<CopyIcon className="size-3.5 shrink-0" />}
              onClick={() => {
                void navigator.clipboard?.writeText(blame.sha);
                onClose();
              }}
            />
          ) : null}
          {handleReferenceInChat ? (
            <BlameActionButton
              label={t("common:referenceLineInChat")}
              icon={<MessageCircleIcon className="size-3.5 shrink-0" />}
              onClick={handleReferenceInChat}
            />
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
