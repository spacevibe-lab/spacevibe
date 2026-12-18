// FILE: ComposerStatusDock.tsx
// Purpose: The Composer Dock's status tabs (DESIGN.md "Composer Dock"): Tasks, Changes, Agents
//          and Queue inside the composer card. A tab shows only while it has content. Collapsed,
//          the dock is one row (the current task with its count, then the other tabs' counts);
//          expanded, a tab header over that tab's rows. Nothing here interrupts: the dock opens
//          collapsed and only the reader expands it (PRODUCT.md "Interrupt on purpose").
// Layer: Chat composer UI
// Exports: ComposerStatusDock

import type { ThreadId } from "@spacevibe/contracts";
import { pluralize } from "@spacevibe/shared/text";
import { useLayoutEffect, useRef, useState, type ReactNode } from "react";

import type { QueuedComposerTurn } from "../../composerDraftStore";
import { formatClockDuration, type ActiveTaskListState } from "../../session-logic";
import { useNowMs } from "~/hooks/useNowMs";
import { useTranslation } from "~/i18n";
import {
  BotIcon,
  CheckIcon,
  ChevronDownIcon,
  ChevronUpIcon,
  CircleIcon,
  FileIcon,
  LayoutRightIcon,
  StopIcon,
} from "~/lib/icons";
import type { QueuedComposerPause } from "~/lib/queuedComposerPause";
import { cn } from "~/lib/utils";
import ChatMarkdown from "../ChatMarkdown";
import { Button } from "../ui/button";
import { IconButton } from "../ui/icon-button";
import { LiveStatusSpinner } from "../ui/spinner";
import { ComposerDock } from "./ComposerDock";
import {
  compactQueuedComposerPreviewMarkdown,
  QueuedComposerPausedNotice,
} from "./ComposerQueuedHeader";
import {
  availableStatusDockTabs,
  resolveStatusDockTab,
  summarizeDockTasks,
  type ComposerStatusDockTab,
} from "./ComposerStatusDock.logic";
import { COMPOSER_STACKED_PANEL_PREVIEW_MARKDOWN_CLASS_NAME } from "./composerStackedPanelStyles";
import { DiffStat } from "./DiffStatLabel";
import { environmentSubagentElapsedMs } from "./environment/EnvironmentSubagentsSection.logic";
import { QueuedComposerActions } from "./QueuedComposerActions";
import { useSubagentRunControls } from "./useSubagentRunControls";
import { useThreadSubagentRoster } from "./useSubagentStripSource";

/** Rows scroll inside the dock so the whole dock stays under its 504px cap. */
const DOCK_ROWS_CLASS_NAME = "flex max-h-96 flex-col gap-0.5 overflow-y-auto [&>*]:shrink-0";
const DOCK_ROW_CLASS_NAME = "flex h-8 min-w-0 items-center gap-2.5 rounded-md px-2.5 text-ui";
const DOCK_INTERACTIVE_ROW_CLASS_NAME =
  "w-full cursor-pointer text-left outline-none hover:bg-row-hover focus-visible:ring-2 focus-visible:ring-[color:var(--color-border-focus)]";
const DOCK_META_CLASS_NAME = "shrink-0 text-ui-sm text-muted-foreground tabular-nums";
const DOCK_GLYPH_CLASS_NAME = "size-4 shrink-0";

export interface ComposerStatusDockTasks {
  list: ActiveTaskListState;
  /** Background tasks outside a workflow; shown as a line under the rows. */
  backgroundTaskCount: number;
  onOpenSidebar: () => void;
}

export interface ComposerStatusDockChangeFile {
  path: string;
  additions?: number | undefined;
  deletions?: number | undefined;
}

export interface ComposerStatusDockChanges {
  files: readonly ComposerStatusDockChangeFile[];
  /** Null while only the work log knows a file changed and the count has not landed. */
  fileCount: number | null;
  onReview?: (() => void) | undefined;
  onOpenFile?: ((path: string) => void) | undefined;
}

