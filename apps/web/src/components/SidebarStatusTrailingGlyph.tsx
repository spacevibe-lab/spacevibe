// FILE: SidebarStatusTrailingGlyph.tsx
// Purpose: Keep thread status and draft glyphs identical across classic and Activity sidebar rows.
// Layer: Sidebar UI primitive

import { useState } from "react";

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
import {
  RUNNING_SPINNER_ARC_START,
  RUNNING_SPINNER_TURN_MS,
  RUNNING_SPINNER_TURN_STEPS,
  ThreadBackgroundWorkSpinner,
  ThreadRunningSpinner,
} from "./ThreadRunningSpinner";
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

const SPINNER_LABELS: ReadonlySet<ThreadStatusPill["label"]> = new Set([
  "Working",
  "Connecting",
  "Preparing worktree",
]);

/**
 * True once this glyph has gone from the spinner straight to Completed while mounted (D21).
 * A glyph that mounts as Completed (load, a project expanded, a view switched) stays false, so
 * the finish transition never replays; it stays true while Completed so the drawn glyph is kept.
 */
function useFinishedWhileShown(label: ThreadStatusPill["label"]): boolean {
  const [previousLabel, setPreviousLabel] = useState(label);
  const [finishedWhileShown, setFinishedWhileShown] = useState(false);
  if (label !== previousLabel) {
    setPreviousLabel(label);
    setFinishedWhileShown(label === "Completed" && SPINNER_LABELS.has(previousLabel));
  }
  return finishedWhileShown;
}

/**
 * The angle, clockwise from 3 o'clock, where the running spinner's arc starts right now. Every
 * spinner is pinned to the document timeline origin (`animationTimelineSync.ts`), so its stepped
 * rotation follows from the timeline's current time.
 */
function readRunningSpinnerArcStartDegrees(): number {
  const now = Number(document.timeline?.currentTime ?? 0);
  const step = Math.floor(
    ((now % RUNNING_SPINNER_TURN_MS) / RUNNING_SPINNER_TURN_MS) * RUNNING_SPINNER_TURN_STEPS,
  );
  return (step / RUNNING_SPINNER_TURN_STEPS + RUNNING_SPINNER_ARC_START) * 360;
}

/**
 * The done glyph drawn once from the spinner (D21): the arc closes, from where the spinner left
 * it, into a ring that turns from the working blue to the done green, then the check draws in,
 * 400ms in all (`index.css` `--animate-thread-finish-*`). Its resting frame is the
 * `circle-check` outline of the static done glyph, and reduced motion shows that frame directly.
 */
function ThreadFinishGlyph() {
  const [arcStartDegrees] = useState(readRunningSpinnerArcStartDegrees);
  return (
    <svg
      aria-hidden="true"
      data-finish-transition=""
      viewBox="0 0 24 24"
      fill="none"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      className="size-3"
    >
      <circle
        cx={12}
        cy={12}
        r={10}
        strokeWidth={2.24}
        className="animate-thread-finish-track stroke-thread-status-working opacity-0 motion-reduce:animate-none"
      />
      <circle
        cx={12}
        cy={12}
        r={10}
        pathLength={1}
        strokeDasharray="1 1"
        transform={`rotate(${arcStartDegrees} 12 12)`}
        className="animate-thread-finish-ring stroke-thread-status-done motion-reduce:animate-none"
      />
      <path
        d="m9 12 2 2 4-4"
        pathLength={1}
        strokeDasharray="1 1"
        className="animate-thread-finish-check stroke-thread-status-done motion-reduce:animate-none"
      />
    </svg>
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
export function SidebarStatusShapeGlyph({
  status,
  playsFinishTransition,
}: {
  status: ThreadStatusPill;
  /**
   * Set on a thread row only. A collapsed project row's glyph stands for whichever of its threads
   * is most urgent, so its spinner turning into Completed can mean another thread surfaced.
   */
  playsFinishTransition?: boolean;
}) {
  const { t } = useTranslation();
  const finishedWhileShown = useFinishedWhileShown(status.label) && playsFinishTransition === true;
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
        return finishedWhileShown ? (
          <ThreadFinishGlyph />
        ) : (
          <CircleCheckIcon className="size-3 text-thread-status-done" />
        );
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
