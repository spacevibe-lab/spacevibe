export { resolveActivityDayStartMs } from "@spacevibe/shared/inboxDay";
// FILE: SidebarActivityView.logic.ts
// Purpose: Pure grouping/sorting model for the sidebar Activity view (threads as tasks).
// Exports: eligibility, stable ordering, settle helpers, the view-model builder, and the
//          Priority ranking behind the section, the bell's dot, and "next needing attention".

import type {
  OrchestrationThreadPullRequest,
  OrchestrationThreadPullRequestLink,
  ThreadId,
} from "@spacevibe/contracts";
import {
  compareLinkedPullRequests,
  pullRequestLinkKey,
  visiblePullRequestLinks,
} from "@spacevibe/shared/threadPullRequestLinks";
import type { SidebarThreadSummary } from "../types";
import {
  hasUnseenCompletion,
  hasUnseenSnoozeReturn,
  isThreadActivelyWorking,
  type ThreadStatusPill,
} from "./Sidebar.logic";

export function isThreadRunningForActivity(
  thread: Pick<SidebarThreadSummary, "hasLiveTailWork" | "session" | "latestTurn">,
): boolean {
  return isThreadActivelyWorking(thread) || thread.session?.status === "connecting";
}

/**
 * Threads that belong in the task feed: top-level, not archived, and having run
 * at least once, or explicitly snoozed/reminded. Ordinary drafts stay out,
 * but a thread whose very first turn is starting up already counts as work.
 */
export function isActivityThread(thread: SidebarThreadSummary, preparingWorktree = false): boolean {
  if (thread.archivedAt != null) return false;
  if (thread.parentThreadId) return false;
  return (
    preparingWorktree ||
    thread.snoozedUntil != null ||
    thread.snoozeReminderAt != null ||
    thread.latestTurn !== null ||
    isThreadRunningForActivity(thread)
  );
}

export function isThreadSettledForActivity(
  thread: Pick<SidebarThreadSummary, "id" | "settledAt" | "latestHumanMessageAt">,
  settledOverrideByThreadId?: ReadonlyMap<ThreadId, boolean>,
): boolean {
  const override = settledOverrideByThreadId?.get(thread.id);
  if (override !== undefined) return override;
  return (
    thread.settledAt != null &&
    parseTimestampMs(thread.latestHumanMessageAt) <= parseTimestampMs(thread.settledAt)
  );
}

function parseTimestampMs(value: string | null | undefined): number {
  if (!value) return 0;
  const parsed = Date.parse(value);
  return Number.isNaN(parsed) ? 0 : parsed;
}

/** Human sends and intentional reminder wakeups move rows; background work and reads do not. */
export type ActivityRecencyInput = Pick<
  SidebarThreadSummary,
  "createdAt" | "latestHumanMessageAt" | "snoozeReminderAt"
>;

export function resolveActivityRecencyIso(thread: ActivityRecencyInput): string {
  if (parseTimestampMs(thread.snoozeReminderAt) > parseTimestampMs(thread.latestHumanMessageAt)) {
    return thread.snoozeReminderAt!;
  }
  return thread.latestHumanMessageAt && parseTimestampMs(thread.latestHumanMessageAt) > 0
    ? thread.latestHumanMessageAt
    : thread.createdAt;
}

export function resolveActivityRecencyMs(thread: ActivityRecencyInput): number {
  return parseTimestampMs(resolveActivityRecencyIso(thread));
}

/**
 * Last resort so equal timestamps still produce one fixed order: without it the
 * rows would follow whatever order the incoming thread list happened to have on
 * that render, which is exactly the flicker this sort is meant to prevent.
 */
function compareThreadIds(
  left: Pick<SidebarThreadSummary, "id">,
  right: Pick<SidebarThreadSummary, "id">,
): number {
  return left.id.localeCompare(right.id);
}

export interface ActivityViewModel {
  pinned: SidebarThreadSummary[];
  /**
   * Unpinned, idle chats with an unsent composer message, other than the open one;
   * they lead the feed until sent or cleared.
   */
  drafts: SidebarThreadSummary[];
  active: SidebarThreadSummary[];
  settled: SidebarThreadSummary[];
  snoozed: SidebarThreadSummary[];
}