export interface ComposerStatusDockAgents {
  hostThreadId: ThreadId;
  count: number;
  onShow: () => void;
}

export interface ComposerStatusDockQueue {
  turns: QueuedComposerTurn[];
  onSteer: (queuedTurn: QueuedComposerTurn) => void;
  onRemove: (queuedTurnId: string) => void;
  onEdit: (queuedTurn: QueuedComposerTurn) => void;
  pause?: QueuedComposerPause | null;
  onResume?: () => void;
  resumeDisabled?: boolean | undefined;
  onEditPaused?: () => void;
  cwd?: string | undefined;
}

interface ComposerStatusDockProps {
  tasks: ComposerStatusDockTasks | null;
  changes: ComposerStatusDockChanges | null;
  agents: ComposerStatusDockAgents | null;
  queue: ComposerStatusDockQueue | null;
}

export function ComposerStatusDock({ tasks, changes, agents, queue }: ComposerStatusDockProps) {
  const { t } = useTranslation();
  const queueLength = queue?.turns.length ?? 0;
  // Queued messages are the reader's own words, so a dock that mounts with some (back on a
  // thread with a queue) opens on them; everything else waits for the reader.
  const [expanded, setExpanded] = useState(queueLength > 0);
  const [pickedTab, setPickedTab] = useState<ComposerStatusDockTab | null>(
    queueLength > 0 ? "queue" : null,
  );
  const [seenQueueLength, setSeenQueueLength] = useState(queueLength);
  if (queueLength !== seenQueueLength) {
    setSeenQueueLength(queueLength);
    // Queuing a message is the reader's own action, so the dock shows it at once. Agent-driven
    // growth (tasks, changes, agents) never expands the dock.
    if (queueLength > seenQueueLength) {
      setExpanded(true);
      setPickedTab("queue");
    }
  }

  const available = availableStatusDockTabs({
    tasks: tasks !== null && tasks.list.tasks.length > 0,
    changes: changes !== null,
    agents: agents !== null && agents.count > 0,
    queue: queue !== null && queue.turns.length > 0,
  });
  const selected = resolveStatusDockTab(available, pickedTab);
  const taskSummary = tasks ? summarizeDockTasks(tasks.list.tasks) : null;

  const tabLabel = (tab: ComposerStatusDockTab): string =>
    tab === "tasks"
      ? t("chat:composerDock_tasks")
      : tab === "changes"
        ? t("git:panel_changes")
        : tab === "agents"
          ? t("chat:composerDock_agents")
          : t("chat:composerDock_queue");

  /** The figure each tab shows: `1/3` tasks, files changed, running agents, queued messages. */
  const tabCount = (tab: ComposerStatusDockTab): string | null => {
    if (tab === "tasks") {
      return taskSummary ? `${taskSummary.completed}/${taskSummary.total}` : null;
    }
    if (tab === "changes") return changes?.fileCount ? String(changes.fileCount) : null;
    if (tab === "agents") return agents ? String(agents.count) : null;
    return queue ? String(queue.turns.length) : null;
  };

  const content =
    selected === null ? null : expanded ? (
      <div className="flex flex-col gap-2 p-2.5" data-testid="composer-status-dock">
        <div className="flex min-w-0 items-center justify-between gap-3 px-0.5">
          {available.length > 1 ? (
            <div
              role="tablist"
              aria-label={t("chat:composerDock_status")}
              className="flex min-w-0 items-center gap-1"
            >
              {available.map((tab) => (
                <button
                  key={tab}
                  type="button"
                  role="tab"
                  aria-selected={tab === selected}
                  data-testid={`composer-dock-tab-${tab}`}
                  className={cn(
                    "h-7 shrink-0 cursor-pointer rounded-md px-2.5 text-ui outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--color-border-focus)]",
                    tab === selected
                      ? "bg-open-item font-medium text-foreground"
                      : "text-muted-foreground hover:bg-row-hover hover:text-foreground",
                  )}
                  onClick={() => setPickedTab(tab)}
                >
                  {tabLabel(tab)}
                </button>
              ))}
            </div>
          ) : (
            <span className="truncate px-2 text-ui font-medium text-foreground">
              {tabLabel(selected)}
            </span>
          )}
          <div className="flex shrink-0 items-center gap-2">
            <DockHeaderActions
              tab={selected}
              count={tabCount(selected)}
              tasks={tasks}
              changes={changes}
              agents={agents}
            />
            <IconButton
              size="icon-sm"
              label={t("chat:composerDock_collapse")}
              className="text-muted-foreground"
              aria-expanded
              onClick={() => setExpanded(false)}
            >
              <ChevronDownIcon />
            </IconButton>
          </div>
        </div>
        <div role="tabpanel" aria-label={tabLabel(selected)}>
          {selected === "tasks" && tasks ? <DockTaskRows tasks={tasks} /> : null}
          {selected === "changes" && changes ? <DockChangeRows changes={changes} /> : null}
          {selected === "agents" && agents ? <DockAgentRows agents={agents} /> : null}
          {selected === "queue" && queue ? <DockQueueRows queue={queue} /> : null}
        </div>
      </div>
    ) : (
      <DockCollapsedRow
        lead={
          available[0] === "tasks" && taskSummary?.current
            ? taskSummary.current
            : queue?.pause && available[0] === "queue"
              ? t("chat:queuePaused")
              : tabLabel(available[0]!)
        }
        leadCount={tabCount(available[0]!)}
        others={available.slice(1).map((tab) => {
          const count = tab === "queue" && queue?.pause ? null : tabCount(tab);
          const label = tab === "queue" && queue?.pause ? t("chat:queuePaused") : tabLabel(tab);
          return count ? `${label} ${count}` : label;
        })}
        expandLabel={t("chat:composerDock_expand")}
        onExpand={() => setExpanded(true)}
      />
    );

  return <ComposerDock open={selected !== null}>{content}</ComposerDock>;
}

