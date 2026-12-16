import { describe, expect, it } from "vitest";

import {
  ProjectId,
  ThreadId,
  type OrchestrationThreadPullRequest,
  type OrchestrationThreadPullRequestLink,
} from "@spacevibe/contracts";

import type { SidebarThreadSummary, ThreadSession } from "../types";

import { resolveThreadStatusPill } from "./Sidebar.logic";
import {
  buildActivityViewModel,
  collectUnreadActivityThreads,
  mostUrgentActivityPriorityTier,
  resolveChildThreadsTier,
  type ActivityPriorityTier,
  findNextThreadNeedingAttention,
  resolveActivityDateBucket,
  resolveActivityPriorityTier,
  resolveActivityRowPullRequests,
  resolveActivitySectionRows,
  resolveActivityThreadReadAt,
} from "./SidebarActivityView.logic";

const PROJECT_ID = ProjectId.makeUnsafe("project-1");

function pullRequest(
  number: number,
  state: OrchestrationThreadPullRequest["state"],
): OrchestrationThreadPullRequest {
  return {
    number,
    title: `PR ${number}`,
    url: `https://github.com/acme/spacevibe/pull/${number}`,
    baseBranch: "main",
    headBranch: `branch-${number}`,
    state,
  };
}

function link(
  pr: OrchestrationThreadPullRequest,
  linkedAt: string,
  dismissedAt?: string,
): OrchestrationThreadPullRequestLink {
  return { pullRequest: pr, source: "user", linkedAt, ...(dismissedAt ? { dismissedAt } : {}) };
}

function pullRequestNumbers(prs: readonly OrchestrationThreadPullRequest[]): number[] {
  return prs.map((pr) => pr.number);
}

function makeSession(status: ThreadSession["status"]): ThreadSession {
  return {
    provider: "codex",
    status,
    createdAt: "2026-08-01T10:00:00.000Z",
    updatedAt: "2026-08-01T10:00:00.000Z",
    orchestrationStatus: status === "running" ? "running" : "idle",
  } as ThreadSession;
}

function makeThread(input: {
  id: string;
  createdAt?: string;
  updatedAt?: string;
  latestTurn?: SidebarThreadSummary["latestTurn"];
  latestHumanMessageAt?: string | null;
  lastVisitedAt?: string;
  session?: ThreadSession | null;
  hasPendingApprovals?: boolean;
  hasPendingUserInput?: boolean;
  hasLiveTailWork?: boolean;
  archivedAt?: string | null;
  settledAt?: string | null;
  parentThreadId?: string | null;
  isPinned?: boolean;
  projectId?: ProjectId;
}): SidebarThreadSummary {
  return {
    id: ThreadId.makeUnsafe(input.id),
    projectId: input.projectId ?? PROJECT_ID,
    title: `Thread ${input.id}`,
    modelSelection: { provider: "codex", model: "gpt-5" },
    interactionMode: "default",
    branch: null,
    worktreePath: null,
    session: input.session ?? null,
    createdAt: input.createdAt ?? "2026-08-01T09:00:00.000Z",
    updatedAt: input.updatedAt ?? "2026-08-01T10:00:00.000Z",
    archivedAt: input.archivedAt ?? null,
    settledAt: input.settledAt ?? null,
    isPinned: input.isPinned ?? false,
    latestTurn: input.latestTurn ?? null,
    lastVisitedAt: input.lastVisitedAt,
    parentThreadId: input.parentThreadId ? ThreadId.makeUnsafe(input.parentThreadId) : null,
    latestUserMessageAt: null,
    latestHumanMessageAt: input.latestHumanMessageAt ?? null,
    hasPendingApprovals: input.hasPendingApprovals ?? false,
    hasPendingUserInput: input.hasPendingUserInput ?? false,
    hasActionableProposedPlan: false,
    hasLiveTailWork: input.hasLiveTailWork ?? false,
    pendingBackgroundWorkCount: 0,
  } satisfies SidebarThreadSummary;
}