/**
 * True when an unsent composer draft should lift the thread into Drafts (or to
 * the top of Pinned). The open thread and threads that are working or starting
 * a turn keep their place, so typing a follow-up never makes a row jump; their
 * pencil glyph still marks the draft.
 */
function isParkedActivityDraft(
  thread: Pick<SidebarThreadSummary, "id" | "hasLiveTailWork" | "session" | "latestTurn">,
  input: {
    draftThreadIdSet: ReadonlySet<ThreadId> | null;
    activeThreadId: ThreadId | null;
  },
): boolean {
  if (!input.draftThreadIdSet?.has(thread.id)) return false;
  if (thread.id === input.activeThreadId) return false;
  return !(
    isThreadRunningForActivity(thread) ||
    thread.session?.orchestrationStatus === "starting" ||
    thread.latestTurn?.state === "running"
  );
}

/**
 * Pinned, draft, and active rows follow human sends; explicitly settled rows keep
 * settlement order. Pinned drafts stay pinned but lead that section.
 */
export function buildActivityViewModel(input: {
  threads: readonly SidebarThreadSummary[];
  pinnedThreadIdSet: ReadonlySet<ThreadId>;
  draftThreadIdSet?: ReadonlySet<ThreadId>;
  /** First sends preparing a worktree have no provider session or turn yet. */
  preparingThreadIdSet?: ReadonlySet<ThreadId>;
  /** The open thread: its draft is being typed, so it never moves to Drafts. */
  activeThreadId?: ThreadId | null;
  settledOverrideByThreadId?: ReadonlyMap<ThreadId, boolean>;
  /**
   * The redesign's flat views (D45) list every thread, including one with no turn yet, so a
   * new or idle thread never drops out of all four views.
   */
  includeIdleThreads?: boolean;
}): ActivityViewModel {
  const draftOptions = {
    draftThreadIdSet: input.draftThreadIdSet ?? null,
    activeThreadId: input.activeThreadId ?? null,
  };
  const isDraft = (thread: SidebarThreadSummary) =>
    !input.preparingThreadIdSet?.has(thread.id) && isParkedActivityDraft(thread, draftOptions);
  const pinned: SidebarThreadSummary[] = [];
  const drafts: SidebarThreadSummary[] = [];
  const active: SidebarThreadSummary[] = [];
  const settled: SidebarThreadSummary[] = [];
  const snoozed: SidebarThreadSummary[] = [];

  for (const thread of input.threads) {
    if (
      input.includeIdleThreads
        ? thread.archivedAt != null || thread.parentThreadId
        : !isActivityThread(thread, input.preparingThreadIdSet?.has(thread.id))
    ) {
      continue;
    }
    // The server clears snooze on expiry. Client clocks must not surface a thread
    // before that durable update, and pins cannot bypass the user's snooze.
    if (thread.snoozedUntil != null) {
      snoozed.push(thread);
      continue;
    }
    if (input.pinnedThreadIdSet.has(thread.id)) {
      pinned.push(thread);
      continue;
    }
    if (isDraft(thread)) {
      drafts.push(thread);
      continue;
    }
    if (isThreadSettledForActivity(thread, input.settledOverrideByThreadId)) {
      settled.push(thread);
    } else {
      active.push(thread);
    }
  }

  const compareRecency = (left: SidebarThreadSummary, right: SidebarThreadSummary) =>
    resolveActivityRecencyMs(right) - resolveActivityRecencyMs(left) ||
    compareThreadIds(left, right);
  pinned.sort(
    (left, right) => Number(isDraft(right)) - Number(isDraft(left)) || compareRecency(left, right),
  );
  drafts.sort(compareRecency);
  active.sort(compareRecency);
  settled.sort((left, right) => {
    // Optimistically settled threads have no settledAt yet; their latest
    // activity stands in so they surface at the top of the section.
    const leftSettledMs = parseTimestampMs(left.settledAt) || resolveActivityRecencyMs(left);
    const rightSettledMs = parseTimestampMs(right.settledAt) || resolveActivityRecencyMs(right);
    return rightSettledMs - leftSettledMs || compareThreadIds(left, right);
  });

  snoozed.sort(
    (left, right) =>
      parseTimestampMs(left.snoozedUntil) - parseTimestampMs(right.snoozedUntil) ||
      compareThreadIds(left, right),
  );
  return { pinned, drafts, active, settled, snoozed };
}

