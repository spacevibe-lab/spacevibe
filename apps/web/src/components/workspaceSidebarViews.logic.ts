// FILE: workspaceSidebarViews.logic.ts
// Purpose: The workspace redesign's sidebar views (D45, `workspace-sidebar` switch): which
// threads each flat view lists and in what order.
// Layer: Pure sidebar logic
// Exports: view ids, their storage key and schema, and the Recent and Done list builders.

import * as Schema from "effect/Schema";

import type { SidebarThreadSummary } from "../types";
import {
  type ActivityViewModel,
  resolveActivityDateBucket,
  resolveActivityRecencyMs,
} from "./SidebarActivityView.logic";

export const WORKSPACE_SIDEBAR_VIEWS = ["projects", "recent", "done", "snoozed"] as const;
export type WorkspaceSidebarView = (typeof WORKSPACE_SIDEBAR_VIEWS)[number];
/** The views that list threads from every project in one column. */
export type WorkspaceSidebarFlatView = Exclude<WorkspaceSidebarView, "projects">;

export const WorkspaceSidebarViewSchema = Schema.Literals(WORKSPACE_SIDEBAR_VIEWS);
/** Its own key, so the switch never rewrites the shared sidebar UI blob Stable reads. */
export const WORKSPACE_SIDEBAR_VIEW_STORAGE_KEY = "spacevibe:workspace-sidebar-view:v1";

function compareRecency(left: SidebarThreadSummary, right: SidebarThreadSummary): number {
  return (
    resolveActivityRecencyMs(right) - resolveActivityRecencyMs(left) ||
    left.id.localeCompare(right.id)
  );
}

function parseTimestampMs(value: string | null | undefined): number {
  if (!value) return 0;
  const parsed = Date.parse(value);
  return Number.isNaN(parsed) ? 0 : parsed;
}

/**
 * Recent (D45): every unpinned thread that is not done or snoozed, newest activity first,
 * in two sections. Parked drafts rejoin their place by time (the view has no Drafts
 * section), unless marked done, and yesterday folds into Earlier.
 */
export function buildWorkspaceRecentSections(
  model: Pick<ActivityViewModel, "drafts" | "active">,
  isSettled: (thread: SidebarThreadSummary) => boolean,
  nowMs: number,
): { today: SidebarThreadSummary[]; earlier: SidebarThreadSummary[] } {
  const today: SidebarThreadSummary[] = [];
  const earlier: SidebarThreadSummary[] = [];
  const open = [...model.drafts.filter((thread) => !isSettled(thread)), ...model.active];
  for (const thread of open.toSorted(compareRecency)) {
    if (resolveActivityDateBucket(thread, nowMs) === "today") today.push(thread);
    else earlier.push(thread);
  }
  return { today, earlier };
}

/**
 * Done (D45): every thread marked done, pinned ones and ones holding a parked draft included,
 * most recently marked first. Optimistically settled threads have no `settledAt` yet; their
 * latest activity stands in.
 */
export function buildWorkspaceDoneThreads(
  model: Pick<ActivityViewModel, "pinned" | "settled" | "drafts">,
  isSettled: (thread: SidebarThreadSummary) => boolean,
): SidebarThreadSummary[] {
  const settledMs = (thread: SidebarThreadSummary) =>
    parseTimestampMs(thread.settledAt) || resolveActivityRecencyMs(thread);
  return [
    ...model.settled,
    ...model.pinned.filter(isSettled),
    ...model.drafts.filter(isSettled),
  ].toSorted(
    (left, right) => settledMs(right) - settledMs(left) || left.id.localeCompare(right.id),
  );
}
