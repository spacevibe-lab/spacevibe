// FILE: ComposerQueuedHeader.tsx
// Purpose: Queued follow-up rows for the composer dock's Queue tab (each with Steer /
// Delete / Edit actions), and the "Queue paused" notice with Resume / Edit that heads the
// dock when a stop, failure, or usage limit holds the queue.
// Layer: Chat composer UI
// Exports: ComposerQueuedRows, QueuedComposerPausedNotice, compactQueuedComposerPreviewMarkdown

import type { QueuedComposerTurn } from "../../composerDraftStore";
import type { QueuedComposerPause, QueuedComposerPauseReason } from "~/lib/queuedComposerPause";
import { PauseIcon, SteerIcon } from "~/lib/icons";
import { cn } from "~/lib/utils";
import ChatMarkdown from "../ChatMarkdown";
import {
  ComposerStackedPanelRow,
  ComposerStackedPanelRowMain,
} from "./ComposerStackedPanelContent";
import {
  COMPOSER_STACKED_PANEL_ICON_CLASS_NAME,
  COMPOSER_STACKED_PANEL_PREVIEW_MARKDOWN_CLASS_NAME,
} from "./composerStackedPanelStyles";
import { COMPOSER_INLINE_ACTION_PILL_CLASS_NAME } from "./composerPickerStyles";
import { QueuedComposerActions } from "./QueuedComposerActions";
import { useTranslation } from "~/i18n";

const PAUSE_DETAIL_BY_REASON: Record<QueuedComposerPauseReason, string> = {
  stopped: "Paused after you stopped the turn",
  error: "Paused after an error",
  "usage-limit": "Paused: usage limit",
};

const PAUSE_ACTION_CLASS_NAME = cn(COMPOSER_INLINE_ACTION_PILL_CLASS_NAME, "text-ui-sm");

export function QueuedComposerPausedNotice({
  pause,
  onResume,
  onEdit,
  resumeDisabled,
}: {
  resumeDisabled?: boolean | undefined;
  pause: QueuedComposerPause;
  onResume: () => void;
  onEdit: () => void;
}) {
  const { t } = useTranslation();

  return (
    <ComposerStackedPanelRow
      role="status"
      data-testid="queued-follow-up-paused-notice"
      // A user stop is expected and stays neutral; failures and limits get the warning tint.
      className={pause.reason === "stopped" ? undefined : "bg-warning/8"}
    >
      <ComposerStackedPanelRowMain>
        <PauseIcon
          aria-hidden
          className={
            pause.reason === "stopped"
              ? COMPOSER_STACKED_PANEL_ICON_CLASS_NAME
              : "size-3.5 shrink-0 text-warning"
          }
        />
        <span className="min-w-0 truncate text-ui-sm text-muted-foreground">
          <span className="font-medium text-foreground">{t("chat:queuePaused")}</span>
          <span aria-hidden> · </span>
          {PAUSE_DETAIL_BY_REASON[pause.reason]}
        </span>
      </ComposerStackedPanelRowMain>
      <div className="flex shrink-0 items-center gap-1.5">
        <button
          type="button"
          className={PAUSE_ACTION_CLASS_NAME}
          onClick={onResume}
          disabled={resumeDisabled}
        >
          {t("chat:detail_resume")}
        </button>
        <button type="button" className={PAUSE_ACTION_CLASS_NAME} onClick={onEdit}>
          {t("git:profile_edit")}
        </button>
      </div>
    </ComposerStackedPanelRow>
  );
}

function firstNonEmptyLine(value: string): string {
  return (
    value
      .split(/\r?\n/)
      .map((line) => line.trim())
      .find((line) => line.length > 0)
      ?.trim() ?? ""
  );
}

// Queue previews use the shared markdown renderer for inline chips/emphasis, but
// must stay a single composer row even when the queued prompt is a heading, list,
// or fenced code block.
export function compactQueuedComposerPreviewMarkdown(value: string): string {
  const firstLine = firstNonEmptyLine(value);
  if (firstLine.length === 0) {
    return "Queued follow-up";
  }
  if (/^(?:`{3,}|~{3,})/.test(firstLine)) {
    return "Code block";
  }
  const normalized = firstLine
    .replace(/^#{1,6}\s+/, "")
    .replace(/^>\s?/, "")
    .replace(/^- \[[ xX]\]\s+/, "")
    .replace(/^[-*+]\s+/, "")
    .replace(/^\d+[.)]\s+/, "")
    .trim();
  return normalized.length > 0 ? normalized : "Queued follow-up";
}

export interface ComposerQueuedRowsProps {
  queuedTurns: QueuedComposerTurn[];
  onSteer: (queuedTurn: QueuedComposerTurn) => void;
  onRemove: (queuedTurnId: string) => void;
  onEdit: (queuedTurn: QueuedComposerTurn) => void;
  /** The computer owns this wait; Steer must not bypass its reset deadline. */
  steerDisabled?: boolean | undefined;
  /** Workspace root used to resolve local file links/mentions inside the parsed preview. */
  cwd?: string | undefined;
}

export function ComposerQueuedRows({
  queuedTurns,
  onSteer,
  onRemove,
  onEdit,
  steerDisabled,
  cwd,
}: ComposerQueuedRowsProps) {
  return (
    <div className="flex flex-col">
      {queuedTurns.map((queuedTurn) => (
        <ComposerStackedPanelRow
          key={queuedTurn.id}
          compact
          data-testid="queued-follow-up-row"
          className="px-2"
        >
          <ComposerStackedPanelRowMain>
            <SteerIcon className={COMPOSER_STACKED_PANEL_ICON_CLASS_NAME} />
            <ChatMarkdown
              text={compactQueuedComposerPreviewMarkdown(queuedTurn.previewText)}
              cwd={cwd}
              isStreaming={false}
              className={COMPOSER_STACKED_PANEL_PREVIEW_MARKDOWN_CLASS_NAME}
            />
          </ComposerStackedPanelRowMain>
          <QueuedComposerActions
            queuedTurn={queuedTurn}
            onSteer={onSteer}
            steerDisabled={steerDisabled}
            onRemove={onRemove}
            onEdit={onEdit}
          />
        </ComposerStackedPanelRow>
      ))}
    </div>
  );
}