function DockCollapsedRow({
  lead,
  leadCount,
  others,
  expandLabel,
  onExpand,
}: {
  lead: string;
  leadCount: string | null;
  others: string[];
  expandLabel: string;
  onExpand: () => void;
}) {
  return (
    <button
      type="button"
      aria-expanded={false}
      aria-label={expandLabel}
      title={expandLabel}
      data-testid="composer-status-dock-collapsed"
      className="flex h-8 w-full min-w-0 cursor-pointer items-center justify-between gap-3 px-3 text-left outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--color-border-focus)] focus-visible:ring-inset"
      onClick={onExpand}
    >
      <span className="min-w-0 truncate text-ui font-medium text-foreground">{lead}</span>
      <span className="flex shrink-0 items-center gap-2.5 text-ui-sm text-muted-foreground">
        {others.length > 0 ? <span>{others.join(" · ")}</span> : null}
        {leadCount ? <span className="tabular-nums">{leadCount}</span> : null}
        <ChevronUpIcon aria-hidden className="size-4" />
      </span>
    </button>
  );
}

function DockHeaderActions({
  tab,
  count,
  tasks,
  changes,
  agents,
}: {
  tab: ComposerStatusDockTab;
  count: string | null;
  tasks: ComposerStatusDockTasks | null;
  changes: ComposerStatusDockChanges | null;
  agents: ComposerStatusDockAgents | null;
}) {
  const { t } = useTranslation();
  if (tab === "changes") {
    return changes?.onReview ? (
      <Button type="button" variant="secondary" size="sm" onClick={changes.onReview}>
        {t("chat:composerDock_review")}
      </Button>
    ) : null;
  }
  const openInSidebar =
    tab === "tasks" ? tasks?.onOpenSidebar : tab === "agents" ? agents?.onShow : undefined;
  return (
    <>
      {count ? <span className={DOCK_META_CLASS_NAME}>{count}</span> : null}
      {openInSidebar ? (
        <IconButton
          size="icon-sm"
          label={
            tab === "tasks"
              ? t("chat:activeTaskList_openTasksSidebar")
              : t("chat:composerDock_openAgents")
          }
          className="text-muted-foreground"
          onClick={openInSidebar}
        >
          <LayoutRightIcon />
        </IconButton>
      ) : null}
    </>
  );
}