function completedTurn(completedAt: string): SidebarThreadSummary["latestTurn"] {
  return {
    turnId: `turn-${completedAt}`,
    state: "completed",
    requestedAt: completedAt,
    startedAt: completedAt,
    completedAt,
  } as SidebarThreadSummary["latestTurn"];
}

/** The tier the sidebar derives from a row's real status pill. */
function tierOf(thread: SidebarThreadSummary, dismissedStatusKey?: string) {
  return resolveActivityPriorityTier(
    resolveThreadStatusPill({
      thread: { ...thread, dismissedStatusKey },
      hasPendingApprovals: thread.hasPendingApprovals,
      hasPendingUserInput: thread.hasPendingUserInput,
    }),
  );
}

const ids = (threads: readonly SidebarThreadSummary[]) => threads.map((thread) => thread.id);
const tid = (id: string) => ThreadId.makeUnsafe(id);
const tiers =
  (map: Record<string, ActivityPriorityTier | null>) => (thread: SidebarThreadSummary) =>
    map[thread.id] ?? null;
const runningTurn = (startedAt: string): SidebarThreadSummary["latestTurn"] =>
  ({
    turnId: `turn-${startedAt}`,
    state: "running",
    requestedAt: startedAt,
    startedAt,
    completedAt: null,
  }) as SidebarThreadSummary["latestTurn"];
const localIso = (year: number, month: number, day: number, hour: number) =>
  new Date(year, month, day, hour).toISOString();

