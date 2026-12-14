// FILE: SidebarStatusTrailingGlyph.tsx
// Purpose: Keep thread status and draft glyphs identical across classic and Activity sidebar rows.
// Layer: Sidebar UI primitive

import { StatusDot } from "~/components/ui/status-chip";
import {
  AwaitingInputStatusIcon,
  CircleCheckIcon,
  ClockIcon,
  PencilIcon,
  PendingApprovalStatusIcon,
  PlanReadyStatusIcon,
} from "~/lib/icons";
import { cn } from "~/lib/utils";
import { THREAD_STATUS_LABEL_KEYS, type ThreadStatusPill } from "./Sidebar.logic";
import { ThreadBackgroundWorkSpinner, ThreadRunningSpinner } from "./ThreadRunningSpinner";
import { useTranslation } from "~/i18n";

export function SidebarUnreadCompletionGlyph({ className }: { className?: string }) {
  const { t } = useTranslation();

  return (
    <span
      role="img"
      aria-label={t("workspace:unreadCompletion")}
      className={cn("size-[7px] shrink-0 rounded-full bg-[var(--color-text-accent)]", className)}
    />
  );
}

/** Quiet marker for a chat whose composer holds a message the user has not sent yet. */
export function SidebarDraftGlyph({ className }: { className?: string }) {
  const { t } = useTranslation();

  return (
    <span
      role="img"
      aria-label={t("workspace:unsentDraft")}
      title={t("workspace:unsentDraft")}
      className={cn("inline-flex shrink-0 text-orange-500/85 dark:text-orange-300/85", className)}
    >
      <PencilIcon className="size-3" aria-hidden />
    </span>
  );
}

export function SidebarStatusTrailingGlyph({ status }: { status: ThreadStatusPill }) {
  const { t } = useTranslation();

  if (status.label === "Completed") {
    return <SidebarUnreadCompletionGlyph />;
  }
  if (status.label === "Reminder") {
    return (
      <span
        role="img"
        aria-label={t("workspace:snoozeReminder")}
        className="inline-flex shrink-0 text-info"
      >
        <ClockIcon className="size-3" aria-hidden />
      </span>
    );
  }
  if (status.label === "In Background") {
    const count = status.backgroundTaskCount ?? 0;
    const title =
      count > 0
        ? t("workspace:inBackground2", {
            value0: count,
            value1: count === 1 ? t("workspace:task") : t("common:view_tasks"),
          })
        : t("workspace:inBackground");
    return (
      <span role="img" aria-label={title} title={title} className="inline-flex shrink-0">
        <ThreadBackgroundWorkSpinner />
      </span>
    );
  }
  if (status.pulse) {
    return (
      <span
        role="img"
        aria-label={t(THREAD_STATUS_LABEL_KEYS[status.label])}
        className="inline-flex shrink-0"
      >
        <ThreadRunningSpinner />
      </span>
    );
  }
  return (
    <StatusDot
      role="img"
      aria-label={t(THREAD_STATUS_LABEL_KEYS[status.label])}
      className={status.dotClass}
    />
  );
}

const NEEDS_YOU_TONE_CLASS_NAME = "text-thread-status-needs-you";

const WORKING_TONE_CLASS_NAME = "text-thread-status-working";

/**
 * The workspace redesign's status glyph (D21, `workspace-sidebar` switch): one 12px glyph per
 * row whose shape names the state, so no state relies on colour alone. Needs you: shield,
 * speech bubble with a question mark, clipboard list, clock. Working: the shipped spinner and
 * dashed ring. Done and unread: the circle-check outline. The state name is the tooltip and
 * the accessible name.
 */
export function SidebarStatusShapeGlyph({ status }: { status: ThreadStatusPill }) {
  const { t } = useTranslation();
  const label =
    status.label === "In Background" && (status.backgroundTaskCount ?? 0) > 0
      ? t("workspace:inBackground2", {
          value0: status.backgroundTaskCount ?? 0,
          value1: status.backgroundTaskCount === 1 ? t("workspace:task") : t("common:view_tasks"),
        })
      : t(THREAD_STATUS_LABEL_KEYS[status.label]);

  const glyph = (() => {
    switch (status.label) {
      case "Pending Approval":
        return <PendingApprovalStatusIcon className={cn("size-3", NEEDS_YOU_TONE_CLASS_NAME)} />;
      case "Awaiting Input":
        return <AwaitingInputStatusIcon className={cn("size-3", NEEDS_YOU_TONE_CLASS_NAME)} />;
      case "Plan Ready":
        return <PlanReadyStatusIcon className={cn("size-3", NEEDS_YOU_TONE_CLASS_NAME)} />;
      case "Reminder":
        return <ClockIcon className={cn("size-3", NEEDS_YOU_TONE_CLASS_NAME)} />;
      case "In Background":
        return <ThreadBackgroundWorkSpinner className={WORKING_TONE_CLASS_NAME} />;
      case "Completed":
        return <CircleCheckIcon className="size-3 text-thread-status-done" />;
      case "Working":
      case "Connecting":
      case "Preparing worktree":
        return <ThreadRunningSpinner className={WORKING_TONE_CLASS_NAME} />;
    }
  })();

  return (
    <span
      role="img"
      aria-label={label}
      title={label}
      className="inline-flex size-3 shrink-0 items-center justify-center [&_svg]:shrink-0"
    >
      {glyph}
    </span>
  );
}