function DockTaskRows({ tasks }: { tasks: ComposerStatusDockTasks }) {
  const { t } = useTranslation();
  const listRef = useRef<HTMLOListElement>(null);
  const occurrences = new Map<string, number>();

  // Opening a long list starts at the running task. Only the list's own scrollTop moves:
  // scrollIntoView would also scroll the transcript and pull a detached reader down.
  useLayoutEffect(() => {
    const list = listRef.current;
    const running = list?.querySelector<HTMLElement>('[data-status="inProgress"]');
    if (!list || !running || list.scrollHeight <= list.clientHeight) return;
    const offset = running.getBoundingClientRect().top - list.getBoundingClientRect().top;
    list.scrollTop += offset - (list.clientHeight - running.offsetHeight) / 2;
  }, []);
  return (
    <>
      <ol ref={listRef} className={DOCK_ROWS_CLASS_NAME} data-testid="composer-dock-task-rows">
        {tasks.list.tasks.map((task) => {
          const occurrence = (occurrences.get(task.task) ?? 0) + 1;
          occurrences.set(task.task, occurrence);
          const running = task.status === "inProgress";
          return (
            <li
              key={`${task.task}:${occurrence}`}
              data-status={task.status}
              className={cn(
                DOCK_ROW_CLASS_NAME,
                task.status === "completed" ? "text-muted-foreground" : "text-foreground",
                running && "bg-open-item font-medium",
              )}
            >
              {task.status === "completed" ? (
                <CheckIcon aria-hidden className={DOCK_GLYPH_CLASS_NAME} />
              ) : running ? (
                <LiveStatusSpinner
                  className={cn(DOCK_GLYPH_CLASS_NAME, "text-thread-status-working")}
                />
              ) : (
                <CircleIcon
                  aria-hidden
                  className={cn(DOCK_GLYPH_CLASS_NAME, "text-muted-foreground")}
                />
              )}
              <span className="min-w-0 truncate">{task.task}</span>
            </li>
          );
        })}
      </ol>
      {tasks.backgroundTaskCount > 0 ? (
        <p className="px-2.5 pt-1.5 text-ui-sm text-muted-foreground">
          {tasks.backgroundTaskCount} {t("chat:background")}{" "}
          {pluralize(tasks.backgroundTaskCount, "agent")}
        </p>
      ) : null}
    </>
  );
}

function DockChangeRows({ changes }: { changes: ComposerStatusDockChanges }) {
  const { t } = useTranslation();
  if (changes.files.length === 0) {
    return (
      <p className={cn(DOCK_ROW_CLASS_NAME, "text-muted-foreground")}>
        {changes.fileCount === null
          ? t("chat:filesChanged")
          : t("chat:filesChangedCount", { count: changes.fileCount })}
      </p>
    );
  }
  return (
    <ul className={DOCK_ROWS_CLASS_NAME} data-testid="composer-dock-change-rows">
      {changes.files.map((file) => {
        const label = (
          <>
            <FileIcon aria-hidden className={cn(DOCK_GLYPH_CLASS_NAME, "text-muted-foreground")} />
            <span className="min-w-0 flex-1 truncate text-foreground">{file.path}</span>
            <DiffStat
              className={DOCK_META_CLASS_NAME}
              additions={file.additions ?? 0}
              deletions={file.deletions ?? 0}
            />
          </>
        );
        return (
          <li key={file.path} className="flex">
            {changes.onOpenFile ? (
              <button
                type="button"
                title={file.path}
                className={cn(DOCK_ROW_CLASS_NAME, DOCK_INTERACTIVE_ROW_CLASS_NAME)}
                onClick={() => changes.onOpenFile?.(file.path)}
              >
                {label}
              </button>
            ) : (
              <div title={file.path} className={cn(DOCK_ROW_CLASS_NAME, "w-full")}>
                {label}
              </div>
            )}
          </li>
        );
      })}
    </ul>
  );
}

