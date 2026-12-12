// FILE: TurnOutcomeCard.tsx
// Purpose: The outcome-first transcript's per-turn blocks (dev switch): the outcome card a
//          settled turn leads with, the one fixed-height row a running turn shows, and the
//          "How it got there" / "Steps so far" fold that holds the turn's steps.
// Layer: Web chat presentation component
// Exports: TurnOutcomeCard, RunningTurnCard, TurnStepsFold
// Depends on: turnOutcome.logic (state), DisclosureRegion/DisclosureChevron (shared motion)

import { useEffect, useState, type CSSProperties, type ReactNode } from "react";

import { useTranslation } from "~/i18n";
import { DISCLOSURE_CLEANUP_BUFFER_MS, DISCLOSURE_TRANSITION_MS } from "~/lib/disclosureMotion";
import {
  CheckIcon,
  CircleCheckIcon,
  OctagonAlertIcon,
  TriangleAlertIcon,
  Undo2Icon,
  XIcon,
} from "~/lib/icons";
import { cn } from "~/lib/utils";
import { MUTED_LABEL_TEXT_CLASS_NAME } from "~/surfaceStyles";

import { DisclosureChevron } from "../ui/DisclosureChevron";
import { DisclosureRegion } from "../ui/DisclosureRegion";
import { DiffStatLabel } from "./DiffStatLabel";
import { LiveElapsedTimer } from "./LiveElapsedTimer";
import { ReviewChangesButton } from "./ReviewChangesButton";
import { LiveToolCallLine } from "./ToolCallGroupSummaryRow";
import {
  renderWorkEntryIcon,
  workEntryDisplayParts,
  workEntryLeftIcon,
} from "./TimelineWorkEntryRow";
import { classifyToolCallSummaryCategory } from "./toolCallGroup.logic";
import type { WorkLogEntry } from "../../session-logic";
import type { TurnCheck, TurnOutcome } from "./turnOutcome.logic";

// Present-tense verbs for the running card; commands keep the shared live line
// ("Running bun run lint") and failures keep its failure tone.
const PRESENT_TENSE_KEYS = {
  edit: "chat:outcome_running_edit",
  read: "chat:outcome_running_read",
  search: "chat:outcome_running_search",
  "web-search": "chat:outcome_running_webSearch",
  fetch: "chat:outcome_running_fetch",
  agent: "chat:outcome_running_agent",
  tool: "chat:outcome_running_tool",
} as const;

function basename(path: string): string {
  return path.split(/[\\/]/u).pop() ?? path;
}

/** What the running card says for the call of the moment. */
export function RunningToolLine(props: { entry: WorkLogEntry; failed: boolean }) {
  const { t } = useTranslation();
  const { entry, failed } = props;
  const category = classifyToolCallSummaryCategory(entry);
  const key =
    failed || !(category in PRESENT_TENSE_KEYS)
      ? null
      : PRESENT_TENSE_KEYS[category as keyof typeof PRESENT_TENSE_KEYS];
  if (!key) return <LiveToolCallLine entry={entry} failed={failed} />;
  const target =
    category === "edit" && entry.changedFiles?.length
      ? entry.changedFiles.length === 1
        ? basename(entry.changedFiles[0]!)
        : t("chat:outcome_fileCount", { count: entry.changedFiles.length })
      : category === "tool"
        ? (entry.toolName ?? "")
        : (workEntryDisplayParts(entry, t).preview ?? "");
  return (
    <>
      <span aria-hidden="true" className="flex size-4 shrink-0 items-center justify-center">
        {renderWorkEntryIcon(workEntryLeftIcon(entry), "size-3.5")}
      </span>
      <span className="min-w-0 truncate" data-working-tool-call="true">
        {t(key)}
        {target ? ` ${target}` : ""}
      </span>
    </>
  );
}

// One card shape for the settled and the running turn: panel fill, 1px ring, card radius.
const OUTCOME_CARD_CLASS_NAME =
  "flex min-w-0 flex-col rounded-[var(--radius-card)] bg-card py-1 ring-1 ring-border";
// The card's 32px head row; its end slot never shrinks, so the title truncates first.
const OUTCOME_HEAD_CLASS_NAME = "flex h-8 min-w-0 items-center gap-2 px-2";
const OUTCOME_ICON_CLASS_NAME = "size-4 shrink-0";