describe("buildActivityViewModel", () => {
  it("keeps snoozed empty top-level threads accessible and restores them after expiry", () => {
    const snoozed = { ...makeThread({ id: "empty" }), snoozedUntil: "2026-08-02T09:00:00.000Z" };
    const archived = {
      ...snoozed,
      id: ThreadId.makeUnsafe("archived"),
      archivedAt: "2026-08-01T12:00:00.000Z",
    };
    const child = { ...snoozed, id: ThreadId.makeUnsafe("child"), parentThreadId: snoozed.id };
    const beforeExpiry = buildActivityViewModel({
      threads: [snoozed, archived, child],
      pinnedThreadIdSet: new Set(),
    });
    expect(beforeExpiry.snoozed.map((row) => row.id)).toEqual(["empty"]);
    const returned = {
      ...snoozed,
      snoozedUntil: null,
      snoozeReminderAt: "2026-08-02T09:00:00.000Z",
    };
    const afterExpiry = buildActivityViewModel({
      threads: [returned],
      pinnedThreadIdSet: new Set(),
    });
    expect(afterExpiry.active.map((row) => row.id)).toEqual(["empty"]);
  });

  it("keeps snoozed threads separate before pinned and done, including overdue deadlines", () => {
    const snoozed = {
      ...makeThread({ id: "snoozed", latestTurn: completedTurn("2026-08-01T10:00:00.000Z") }),
      snoozedUntil: "2026-08-01T08:00:00.000Z",
      settledAt: "2026-08-01T11:00:00.000Z",
    };
    const later = {
      ...snoozed,
      id: ThreadId.makeUnsafe("later"),
      snoozedUntil: "2026-08-02T09:00:00.000Z",
    };
    const model = buildActivityViewModel({
      threads: [later, snoozed],
      pinnedThreadIdSet: new Set([snoozed.id]),
    });
    expect(model.snoozed.map((thread) => thread.id)).toEqual(["snoozed", "later"]);
    expect(model.pinned).toEqual([]);
    expect(model.active).toEqual([]);
    expect(model.settled).toEqual([]);
  });

  it("ranks an older thread back into Priority using its reminder time", () => {
    const reminded = {
      ...makeThread({
        id: "reminded",
        latestHumanMessageAt: "2026-07-01T10:00:00.000Z",
        latestTurn: completedTurn("2026-07-01T10:05:00.000Z"),
      }),
      snoozeReminderAt: "2026-08-02T11:30:00.000Z",
    };
    const newer = makeThread({
      id: "newer",
      latestHumanMessageAt: "2026-08-02T10:00:00.000Z",
      latestTurn: completedTurn("2026-08-02T10:05:00.000Z"),
    });
    const model = buildActivityViewModel({
      threads: [newer, reminded],
      pinnedThreadIdSet: new Set(),
    });
    expect(model.active.map((thread) => thread.id)).toEqual(["reminded", "newer"]);
  });

  it("keeps human-send order through startup, completion, attention, reads, and MCP sends", () => {
    const older = makeThread({
      id: "older",
      latestHumanMessageAt: "2026-08-01T10:00:00.000Z",
      latestTurn: completedTurn("2026-08-01T10:01:00.000Z"),
    });
    const newer = makeThread({
      id: "newer",
      latestHumanMessageAt: "2026-08-01T10:05:00.000Z",
      hasLiveTailWork: true,
    });
    for (const update of [
      { latestTurn: completedTurn("2026-08-01T10:10:00.000Z") },
      {
        hasPendingUserInput: true,
        session: makeSession("running"),
        updatedAt: "2026-08-01T10:11:00.000Z",
      },
      { lastVisitedAt: "2026-08-01T10:12:00.000Z" },
      { latestUserMessageAt: "2026-08-01T10:13:00.000Z" },
    ]) {
      const model = buildActivityViewModel({
        threads: [{ ...older, ...update }, newer],
        pinnedThreadIdSet: new Set(),
      });
      expect(model.active.map((thread) => thread.id)).toEqual(["newer", "older"]);
    }
  });

  it("breaks equal timestamps deterministically and uses creation only without a human send", () => {
    const a = makeThread({
      id: "a",
      hasLiveTailWork: true,
      latestHumanMessageAt: "2026-08-01T08:00:00.000Z",
    });
    const b = { ...a, id: ThreadId.makeUnsafe("b") };
    const unsent = makeThread({
      id: "unsent",
      hasLiveTailWork: true,
      createdAt: "2026-08-01T07:00:00.000Z",
    });
    for (const threads of [
      [b, unsent, a],
      [a, b, unsent],
    ]) {
      expect(
        buildActivityViewModel({ threads, pinnedThreadIdSet: new Set() }).active.map(
          (thread) => thread.id,
        ),
      ).toEqual(["a", "b", "unsent"]);
    }
  });

  it("keeps two simultaneously running threads in a fixed order while they work", () => {
    const makeRunning = (id: string, startedAt: string, updatedAt: string) =>
      makeThread({
        id,
        createdAt: "2026-08-01T04:00:00.000Z",
        updatedAt,
        latestHumanMessageAt: startedAt,
        hasLiveTailWork: true,
        latestTurn: runningTurn(startedAt),
      });
    const order = (updatedA: string, updatedB: string) =>
      buildActivityViewModel({
        threads: [
          makeRunning("run-a", "2026-08-01T09:00:00.000Z", updatedA),
          makeRunning("run-b", "2026-08-01T08:00:00.000Z", updatedB),
        ],
        pinnedThreadIdSet: new Set(),
      }).active.map((thread) => thread.id);

    // Whichever thread streamed most recently, the turn each one started still
    // decides the order — the rows must not swap mid-run.
    expect(order("2026-08-01T09:30:00.000Z", "2026-08-01T09:31:00.000Z")).toEqual([
      "run-a",
      "run-b",
    ]);
    expect(order("2026-08-01T09:32:00.000Z", "2026-08-01T09:31:00.000Z")).toEqual([
      "run-a",
      "run-b",
    ]);
  });

  it("keeps every pinned thread exclusively in the Pinned section", () => {
    const pinnedUnread = makeThread({
      id: "pinned-unread",
      latestHumanMessageAt: "2026-08-01T09:30:00.000Z",
      latestTurn: completedTurn("2026-08-01T09:30:00.000Z"),
      lastVisitedAt: "2026-08-01T09:00:00.000Z",
    });
    const pinnedSeen = makeThread({
      id: "pinned-seen",
      latestHumanMessageAt: "2026-08-01T09:20:00.000Z",
      latestTurn: completedTurn("2026-08-01T09:20:00.000Z"),
      lastVisitedAt: "2026-08-01T09:45:00.000Z",
    });
    const pinnedSettledSeen = makeThread({
      id: "pinned-settled-seen",
      latestHumanMessageAt: "2026-08-01T09:10:00.000Z",
      latestTurn: completedTurn("2026-08-01T09:10:00.000Z"),
      lastVisitedAt: "2026-08-01T09:45:00.000Z",
      settledAt: "2026-08-01T09:45:00.000Z",
    });

    const model = buildActivityViewModel({
      threads: [pinnedUnread, pinnedSeen, pinnedSettledSeen],
      pinnedThreadIdSet: new Set([pinnedUnread.id, pinnedSeen.id, pinnedSettledSeen.id]),
    });

    expect(model.pinned.map((thread) => thread.id)).toEqual([
      "pinned-unread",
      "pinned-seen",
      "pinned-settled-seen",
    ]);
    expect(model.settled).toEqual([]);
    expect(model.active).toEqual([]);
  });

  it("applies optimistic settle overrides in both directions", () => {
    const optimisticallySettled = makeThread({
      id: "opt-settled",
      latestTurn: completedTurn("2026-08-01T09:30:00.000Z"),
      lastVisitedAt: "2026-08-01T09:45:00.000Z",
    });
    const optimisticallyRestored = makeThread({
      id: "opt-restored",
      latestTurn: completedTurn("2026-08-01T09:30:00.000Z"),
      lastVisitedAt: "2026-08-01T09:45:00.000Z",
      settledAt: "2026-08-01T09:50:00.000Z",
    });

    const model = buildActivityViewModel({
      threads: [optimisticallySettled, optimisticallyRestored],
      pinnedThreadIdSet: new Set(),
      settledOverrideByThreadId: new Map([
        [optimisticallySettled.id, true],
        [optimisticallyRestored.id, false],
      ]),
    });

    expect(model.settled.map((thread) => thread.id)).toEqual(["opt-settled"]);
    expect(model.active.map((thread) => thread.id)).toEqual(["opt-restored"]);
  });

  it("keeps settled threads in place until a new human send", () => {
    const settledAt = "2026-08-01T08:00:00.000Z";
    const running = makeThread({ id: "running", settledAt, hasLiveTailWork: true });
    const attention = makeThread({
      id: "attention",
      settledAt,
      hasPendingApprovals: true,
      session: makeSession("running"),
      latestTurn: completedTurn("2026-08-01T09:30:00.000Z"),
    });
    const unseen = makeThread({
      id: "unseen",
      settledAt,
      latestTurn: completedTurn("2026-08-01T09:30:00.000Z"),
      lastVisitedAt: "2026-08-01T09:00:00.000Z",
    });
    const reviewed = makeThread({
      id: "reviewed",
      settledAt,
      latestTurn: completedTurn("2026-08-01T09:30:00.000Z"),
      lastVisitedAt: "2026-08-01T09:45:00.000Z",
    });

    const model = buildActivityViewModel({
      threads: [reviewed, running, attention, unseen],
      pinnedThreadIdSet: new Set(),
    });

    expect(model.active).toEqual([]);
    expect(model.settled.map((thread) => thread.id)).toEqual([
      "attention",
      "reviewed",
      "running",
      "unseen",
    ]);
    const resumed = buildActivityViewModel({
      threads: [{ ...reviewed, latestHumanMessageAt: "2026-08-01T10:00:00.000Z" }],
      pinnedThreadIdSet: new Set(),
    });
    expect(resumed.active.map((thread) => thread.id)).toEqual(["reviewed"]);
    expect(resumed.settled).toEqual([]);
  });

  it("lifts unsent drafts to the top and keeps pinned drafts first within Pinned", () => {
    const turn = completedTurn("2026-08-01T09:30:00.000Z");
    const newest = makeThread({
      id: "newest",
      latestTurn: turn,
      latestHumanMessageAt: "2026-08-01T12:00:00.000Z",
    });
    const oldDraft = makeThread({
      id: "old-draft",
      latestTurn: turn,
      latestHumanMessageAt: "2026-08-01T08:00:00.000Z",
    });
    const settledDraft = makeThread({
      id: "settled-draft",
      latestTurn: turn,
      latestHumanMessageAt: "2026-08-01T09:00:00.000Z",
      settledAt: "2026-08-01T09:45:00.000Z",
    });
    const pinnedPlain = makeThread({
      id: "pinned-plain",
      latestTurn: turn,
      latestHumanMessageAt: "2026-08-01T11:00:00.000Z",
    });
    const pinnedDraft = makeThread({
      id: "pinned-draft",
      latestTurn: turn,
      latestHumanMessageAt: "2026-08-01T07:00:00.000Z",
    });

    const model = buildActivityViewModel({
      threads: [newest, oldDraft, settledDraft, pinnedPlain, pinnedDraft],
      pinnedThreadIdSet: new Set([pinnedPlain.id, pinnedDraft.id]),
      draftThreadIdSet: new Set([oldDraft.id, settledDraft.id, pinnedDraft.id]),
    });

    expect(model.drafts.map((thread) => thread.id)).toEqual(["settled-draft", "old-draft"]);
    expect(model.active.map((thread) => thread.id)).toEqual(["newest"]);
    expect(model.settled).toEqual([]);
    expect(model.pinned.map((thread) => thread.id)).toEqual(["pinned-draft", "pinned-plain"]);
  });

  it("keeps the open thread and working threads out of Drafts while their composer has text", () => {
    const turn = completedTurn("2026-08-01T09:30:00.000Z");
    const idleDraft = makeThread({
      id: "idle-draft",
      latestTurn: turn,
      latestHumanMessageAt: "2026-08-01T08:00:00.000Z",
    });
    const runningDraft = makeThread({
      id: "running-draft",
      session: makeSession("running"),
      latestTurn: null,
      latestHumanMessageAt: "2026-08-01T11:00:00.000Z",
    });
    const connectingDraft = makeThread({
      id: "connecting-draft",
      session: makeSession("connecting"),
      latestTurn: turn,
      latestHumanMessageAt: "2026-08-01T10:30:00.000Z",
    });
    // Just sent: the session runs but latestTurn is still the previous, settled turn.
    const startingDraft = makeThread({
      id: "starting-draft",
      session: makeSession("running"),
      latestTurn: turn,
      latestHumanMessageAt: "2026-08-01T10:15:00.000Z",
    });
    const openDraft = makeThread({
      id: "open-draft",
      latestTurn: turn,
      latestHumanMessageAt: "2026-08-01T10:00:00.000Z",
    });
    const pinnedPlain = makeThread({
      id: "pinned-plain",
      latestTurn: turn,
      latestHumanMessageAt: "2026-08-01T12:00:00.000Z",
    });
    const pinnedRunningDraft = makeThread({
      id: "pinned-running-draft",
      session: makeSession("running"),
      latestTurn: null,
      latestHumanMessageAt: "2026-08-01T07:00:00.000Z",
    });
    const pinnedIdleDraft = makeThread({
      id: "pinned-idle-draft",
      latestTurn: turn,
      latestHumanMessageAt: "2026-08-01T06:00:00.000Z",
    });

    const model = buildActivityViewModel({
      threads: [
        idleDraft,
        runningDraft,
        connectingDraft,
        startingDraft,
        openDraft,
        pinnedPlain,
        pinnedRunningDraft,
        pinnedIdleDraft,
      ],
      pinnedThreadIdSet: new Set([pinnedPlain.id, pinnedRunningDraft.id, pinnedIdleDraft.id]),
      draftThreadIdSet: new Set([
        idleDraft.id,
        runningDraft.id,
        connectingDraft.id,
        startingDraft.id,
        openDraft.id,
        pinnedRunningDraft.id,
        pinnedIdleDraft.id,
      ]),
      activeThreadId: openDraft.id,
    });

    expect(model.drafts.map((thread) => thread.id)).toEqual(["idle-draft"]);
    expect(model.active.map((thread) => thread.id)).toEqual([
      "running-draft",
      "connecting-draft",
      "starting-draft",
      "open-draft",
    ]);
    // Only the idle draft leads Pinned; the running one keeps its recency slot.
    expect(model.pinned.map((thread) => thread.id)).toEqual([
      "pinned-idle-draft",
      "pinned-plain",
      "pinned-running-draft",
    ]);
  });
});