export type ActivityDateBucket = "today" | "yesterday" | "earlier";

export function resolveActivityDateBucket(
  thread: ActivityRecencyInput,
  nowMs: number,
): ActivityDateBucket {
  const startOfToday = new Date(nowMs);
  startOfToday.setHours(0, 0, 0, 0);
  const startOfYesterday = new Date(startOfToday);
  startOfYesterday.setDate(startOfYesterday.getDate() - 1);
  const recencyMs = resolveActivityRecencyMs(thread);
  if (recencyMs >= startOfToday.getTime()) return "today";
  if (recencyMs >= startOfYesterday.getTime()) return "yesterday";
  return "earlier";
}

/**
 * Why a thread is in Priority, most urgent first: it waits on an answer from the
 * user, it has work the user has not seen (a failed turn shows as a completion), or
 * it is still working.
 */
export type ActivityPriorityTier = "waiting" | "unread" | "working";

// Read off the row's own status pill, so a row's tier and its glyph never disagree
// and a dismissed pill leaves Priority the same way it leaves the row.
const ACTIVITY_PRIORITY_TIER_BY_STATUS: Record<ThreadStatusPill["label"], ActivityPriorityTier> = {
  "Pending Approval": "waiting",
  "Awaiting Input": "waiting",
  "Plan Ready": "waiting",
  Completed: "unread",
  Reminder: "unread",
  Working: "working",
  Connecting: "working",
  "Preparing worktree": "working",
  "In Background": "working",
};

const ACTIVITY_PRIORITY_TIER_RANK: Record<ActivityPriorityTier, number> = {
  waiting: 0,
  unread: 1,
  working: 2,
};

export function resolveActivityPriorityTier(
  status: Pick<ThreadStatusPill, "label"> | null,
): ActivityPriorityTier | null {
  return status === null ? null : ACTIVITY_PRIORITY_TIER_BY_STATUS[status.label];
}

type ActivityPriorityTierResolver = (thread: SidebarThreadSummary) => ActivityPriorityTier | null;

/** The more urgent of two tiers (waiting, then unread, then working); null means no tier. */
export function mostUrgentActivityPriorityTier(
  left: ActivityPriorityTier | null,
  right: ActivityPriorityTier | null,
): ActivityPriorityTier | null {
  if (left === null) return right;
  if (right === null) return left;
  return ACTIVITY_PRIORITY_TIER_RANK[right] < ACTIVITY_PRIORITY_TIER_RANK[left] ? right : left;
}

/** Most urgent tier among a parent's agent-created children. */
export function resolveChildThreadsTier(
  children: readonly SidebarThreadSummary[],
  resolveTier: ActivityPriorityTierResolver,
): ActivityPriorityTier | null {
  let tier: ActivityPriorityTier | null = null;
  for (const child of children) {
    tier = mostUrgentActivityPriorityTier(tier, resolveTier(child));
    if (tier === "waiting") break;
  }
  return tier;
}

/** A folded parent's chip tint: a child waits on the user, a child has news, or all quiet. */
export type ChildThreadsTone = "waiting" | "active" | "quiet";

export function resolveChildThreadsTone(tier: ActivityPriorityTier | null): ChildThreadsTone {
  if (tier === "waiting") return "waiting";
  return tier === null ? "quiet" : "active";
}

/**
 * The pull requests an Activity row stands for. First the one the row resolves today (the
 * thread's current PR: an open link before a settled one, the latest linked among equals, with
 * its live state), which also decides the glyph and color; then the thread's other visible
 * links, open first and most recently linked first. A row whose PR was ruled out (a moved
 * checkout) shows none, so no stale link comes back through this list.
 */
export function resolveActivityRowPullRequests(
  rowPullRequest: OrchestrationThreadPullRequest | null,
  links: ReadonlyArray<OrchestrationThreadPullRequestLink> | null | undefined,
): OrchestrationThreadPullRequest[] {
  if (rowPullRequest === null) return [];
  const rowKey = pullRequestLinkKey(rowPullRequest.url);
  const others = visiblePullRequestLinks(links)
    .filter((link) => pullRequestLinkKey(link.pullRequest.url) !== rowKey)
    .toSorted(compareLinkedPullRequests)
    .map((link) => link.pullRequest);
  return [rowPullRequest, ...others];
}