function OutcomeStateIcon({ state }: { state: TurnOutcome["state"] }) {
  switch (state) {
    case "passed":
      return (
        <CircleCheckIcon
          aria-hidden="true"
          className={cn(OUTCOME_ICON_CLASS_NAME, "text-status-success")}
        />
      );
    case "checks-failed":
    case "provider-error":
      return (
        <OctagonAlertIcon
          aria-hidden="true"
          className={cn(OUTCOME_ICON_CLASS_NAME, "text-status-failure")}
        />
      );
    case "not-checked":
    case "stopped":
      // No check ran, or the user stopped the turn: a warning, never a grey state icon.
      return (
        <TriangleAlertIcon
          aria-hidden="true"
          className={cn(OUTCOME_ICON_CLASS_NAME, "text-warning")}
        />
      );
  }
}

function CheckChip({ check }: { check: TurnCheck }) {
  const { t } = useTranslation();
  const failed = check.status === "failed";
  return (
    <span
      className={cn(
        "inline-flex h-7 min-w-0 max-w-full items-center gap-1 rounded-[var(--radius-menu-item)] px-2",
        failed ? "text-foreground" : "text-muted-foreground",
      )}
      data-turn-check={check.status}
      aria-label={
        failed
          ? t("chat:outcome_checkFailedLabel", { command: check.command })
          : t("chat:outcome_checkPassedLabel", { command: check.command })
      }
    >
      {failed ? (
        <XIcon aria-hidden="true" className="size-3.5 shrink-0 text-status-failure" />
      ) : (
        <CheckIcon aria-hidden="true" className="size-3.5 shrink-0 text-status-success" />
      )}
      <code className="min-w-0 truncate font-chat-code text-chat-code">{check.command}</code>
    </span>
  );
}

export function TurnOutcomeCard(props: {
  outcome: TurnOutcome;
  elapsed: string | null;
  /** Why the provider ended the turn, when known ("model at capacity"). */
  failureReason?: string | null | undefined;
  fontSize: CSSProperties["fontSize"];
  /** The file rows (first five, then the "N more files" toggle), rendered by the caller. */
  fileRows: ReactNode;
  onUndo?: (() => void) | undefined;
  onReview?: (() => void) | undefined;
}) {
  const { t } = useTranslation();
  const { outcome, elapsed, failureReason, fontSize, fileRows, onUndo, onReview } = props;
  const fileCount = outcome.files.length;
  const changed =
    fileCount > 0
      ? t("chat:outcome_changedFiles", { count: fileCount })
      : t("chat:outcome_noFilesChanged");
  const title =
    outcome.state === "provider-error"
      ? failureReason
        ? t("chat:outcome_stoppedReason", { reason: failureReason })
        : t("chat:outcome_stoppedProviderError")
      : outcome.state === "stopped"
        ? t("chat:outcome_stoppedByYou", { changed })
        : outcome.state === "checks-failed"
          ? t("chat:outcome_checksFailed", { changed })
          : changed;
  const hasActions = Boolean(onUndo) || Boolean(onReview);
  return (
    <div className={OUTCOME_CARD_CLASS_NAME} style={{ fontSize }} data-turn-outcome={outcome.state}>
      <div className={OUTCOME_HEAD_CLASS_NAME}>
        <OutcomeStateIcon state={outcome.state} />
        <span className="min-w-0 flex-1 truncate text-ui-lg font-medium text-foreground">
          {title}
        </span>
        <span className="flex shrink-0 items-center gap-3 tabular-nums">
          {/* One file: its row already carries +/−, so the head does not repeat it. */}
          {fileCount > 1 && outcome.additions + outcome.deletions > 0 ? (
            <DiffStatLabel additions={outcome.additions} deletions={outcome.deletions} />
          ) : null}
          {elapsed ? <span className={MUTED_LABEL_TEXT_CLASS_NAME}>{elapsed}</span> : null}
        </span>
      </div>
      {fileCount > 0 ? <div className="flex min-w-0 flex-col px-1">{fileRows}</div> : null}
      {outcome.state === "provider-error" ? (
        <p className={cn("px-2 py-1", "text-muted-foreground")}>
          {fileCount > 0
            ? t("chat:outcome_filesKeptAfterError", { count: fileCount })
            : t("chat:outcome_nothingChanged")}
        </p>
      ) : null}
      <div className="flex min-w-0 flex-wrap items-center gap-x-1 px-1">
        {outcome.checks.length > 0 ? (
          outcome.checks.map((check) => <CheckChip key={check.id} check={check} />)
        ) : outcome.state === "not-checked" ? (
          <span
            className={cn("inline-flex h-7 items-center gap-1 px-2", MUTED_LABEL_TEXT_CLASS_NAME)}
            data-turn-check="none"
          >
            <TriangleAlertIcon aria-hidden="true" className="size-3.5 shrink-0 text-warning" />
            {t("chat:outcome_notChecked")}
          </span>
        ) : null}
        {hasActions ? (
          <span className="ml-auto flex shrink-0 items-center gap-2 px-1">
            {onUndo ? (
              <button
                type="button"
                className="flex h-7 items-center gap-1 text-muted-foreground transition-colors hover:text-foreground"
                onClick={onUndo}
              >
                {t("workspace:toast_undo")}
                <Undo2Icon aria-hidden="true" className="size-3" />
              </button>
            ) : null}
            {onReview ? <ReviewChangesButton style={{ fontSize }} onClick={onReview} /> : null}
          </span>
        ) : null}
      </div>
    </div>
  );
}