describe("date buckets", () => {
  // Fixed "now": 2026-08-01T15:00 local time.
  const now = new Date(2026, 7, 1, 15, 0, 0);
  const nowMs = now.getTime();

  const threadAt = (iso: string) =>
    makeThread({ id: `thread-${iso}`, createdAt: iso, latestTurn: completedTurn(iso) });

  it("classifies today, yesterday, and earlier by local calendar day", () => {
    expect(resolveActivityDateBucket(threadAt(localIso(2026, 7, 1, 9)), nowMs)).toBe("today");
    expect(resolveActivityDateBucket(threadAt(localIso(2026, 6, 31, 23)), nowMs)).toBe("yesterday");
    expect(resolveActivityDateBucket(threadAt(localIso(2026, 6, 30, 23)), nowMs)).toBe("earlier");
  });
});

describe("resolveActivitySectionRows", () => {
  const rows = ["a", "b", "c", "d"].map((id) => makeThread({ id }));

  it("pages an open section normally when the open thread is on the page", () => {
    const result = resolveActivitySectionRows(rows, {
      open: true,
      previewLimit: 2,
      activeThreadId: ThreadId.makeUnsafe("b"),
    });
    expect(ids(result.visible)).toEqual(["a", "b"]);
    expect(result.revealed).toEqual([]);
  });

  it("appends the open thread when it sits past the page cap", () => {
    const result = resolveActivitySectionRows(rows, {
      open: true,
      previewLimit: 2,
      activeThreadId: ThreadId.makeUnsafe("d"),
    });
    expect(ids(result.visible)).toEqual(["a", "b", "d"]);
    expect(result.revealed).toEqual([]);
  });

  it("reveals only the open thread under a collapsed header", () => {
    const result = resolveActivitySectionRows(rows, {
      open: false,
      previewLimit: 2,
      activeThreadId: ThreadId.makeUnsafe("c"),
    });
    expect(result.visible).toEqual([]);
    expect(ids(result.revealed)).toEqual(["c"]);
  });

  it("reveals nothing when the open thread is not in the section", () => {
    for (const activeThreadId of [ThreadId.makeUnsafe("elsewhere"), null]) {
      expect(
        resolveActivitySectionRows(rows, { open: false, previewLimit: 2, activeThreadId }),
      ).toEqual({ visible: [], revealed: [] });
    }
  });
});

