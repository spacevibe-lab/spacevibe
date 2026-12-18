// FILE: ComposerStatusDock.logic.ts
// Purpose: Pure rules for the Composer Dock's status tabs (DESIGN.md "Composer Dock"): which
//          tabs show, which one is selected, and what the collapsed row says.
// Layer: Chat composer logic
// Exports: ComposerStatusDockTab, COMPOSER_STATUS_DOCK_TAB_ORDER, availableStatusDockTabs,
//          resolveStatusDockTab, summarizeDockTasks

import type { ActiveTaskListState } from "../../session-logic";

export type ComposerStatusDockTab = "tasks" | "changes" | "agents" | "queue";

export const COMPOSER_STATUS_DOCK_TAB_ORDER: readonly ComposerStatusDockTab[] = [
  "tasks",
  "changes",
  "agents",
  "queue",
];

/** A tab shows only while it has content, always in the same order. */
export function availableStatusDockTabs(
  hasContent: Record<ComposerStatusDockTab, boolean>,
): ComposerStatusDockTab[] {
  return COMPOSER_STATUS_DOCK_TAB_ORDER.filter((tab) => hasContent[tab]);
}

/** The picked tab while it still has content, otherwise the first tab that does. */
export function resolveStatusDockTab(
  available: readonly ComposerStatusDockTab[],
  picked: ComposerStatusDockTab | null,
): ComposerStatusDockTab | null {
  if (picked !== null && available.includes(picked)) return picked;
  return available[0] ?? null;
}

export interface DockTaskSummary {
  completed: number;
  total: number;
  /** The task the collapsed row names: the running one, else the next pending, else the last. */
  current: string | null;
}

export function summarizeDockTasks(tasks: ActiveTaskListState["tasks"]): DockTaskSummary {
  const completed = tasks.filter((task) => task.status === "completed").length;
  const current =
    tasks.find((task) => task.status === "inProgress") ??
    tasks.find((task) => task.status === "pending") ??
    tasks.at(-1) ??
    null;
  return { completed, total: tasks.length, current: current?.task ?? null };
}