/**
 * The running turn's one fixed-height row: what the agent is doing now and the turn's
 * timer in a fixed right slot, so neither a long command nor the clock moves the row.
 */
export function RunningTurnCard(props: {
  startedAt: string | null;
  fontSize: CSSProperties["fontSize"];
  shimmer: boolean;
  children: ReactNode;
}) {
  return (
    <div
      className={OUTCOME_CARD_CLASS_NAME}
      style={{ fontSize: props.fontSize }}
      data-turn-outcome="running"
    >
      <div
        className={cn(
          OUTCOME_HEAD_CLASS_NAME,
          "text-foreground",
          props.shimmer ? "shimmer-group" : null,
        )}
        data-working-indicator="true"
      >
        <span className="flex min-w-0 flex-1 items-center gap-1.5">{props.children}</span>
        <span
          className={cn("w-14 shrink-0 text-right tabular-nums", MUTED_LABEL_TEXT_CLASS_NAME)}
          data-running-turn-timer="true"
        >
          {props.startedAt ? <LiveElapsedTimer startedAt={props.startedAt} /> : null}
        </span>
      </div>
    </div>
  );
}

/** "How it got there · N steps" (settled) or "Steps so far · N steps" (running). */
export function TurnStepsFold(props: {
  live: boolean;
  stepCount: number;
  open: boolean;
  onToggle: (open: boolean) => void;
  fontSize: CSSProperties["fontSize"];
  children: ReactNode;
}) {
  const { t } = useTranslation();
  const { open } = props;
  // Mount the steps on open; unmount only after the close transition has run.
  const [keepMounted, setKeepMounted] = useState(open);
  if (open && !keepMounted) setKeepMounted(true);
  useEffect(() => {
    if (open || !keepMounted) return;
    const cleanup = window.setTimeout(
      () => setKeepMounted(false),
      DISCLOSURE_TRANSITION_MS + DISCLOSURE_CLEANUP_BUFFER_MS,
    );
    return () => window.clearTimeout(cleanup);
  }, [keepMounted, open]);
  const label = props.live
    ? t("chat:outcome_stepsSoFar", { count: props.stepCount })
    : t("chat:outcome_howItGotThere", { count: props.stepCount });
  return (
    <div className="min-w-0" data-turn-steps-fold={props.live ? "live" : "settled"}>
      <button
        type="button"
        aria-expanded={props.open}
        className={cn(
          "-ml-2 flex h-7 w-[calc(100%+0.5rem)] min-w-0 items-center gap-2 rounded-[var(--radius-menu-item)] px-2 text-left transition-colors duration-200 hover:bg-[var(--color-background-button-secondary-hover)] hover:text-foreground",
          MUTED_LABEL_TEXT_CLASS_NAME,
        )}
        style={{ fontSize: props.fontSize }}
        onClick={() => props.onToggle(!props.open)}
      >
        <DisclosureChevron open={props.open} className="size-3.5 shrink-0" />
        <span className="min-w-0 truncate">{label}</span>
      </button>
      <DisclosureRegion open={props.open} contentClassName="pt-2">
        {open || keepMounted ? props.children : null}
      </DisclosureRegion>
    </div>
  );
}