describe("collectUnreadActivityThreads", () => {
  it("holds unread snoozed threads out of the activity bell and read sweep", () => {
    const thread = {
      ...makeThread({
        id: "snoozed",
        latestTurn: completedTurn("2026-08-01T10:00:00.000Z"),
        lastVisitedAt: "2026-08-01T09:00:00.000Z",
      }),
      snoozedUntil: "2026-08-01T08:00:00.000Z",
    };
    expect(collectUnreadActivityThreads([thread])).toEqual([]);
  });

  it("collects only eligible threads with unseen completions", () => {
    const unread = makeThread({
      id: "unread",
      latestTurn: completedTurn("2026-08-01T09:30:00.000Z"),
      lastVisitedAt: "2026-08-01T09:00:00.000Z",
    });
    const read = makeThread({
      id: "read",
      latestTurn: completedTurn("2026-08-01T09:30:00.000Z"),
      lastVisitedAt: "2026-08-01T09:45:00.000Z",
    });
    const archivedUnread = makeThread({
      id: "archived",
      latestTurn: completedTurn("2026-08-01T09:30:00.000Z"),
      lastVisitedAt: "2026-08-01T09:00:00.000Z",
      archivedAt: "2026-08-01T10:00:00.000Z",
    });

    expect(collectUnreadActivityThreads([unread, read, archivedUnread]).map((t) => t.id)).toEqual([
      "unread",
    ]);
  });

  it("reads a chat back from snooze at the reminder, or at a later completion", () => {
    const returned = {
      ...makeThread({
        id: "returned",
        latestTurn: completedTurn("2026-08-01T09:30:00.000Z"),
        lastVisitedAt: "2026-08-01T09:45:00.000Z",
      }),
      snoozedUntil: null,
      snoozeReminderAt: "2026-08-01T11:00:00.000Z",
    };
    // A turn left running when the chat was snoozed can finish after the reminder.
    const finishedLater = { ...returned, latestTurn: completedTurn("2026-08-01T11:30:00.000Z") };

    expect(resolveActivityThreadReadAt(returned)).toBe("2026-08-01T11:00:00.000Z");
    expect(resolveActivityThreadReadAt(finishedLater)).toBe("2026-08-01T11:30:00.000Z");
  });
});

