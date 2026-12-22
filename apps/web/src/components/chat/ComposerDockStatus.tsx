// FILE: ComposerDockStatus.tsx
// Purpose: The status tabs inside the composer dock (DESIGN.md "Composer Dock"): Tasks,
// Changes, Agents and Queue, each shown only while it has content. Collapsed, the dock is one row
// (the running task with its count, then the other tabs' counts); expanded, a tab header
// with the selected tab's count and its open-in-sidebar action above that tab's rows.
// Queueing a message opens the Queue tab, so its Steer / Edit / Delete stay one click away.
// Layer: Chat composer UI
// Exports: ComposerDockStatus, composerDockStatusHasContent, ComposerDockStatusProps

import type { ThreadId } from "@spacevibe/contracts";
import { pluralize } from "@spacevibe/shared/text";
import { useLayoutEffect, useRef, useState } from "react";

import { useNowMs } from "~/hooks/useNowMs";
import { useTranslation } from "~/i18n";
import { BotIcon, CustomizeIcon, PanelLeftIcon, PanelRightCloseIcon } from "~/lib/icons";
import { cn } from "~/lib/utils";
import type { ActiveTaskListState } from "../../session-logic";
import type { TurnDiffFileChange } from "../../types";
import { Button } from "../ui/button";
import { LiveStatusSpinner } from "../ui/spinner";
import { ComposerQueuedRows, type ComposerQueuedRowsProps } from "./ComposerQueuedHeader";
import { DiffStatLabel } from "./DiffStatLabel";
import { ActiveSubagentRow } from "./SubagentsDockPane";
import { TaskProgressSteps } from "./TaskProgressSteps";
import {
  COMPOSER_STACKED_PANEL_ICON_BUTTON_CLASS_NAME,
  COMPOSER_STACKED_PANEL_ICON_CLASS_NAME,
  COMPOSER_STACKED_PANEL_SCROLL_REGION_CLASS_NAME,
} from "./composerStackedPanelStyles";
import { useSubagentRunControls } from "./useSubagentRunControls";
import { useThreadSubagentRoster } from "./useSubagentStripSource";

type DockTab = "tasks" | "changes" | "agents" | "queue";

export interface ComposerDockStatusProps {
  tasks: {
    list: ActiveTaskListState;
    backgroundTaskCount: number;
    onOpenSidebar: () => void;
  } | null;
  changes: {
    files: readonly TurnDiffFileChange[];
    /** Null while only in-turn edit work is known, before the turn's diff totals land. */
    fileCount: number | null;
    additions: number;
    deletions: number;
    onReview?: (() => void) | undefined;
    /** Opens one file's diff for the turn; rows are static without it. */
    onOpenFile?: ((path: string) => void) | undefined;
  } | null;
  agents: { count: number; threadId: ThreadId; onShow: () => void } | null;
  queue: ComposerQueuedRowsProps | null;
}

export function composerDockStatusHasContent(props: ComposerDockStatusProps): boolean {
  return availableTabs(props).length > 0;
}

function queuedCount(queue: ComposerDockStatusProps["queue"]): number {
  return queue?.queuedTurns.length ?? 0;
}

function availableTabs({ tasks, changes, agents, queue }: ComposerDockStatusProps): DockTab[] {
  const tabs: DockTab[] = [];
  if (tasks && tasks.list.tasks.length > 0) tabs.push("tasks");
  if (changes && changes.fileCount !== 0) tabs.push("changes");
  if (agents && agents.count > 0) tabs.push("agents");
  if (queuedCount(queue) > 0) tabs.push("queue");
  return tabs;
}

function taskCounts(list: ActiveTaskListState) {
  const completed = list.tasks.filter((task) => task.status === "completed").length;
  return { completed, total: list.tasks.length };
}

/** The task the collapsed row names: the running one, else the next pending, else the last. */
function currentTask(list: ActiveTaskListState) {
  return (
    list.tasks.find((task) => task.status === "inProgress") ??
    list.tasks.find((task) => task.status === "pending") ??
    list.tasks.at(-1) ??
    null
  );
}

const DOCK_ROW_CLASS_NAME = "flex h-8 min-w-0 items-center gap-2 px-2 text-ui";
const DOCK_META_CLASS_NAME = "shrink-0 text-ui tabular-nums text-muted-foreground";