/** Its own component so the roster and the ticking clock only run while the tab is open. */
function DockAgentRows({ agents }: { agents: ComposerStatusDockAgents }) {
  const { t } = useTranslation();
  const { roster, source } = useThreadSubagentRoster(agents.hostThreadId);
  const { stopSubagent } = useSubagentRunControls(source.stripSourceThreadId);
  const nowMs = useNowMs(roster.active.length > 0, 1_000);

  if (roster.active.length === 0) {
    // The count can run ahead of the roster (an agent call still starting): say so plainly.
    return (
      <button
        type="button"
        className={cn(
          DOCK_ROW_CLASS_NAME,
          DOCK_INTERACTIVE_ROW_CLASS_NAME,
          "text-muted-foreground",
        )}
        onClick={agents.onShow}
      >
        <BotIcon aria-hidden className={DOCK_GLYPH_CLASS_NAME} />
        <span className="min-w-0 truncate">
          {agents.count} {pluralize(agents.count, "agent")} {t("chat:running")}
        </span>
      </button>
    );
  }

  return (
    <ul className={DOCK_ROWS_CLASS_NAME} data-testid="composer-dock-agent-rows">
      {roster.active.map((item) => {
        const elapsedMs = environmentSubagentElapsedMs(item, nowMs);
        return (
          <li
            key={item.key}
            className={cn(DOCK_ROW_CLASS_NAME, "pr-1", item.isViewed && "bg-open-item")}
            title={item.fullLabel}
          >
            <BotIcon aria-hidden className={cn(DOCK_GLYPH_CLASS_NAME, "text-muted-foreground")} />
            <span className="shrink-0 truncate font-medium text-foreground">
              {item.primaryLabel}
            </span>
            <span className="min-w-0 flex-1 truncate text-muted-foreground">
              {item.statusLabel ?? t("chat:runStatus_running")}
            </span>
            {elapsedMs !== null ? (
              <span className={DOCK_META_CLASS_NAME}>{formatClockDuration(elapsedMs)}</span>
            ) : null}
            <IconButton
              size="icon-xs"
              label={t("chat:composerDock_stopAgent")}
              className="text-muted-foreground"
              onClick={() => void stopSubagent(item)}
            >
              <StopIcon />
            </IconButton>
          </li>
        );
      })}
    </ul>
  );
}

function DockQueueRows({ queue }: { queue: ComposerStatusDockQueue }): ReactNode {
  return (
    <div className="flex flex-col gap-0.5">
      {queue.pause && queue.onResume && queue.onEditPaused ? (
        <QueuedComposerPausedNotice
          pause={queue.pause}
          onResume={queue.onResume}
          onEdit={queue.onEditPaused}
          resumeDisabled={queue.resumeDisabled}
        />
      ) : null}
      <ul className={DOCK_ROWS_CLASS_NAME} data-testid="composer-dock-queue-rows">
        {queue.turns.map((queuedTurn) => (
          <li
            key={queuedTurn.id}
            data-testid="queued-follow-up-row"
            className={cn(DOCK_ROW_CLASS_NAME, "justify-between pr-1")}
          >
            <ChatMarkdown
              text={compactQueuedComposerPreviewMarkdown(queuedTurn.previewText)}
              cwd={queue.cwd}
              isStreaming={false}
              // The dock row is 400 like the other tabs' rows; the row height bounds the line.
              className={cn(
                COMPOSER_STACKED_PANEL_PREVIEW_MARKDOWN_CLASS_NAME,
                "max-h-none min-w-0 flex-1 font-normal",
              )}
            />
            <QueuedComposerActions
              queuedTurn={queuedTurn}
              onSteer={queue.onSteer}
              steerDisabled={queue.resumeDisabled}
              onRemove={queue.onRemove}
              onEdit={queue.onEdit}
            />
          </li>
        ))}
      </ul>
    </div>
  );
}