describe("findNextThreadNeedingAttention", () => {
  const tier = (row: SidebarThreadSummary) => tierOf(row);
  const unreadAt = (id: string, latestHumanMessageAt: string) =>
    makeThread({
      id,
      latestHumanMessageAt,
      latestTurn: completedTurn("2026-08-01T11:00:00.000Z"),
      lastVisitedAt: "2026-08-01T10:00:00.000Z",
    });

  it("cycles through all actionable chats before wrapping and skips the sole open chat", () => {
    const newerUnread = unreadAt("newer-unread", "2026-08-01T10:30:00.000Z");
    const olderWaiting = makeThread({
      id: "older-waiting",
      hasPendingUserInput: true,
      latestHumanMessageAt: "2026-08-01T08:00:00.000Z",
      latestTurn: completedTurn("2026-08-01T08:00:00.000Z"),
    });
    const newerWaiting = makeThread({
      id: "newer-waiting",
      hasPendingApprovals: true,
      latestHumanMessageAt: "2026-08-01T09:00:00.000Z",
      latestTurn: completedTurn("2026-08-01T09:00:00.000Z"),
    });
    const running = makeThread({
      id: "running",
      hasLiveTailWork: true,
      latestHumanMessageAt: "2026-08-01T11:00:00.000Z",
    });
    const threads = [newerUnread, olderWaiting, newerWaiting, running];
    expect(findNextThreadNeedingAttention(threads, null, tier)).toBe("newer-waiting");
    expect(findNextThreadNeedingAttention(threads, newerWaiting.id, tier)).toBe("older-waiting");
    expect(findNextThreadNeedingAttention(threads, olderWaiting.id, tier)).toBe("newer-unread");
    expect(findNextThreadNeedingAttention(threads, newerUnread.id, tier)).toBe("newer-waiting");
    expect(findNextThreadNeedingAttention([newerWaiting], newerWaiting.id, tier)).toBeNull();
    expect(findNextThreadNeedingAttention([newerUnread, running], null, tier)).toBe("newer-unread");
  });

  it("skips snoozed, archived, and running-only threads", () => {
    const snoozed = {
      ...unreadAt("snoozed", "2026-08-01T10:00:00.000Z"),
      snoozedUntil: "2026-08-02T09:00:00.000Z",
    };
    const archived = makeThread({
      id: "archived",
      hasPendingApprovals: true,
      latestTurn: completedTurn("2026-08-01T09:00:00.000Z"),
      archivedAt: "2026-08-01T10:00:00.000Z",
    });
    const running = makeThread({ id: "running", hasLiveTailWork: true });
    expect(findNextThreadNeedingAttention([snoozed, archived, running], null, tier)).toBeNull();
  });
});