export function ComposerDockStatus(props: ComposerDockStatusProps) {
  const { t } = useTranslation();
  const queueCount = queuedCount(props.queue);
  const [expanded, setExpanded] = useState(queueCount > 0);
  const [selectedTab, setSelectedTab] = useState<DockTab>(queueCount > 0 ? "queue" : "tasks");
  const [seenQueueCount, setSeenQueueCount] = useState(queueCount);
  if (queueCount !== seenQueueCount) {
    setSeenQueueCount(queueCount);
    // A newly queued message opens the Queue tab; a message leaving the queue changes nothing.
    if (queueCount > seenQueueCount) {
      setSelectedTab("queue");
      setExpanded(true);
    }
  }

  const tabs = availableTabs(props);
  const activeTab = tabs.includes(selectedTab) ? selectedTab : (tabs[0] ?? null);
  const scrollRegionRef = useRef<HTMLDivElement>(null);

  // A long task list opens at the running task. Only the region's own scrollTop moves:
  // scrollIntoView would also scroll the transcript and pull a detached reader down.
  useLayoutEffect(() => {
    const region = scrollRegionRef.current;
    if (!expanded || activeTab !== "tasks" || !region) return;
    if (region.scrollHeight <= region.clientHeight) return;
    const running = region.querySelector<HTMLElement>('[data-task-status="inProgress"]');
    if (!running) return;
    const offset = running.getBoundingClientRect().top - region.getBoundingClientRect().top;
    region.scrollTop += offset - (region.clientHeight - running.offsetHeight) / 2;
  }, [expanded, activeTab]);

  if (activeTab === null) return null;

  const tabLabel = (tab: DockTab) =>
    tab === "tasks"
      ? t("chat:tasks")
      : tab === "changes"
        ? t("git:panel_changes")
        : tab === "agents"
          ? t("chat:dock_agents")
          : t("chat:dock_queue");
  const tabCount = (tab: DockTab): string | null => {
    if (tab === "tasks" && props.tasks) {
      const { completed, total } = taskCounts(props.tasks.list);
      return `${completed}/${total}`;
    }
    if (tab === "changes" && props.changes) {
      return props.changes.fileCount === null ? null : String(props.changes.fileCount);
    }
    if (tab === "agents" && props.agents) return String(props.agents.count);
    if (tab === "queue") return String(queueCount);
    return null;
  };

  if (!expanded) {
    const task = props.tasks ? currentTask(props.tasks.list) : null;
    const otherTabs = tabs.filter((tab) => tab !== "tasks" || task === null);
    const otherSummary = otherTabs
      .map((tab) => [tabLabel(tab), tabCount(tab)].filter(Boolean).join(" "))
      .join(" · ");
    return (
      <button
        type="button"
        className={cn(
          DOCK_ROW_CLASS_NAME,
          "w-full rounded-md text-left outline-none transition-colors hover:bg-open-item focus-visible:ring-1 focus-visible:ring-ring",
        )}
        aria-expanded={false}
        aria-label={t("chat:dock_showActivity")}
        data-testid="composer-dock-collapsed"
        onClick={() => {
          setSelectedTab(tabs[0]!);
          setExpanded(true);
        }}
      >
        {task ? (
          <>
            {task.status === "inProgress" ? (
              <LiveStatusSpinner className={COMPOSER_STACKED_PANEL_ICON_CLASS_NAME} />
            ) : (
              <CustomizeIcon className={COMPOSER_STACKED_PANEL_ICON_CLASS_NAME} />
            )}
            <span className="min-w-0 flex-1 truncate text-foreground">{task.task}</span>
          </>
        ) : null}
        {otherSummary ? (
          <span
            className={cn(
              "truncate text-muted-foreground",
              task ? "max-w-[50%] shrink-0" : "min-w-0 flex-1",
            )}
          >
            {otherSummary}
          </span>
        ) : null}
        {task ? <span className={DOCK_META_CLASS_NAME}>{tabCount("tasks")}</span> : null}
      </button>
    );
  }

  const activeCount = tabCount(activeTab);
  return (
    <div data-testid="composer-dock-status" aria-label={t("chat:dock_activity")} role="group">
      <div className="flex h-8 min-w-0 items-center gap-1 px-1">
        <div className="flex min-w-0 flex-1 items-center gap-0.5">
          {tabs.map((tab) => {
            const selected = tab === activeTab;
            return (
              <Button
                key={tab}
                type="button"
                variant="ghost"
                size="xs"
                className={cn(
                  "text-ui sm:text-ui",
                  selected
                    ? "bg-open-item text-foreground hover:bg-open-item"
                    : "text-muted-foreground",
                )}
                aria-pressed={selected}
                // The selected tab again folds the dock back to its one row.
                aria-expanded={selected ? true : undefined}
                title={selected ? t("chat:dock_hideActivity") : undefined}
                data-testid={`composer-dock-tab-${tab}`}
                onClick={() => (selected ? setExpanded(false) : setSelectedTab(tab))}
              >
                {tabLabel(tab)}
              </Button>
            );
          })}
        </div>
        {activeCount !== null ? <span className={DOCK_META_CLASS_NAME}>{activeCount}</span> : null}
        <DockTabAction tab={activeTab} {...props} />
      </div>
      <div
        ref={scrollRegionRef}
        data-testid="composer-dock-scroll-region"
        className={cn(
          "px-1 pb-1",
          COMPOSER_STACKED_PANEL_SCROLL_REGION_CLASS_NAME,
          // The 32px header stays put: only this list scrolls when the dock is capped lower.
          "max-h-[min(14rem,calc(var(--composer-dock-max-height,100dvh)-2rem))]",
        )}
      >
        {activeTab === "tasks" && props.tasks ? <TasksTab {...props.tasks} /> : null}
        {activeTab === "changes" && props.changes ? <ChangesTab {...props.changes} /> : null}
        {activeTab === "agents" && props.agents ? <AgentsTab {...props.agents} /> : null}
        {activeTab === "queue" && props.queue ? <ComposerQueuedRows {...props.queue} /> : null}
      </div>
    </div>
  );
}

