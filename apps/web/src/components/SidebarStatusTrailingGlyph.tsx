// FILE: SidebarStatusTrailingGlyph.tsx
// Purpose: Keep thread status and draft glyphs identical across classic and Activity sidebar rows.
// Layer: Sidebar UI primitive

import { StatusDot } from "~/components/ui/status-chip";
import { CircleAlertIcon, ClockIcon, PencilIcon } from "~/lib/icons";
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

/** The thread's latest turn failed and the user has not looked at it yet. */
export function SidebarErrorGlyph({ className }: { className?: string }) {
  const { t } = useTranslation();

  return (
    <span
      role="img"
      aria-label={t("workspace:status_error")}
      className={cn("inline-flex shrink-0 text-red-500 dark:text-red-400", className)}
    >
      <CircleAlertIcon className="size-4" aria-hidden />
    </span>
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

/**
 * `appearance="flow"` is the restyled sidebar list (spec 2026-12-08-sidebar-thread-list,
 * D6): a failed turn shows a red "!", an unseen completion a foreground dot, and every
 * "needs you" status one accent dot. Other surfaces keep the default glyphs.
 */
export function SidebarStatusTrailingGlyph({
  status,
  appearance = "default",
}: {
  status: ThreadStatusPill;
  appearance?: "default" | "flow";
}) {
  const { t } = useTranslation();

  if (appearance === "flow") {
    if (status.label === "Completed") {
      return status.failed ? (
        <SidebarErrorGlyph />
      ) : (
        <SidebarUnreadCompletionGlyph className="bg-foreground" />
      );
    }
    if (
      status.label === "Pending Approval" ||
      status.label === "Awaiting Input" ||
      status.label === "Plan Ready"
    ) {
      return (
        <StatusDot
          role="img"
          aria-label={t(THREAD_STATUS_LABEL_KEYS[status.label])}
          className="bg-[var(--color-text-accent)]"
        />
      );
    }
  }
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