describe("agent-created child families", () => {
  const child = (id: string, sourceId: string) => ({
    ...makeThread({ id, latestTurn: completedTurn("2026-08-01T10:00:00.000Z") }),
    creationSource: "spacevibe_mcp" as const,
    sourceThreadId: tid(sourceId),
  });

  it("ranks tiers waiting, then unread, then working", () => {
    expect(mostUrgentActivityPriorityTier(null, "working")).toBe("working");
    expect(mostUrgentActivityPriorityTier("working", "unread")).toBe("unread");
    expect(mostUrgentActivityPriorityTier("waiting", "unread")).toBe("waiting");
    expect(mostUrgentActivityPriorityTier(null, null)).toBeNull();
    const children = [child("a", "p"), child("b", "p"), child("c", "p")];
    expect(resolveChildThreadsTier(children, tiers({ a: "working", b: "waiting" }))).toBe(
      "waiting",
    );
    expect(resolveChildThreadsTier(children, tiers({}))).toBeNull();
  });

  it("lists a row's PRs: its own first, then the other visible links, open and newest first", () => {
    const links = [
      link(pullRequest(1, "merged"), "2026-08-01T10:00:00.000Z"),
      link(pullRequest(2, "closed"), "2026-08-01T12:00:00.000Z"),
      link(pullRequest(3, "open"), "2026-08-01T09:00:00.000Z"),
      link(pullRequest(4, "open"), "2026-08-01T11:00:00.000Z", "2026-08-01T11:30:00.000Z"),
      link(pullRequest(5, "open"), "2026-08-01T13:00:00.000Z"),
    ];

    // The row's own PR (here with a live state newer than its stored link) leads and decides
    // the glyph; the unlinked #4 stays out; the rest go open first, then newest first.
    const live = { ...pullRequest(5, "merged"), url: "https://github.com/ACME/spacevibe/pull/5/" };
    const listed = resolveActivityRowPullRequests(live, links);
    expect(pullRequestNumbers(listed)).toEqual([5, 3, 2, 1]);
    expect(listed[0]).toBe(live);
    // A PR found from the branch but not linked still leads.
    expect(
      pullRequestNumbers(resolveActivityRowPullRequests(pullRequest(9, "open"), links)),
    ).toEqual([9, 5, 3, 2, 1]);
    // One PR stays one; a row whose PR was ruled out shows none, links or not.
    expect(
      pullRequestNumbers(resolveActivityRowPullRequests(pullRequest(1, "merged"), [links[0]!])),
    ).toEqual([1]);
    expect(resolveActivityRowPullRequests(pullRequest(1, "merged"), undefined)).toHaveLength(1);
    expect(resolveActivityRowPullRequests(null, links)).toEqual([]);
  });
});