function DockTabAction({
  tab,
  tasks,
  changes,
  agents,
}: ComposerDockStatusProps & { tab: DockTab }) {
  const { t } = useTranslation();
  if (tab === "tasks" && tasks) {
    return (
      <Button
        type="button"
        variant="ghost"
        size="icon-xs"
        className={COMPOSER_STACKED_PANEL_ICON_BUTTON_CLASS_NAME}
        onClick={tasks.onOpenSidebar}
        aria-label={t("chat:activeTaskList_openTasksSidebar")}
        title={t("chat:activeTaskList_openTasksSidebar")}
      >
        <PanelLeftIcon className="size-3" />
      </Button>
    );
  }
  if (tab === "changes" && changes?.onReview) {
    return (
      <Button
        type="button"
        variant="ghost"
        size="xs"
        className="text-ui sm:text-ui"
        onClick={changes.onReview}
      >
        {t("chat:review")}
      </Button>
    );
  }
  if (tab === "agents" && agents) {
    return (
      <Button
        type="button"
        variant="ghost"
        size="icon-xs"
        className={COMPOSER_STACKED_PANEL_ICON_BUTTON_CLASS_NAME}
        onClick={agents.onShow}
        aria-label={t("chat:dock_openAgents")}
        title={t("chat:dock_openAgents")}
      >
        <PanelRightCloseIcon className="size-3" />
      </Button>
    );
  }
  return null;
}

function TasksTab({ list, backgroundTaskCount }: NonNullable<ComposerDockStatusProps["tasks"]>) {
  const { t } = useTranslation();
  const occurrences = new Map<string, number>();
  return (
    <>
      <TaskProgressSteps
        variant="dock"
        steps={list.tasks.map((task) => {
          const occurrence = (occurrences.get(task.task) ?? 0) + 1;
          occurrences.set(task.task, occurrence);
          return {
            id: `${task.task}:${occurrence}`,
            text: task.task,
            status: task.status,
          };
        })}
      />
      {backgroundTaskCount > 0 ? (
        <div className={cn(DOCK_ROW_CLASS_NAME, "text-muted-foreground")}>
          <BotIcon className="size-3 shrink-0" />
          <span className="truncate">
            {backgroundTaskCount} {t("chat:background")} {pluralize(backgroundTaskCount, "agent")}
          </span>
        </div>
      ) : null}
    </>
  );
}

function ChangesTab({
  files,
  fileCount,
  onOpenFile,
}: NonNullable<ComposerDockStatusProps["changes"]>) {
  const { t } = useTranslation();
  if (files.length === 0) {
    return (
      <div className={cn(DOCK_ROW_CLASS_NAME, "text-muted-foreground")}>
        {fileCount === null
          ? t("chat:filesChanged")
          : t("chat:filesChangedCount", { count: fileCount })}
      </div>
    );
  }
  return (
    <ul data-testid="composer-dock-changes">
      {files.map((file) => {
        const content = (
          <>
            <span className="min-w-0 flex-1 truncate text-foreground">{file.path}</span>
            {file.additions !== undefined || file.deletions !== undefined ? (
              <span className={DOCK_META_CLASS_NAME}>
                <DiffStatLabel additions={file.additions ?? 0} deletions={file.deletions ?? 0} />
              </span>
            ) : null}
          </>
        );
        return onOpenFile ? (
          <li key={file.path} className="flex">
            <button
              type="button"
              title={file.path}
              className={cn(
                DOCK_ROW_CLASS_NAME,
                "w-full rounded-md text-left outline-none transition-colors hover:bg-open-item focus-visible:ring-1 focus-visible:ring-ring",
              )}
              onClick={() => onOpenFile(file.path)}
            >
              {content}
            </button>
          </li>
        ) : (
          <li key={file.path} className={DOCK_ROW_CLASS_NAME} title={file.path}>
            {content}
          </li>
        );
      })}
    </ul>
  );
}

function AgentsTab({ count, threadId, onShow }: NonNullable<ComposerDockStatusProps["agents"]>) {
  const { t } = useTranslation();
  const { roster, source } = useThreadSubagentRoster(threadId);
  const { backgroundSubagent, stopSubagent } = useSubagentRunControls(source.stripSourceThreadId);
  const nowMs = useNowMs(roster.active.length > 0, 1_000);
  if (roster.active.length === 0) {
    return (
      <div className={cn(DOCK_ROW_CLASS_NAME, "text-muted-foreground")}>
        {count} {pluralize(count, "agent")} {t("chat:running")}
      </div>
    );
  }
  return (
    <div data-testid="composer-dock-agents">
      {roster.active.map((item) => (
        <ActiveSubagentRow
          key={item.key}
          item={item}
          nowMs={nowMs}
          onOpen={onShow}
          onBackground={(target) => void backgroundSubagent(target)}
          onStop={(target) => void stopSubagent(target)}
        />
      ))}
    </div>
  );
}