function compareActivityPriority(
  left: SidebarThreadSummary,
  right: SidebarThreadSummary,
  tierById: ReadonlyMap<ThreadId, ActivityPriorityTier>,
): number {
  return (
    ACTIVITY_PRIORITY_TIER_RANK[tierById.get(left.id)!] -
      ACTIVITY_PRIORITY_TIER_RANK[tierById.get(right.id)!] ||
    resolveActivityRecencyMs(right) - resolveActivityRecencyMs(left) ||
    compareThreadIds(left, right)
  );
}

/** Threads the user owes a look, other than the open one, most urgent first. */
function collectThreadsNeedingAttention(
  threads: readonly SidebarThreadSummary[],
  activeThreadId: ThreadId | null,
  resolveTier: ActivityPriorityTierResolver,
): { threads: SidebarThreadSummary[]; tierById: Map<ThreadId, ActivityPriorityTier> } {
  const tierById = new Map<ThreadId, ActivityPriorityTier>();
  const needing: SidebarThreadSummary[] = [];
  for (const thread of threads) {
    if (thread.id === activeThreadId || thread.snoozedUntil != null) continue;
    if (!isActivityThread(thread)) continue;
    const tier = resolveTier(thread);
    if (tier !== "waiting" && tier !== "unread") continue;
    tierById.set(thread.id, tier);
    needing.push(thread);
  }
  return { threads: needing, tierById };
}

/** Cycle through current urgency order, wrapping only after the last actionable chat. */
export function findNextThreadNeedingAttention(
  threads: readonly SidebarThreadSummary[],
  activeThreadId: ThreadId | null,
  resolveTier: ActivityPriorityTierResolver,
): ThreadId | null {
  const needing = collectThreadsNeedingAttention(threads, null, resolveTier);
  const ordered = needing.threads.toSorted((left, right) =>
    compareActivityPriority(left, right, needing.tierById),
  );
  if (ordered.length === 0) return null;
  const currentIndex = ordered.findIndex((thread) => thread.id === activeThreadId);
  const next = ordered[(currentIndex + 1) % ordered.length];
  return next && next.id !== activeThreadId ? next.id : null;
}

/**
 * Rows a collapsible, paged Activity section mounts. The open thread is always
 * kept on screen, the way the classic project list reveals it past its page cap:
 * past the page it joins `visible`, and under a collapsed header it is returned
 * as `revealed` so the section can show it without expanding. Section state is
 * untouched, so the row drops back into place once another thread is opened.
 */
export function resolveActivitySectionRows<T extends Pick<SidebarThreadSummary, "id">>(
  rows: readonly T[],
  options: { open: boolean; previewLimit: number; activeThreadId: ThreadId | null },
): { visible: T[]; revealed: T[] } {
  const activeIndex =
    options.activeThreadId === null
      ? -1
      : rows.findIndex((thread) => thread.id === options.activeThreadId);
  if (!options.open) {
    const activeRow = rows[activeIndex];
    return { visible: [], revealed: activeRow ? [activeRow] : [] };
  }
  const visible = rows.slice(0, options.previewLimit);
  const activeRow = rows[activeIndex];
  if (activeRow && activeIndex >= options.previewLimit) visible.push(activeRow);
  return { visible, revealed: [] };
}

/** Threads "Mark all as read" should visit: eligible feed rows with an unseen completion. */
export function collectUnreadActivityThreads(
  threads: readonly SidebarThreadSummary[],
): SidebarThreadSummary[] {
  return threads.filter(
    (thread) =>
      thread.snoozedUntil == null &&
      isActivityThread(thread) &&
      (hasUnseenCompletion(thread) || hasUnseenSnoozeReturn(thread)),
  );
}

/**
 * The visit that reads an activity thread: its latest completion, or the snooze reminder
 * when the chat came back from snooze after it. Like opening the chat, this uses the
 * server's reminder time rather than this device's clock.
 */
export function resolveActivityThreadReadAt(thread: SidebarThreadSummary): string | undefined {
  const completedAt = thread.latestTurn?.completedAt ?? undefined;
  const reminderAt = thread.snoozeReminderAt ?? undefined;
  if (reminderAt === undefined || !hasUnseenSnoozeReturn(thread)) return completedAt;
  return completedAt !== undefined && Date.parse(completedAt) > Date.parse(reminderAt)
    ? completedAt
    : reminderAt;
}