describe("resolveActivityPriorityTier", () => {
  it("maps every status pill to a tier, and a dismissed pill to none", () => {
    expect(resolveActivityPriorityTier({ label: "Pending Approval" })).toBe("waiting");
    expect(resolveActivityPriorityTier({ label: "Awaiting Input" })).toBe("waiting");
    expect(resolveActivityPriorityTier({ label: "Plan Ready" })).toBe("waiting");
    expect(resolveActivityPriorityTier({ label: "Completed" })).toBe("unread");
    expect(resolveActivityPriorityTier({ label: "Reminder" })).toBe("unread");
    expect(resolveActivityPriorityTier({ label: "Working" })).toBe("working");
    expect(resolveActivityPriorityTier({ label: "Connecting" })).toBe("working");
    expect(resolveActivityPriorityTier({ label: "Preparing worktree" })).toBe("working");
    expect(resolveActivityPriorityTier({ label: "In Background" })).toBe("working");
    expect(resolveActivityPriorityTier(null)).toBeNull();

    const approval = makeThread({
      id: "approval",
      latestHumanMessageAt: "2026-08-02T09:00:00.000Z",
      hasPendingApprovals: true,
      latestTurn: completedTurn("2026-08-02T09:00:00.000Z"),
    });
    const status = resolveThreadStatusPill({
      thread: approval,
      hasPendingApprovals: true,
      hasPendingUserInput: false,
    });
    expect(tierOf(approval, status?.dismissalKey)).toBeNull();
    // A failed turn reads as a completion, so it ranks with unread work.
    const failed = makeThread({
      id: "failed",
      latestTurn: { ...completedTurn("2026-08-02T11:00:00.000Z")!, state: "error" },
    });
    expect(tierOf(failed)).toBe("unread");
  });
});
