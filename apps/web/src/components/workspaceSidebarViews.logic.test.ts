import { ProjectId, ThreadId } from "@spacevibe/contracts";
import { describe, expect, it } from "vitest";

import type { SidebarThreadSummary } from "../types";
import { buildActivityViewModel, isThreadSettledForActivity } from "./SidebarActivityView.logic";
import {
  buildWorkspaceDoneThreads,
  buildWorkspaceRecentSections,
} from "./workspaceSidebarViews.logic";

const NOW_MS = Date.parse("2026-08-02T15:00:00.000");

function makeThread(input: {
  id: string;
  latestHumanMessageAt: string;
  settledAt?: string | null;
  snoozedUntil?: string | null;
}): SidebarThreadSummary {
  return {
    id: ThreadId.makeUnsafe(input.id),
    projectId: ProjectId.makeUnsafe("project-1"),
    title: `Thread ${input.id}`,
    modelSelection: { provider: "codex", model: "gpt-5" },
    interactionMode: "default",
    branch: null,
    worktreePath: null,
    session: null,
    createdAt: "2026-07-01T09:00:00.000Z",
    settledAt: input.settledAt ?? null,
    snoozedUntil: input.snoozedUntil ?? null,
    latestTurn: {
      turnId: `turn-${input.id}`,
      state: "completed",
      requestedAt: input.latestHumanMessageAt,
      startedAt: input.latestHumanMessageAt,
      completedAt: input.latestHumanMessageAt,
    } as SidebarThreadSummary["latestTurn"],
    latestUserMessageAt: null,
    latestHumanMessageAt: input.latestHumanMessageAt,
    hasPendingApprovals: false,
    hasPendingUserInput: false,
    hasActionableProposedPlan: false,
    hasLiveTailWork: false,
    pendingBackgroundWorkCount: 0,
  } satisfies SidebarThreadSummary;
}

const ids = (threads: readonly SidebarThreadSummary[]) => threads.map((thread) => thread.id);

describe("buildWorkspaceRecentSections", () => {
  it("lists open threads newest first, today apart from everything earlier", () => {
    const threads = [
      makeThread({ id: "today-old", latestHumanMessageAt: "2026-08-02T08:00:00.000" }),
      makeThread({ id: "yesterday", latestHumanMessageAt: "2026-08-01T20:00:00.000" }),
      makeThread({ id: "today-new", latestHumanMessageAt: "2026-08-02T14:00:00.000" }),
      makeThread({ id: "last-week", latestHumanMessageAt: "2026-07-26T10:00:00.000" }),
      makeThread({
        id: "done",
        latestHumanMessageAt: "2026-08-02T13:00:00.000",
        settledAt: "2026-08-02T13:30:00.000",
      }),
      makeThread({
        id: "snoozed",
        latestHumanMessageAt: "2026-08-02T12:00:00.000",
        snoozedUntil: "2026-08-03T09:00:00.000",
      }),
      makeThread({ id: "pinned", latestHumanMessageAt: "2026-08-02T14:30:00.000" }),
    ];
    const model = buildActivityViewModel({
      threads,
      pinnedThreadIdSet: new Set([ThreadId.makeUnsafe("pinned")]),
    });

    const sections = buildWorkspaceRecentSections(
      model,
      (thread) => isThreadSettledForActivity(thread),
      NOW_MS,
    );

    expect(ids(sections.today)).toEqual(["today-new", "today-old"]);
    expect(ids(sections.earlier)).toEqual(["yesterday", "last-week"]);
  });

  it("puts a parked draft back in its place by time", () => {
    const draft = makeThread({ id: "draft", latestHumanMessageAt: "2026-08-02T10:00:00.000" });
    const newer = makeThread({ id: "newer", latestHumanMessageAt: "2026-08-02T11:00:00.000" });
    const model = buildActivityViewModel({
      threads: [draft, newer],
      pinnedThreadIdSet: new Set(),
      draftThreadIdSet: new Set([draft.id]),
    });
    expect(ids(model.drafts)).toEqual(["draft"]);

    expect(
      ids(
        buildWorkspaceRecentSections(model, (thread) => isThreadSettledForActivity(thread), NOW_MS)
          .today,
      ),
    ).toEqual(["newer", "draft"]);
  });
});

describe("flat views include idle threads", () => {
  it("lists a thread with no turn yet in Recent, and in Done once it is marked done", () => {
    const fresh: SidebarThreadSummary = {
      ...makeThread({ id: "fresh", latestHumanMessageAt: "2026-08-02T14:00:00.000" }),
      latestTurn: null,
      latestHumanMessageAt: null,
      createdAt: "2026-08-02T14:00:00.000",
    };
    const freshDone: SidebarThreadSummary = {
      ...fresh,
      id: ThreadId.makeUnsafe("fresh-done"),
      settledAt: "2026-08-02T14:10:00.000",
    };
    const feed = buildActivityViewModel({ threads: [fresh], pinnedThreadIdSet: new Set() });
    expect(feed.active).toEqual([]);

    const model = buildActivityViewModel({
      threads: [fresh, freshDone],
      pinnedThreadIdSet: new Set(),
      includeIdleThreads: true,
    });

    expect(
      ids(
        buildWorkspaceRecentSections(model, (thread) => isThreadSettledForActivity(thread), NOW_MS)
          .today,
      ),
    ).toEqual(["fresh"]);
    expect(
      ids(buildWorkspaceDoneThreads(model, (thread) => isThreadSettledForActivity(thread))),
    ).toEqual(["fresh-done"]);
  });
});

describe("buildWorkspaceDoneThreads", () => {
  it("sends a done thread with a parked draft to Done, not Recent", () => {
    const draftDone = makeThread({
      id: "draft-done",
      latestHumanMessageAt: "2026-08-02T10:00:00.000",
      settledAt: "2026-08-02T10:30:00.000",
    });
    const model = buildActivityViewModel({
      threads: [draftDone],
      pinnedThreadIdSet: new Set(),
      draftThreadIdSet: new Set([draftDone.id]),
      includeIdleThreads: true,
    });
    expect(ids(model.drafts)).toEqual(["draft-done"]);
    const isSettled = (thread: SidebarThreadSummary) => isThreadSettledForActivity(thread);

    expect(ids(buildWorkspaceRecentSections(model, isSettled, NOW_MS).today)).toEqual([]);
    expect(ids(buildWorkspaceDoneThreads(model, isSettled))).toEqual(["draft-done"]);
  });

  it("lists every done thread, pinned ones included, most recently marked first", () => {
    const threads = [
      makeThread({
        id: "done-early",
        latestHumanMessageAt: "2026-08-01T09:00:00.000",
        settledAt: "2026-08-01T10:00:00.000",
      }),
      makeThread({
        id: "done-pinned",
        latestHumanMessageAt: "2026-08-01T09:00:00.000",
        settledAt: "2026-08-02T09:00:00.000",
      }),
      makeThread({ id: "open-pinned", latestHumanMessageAt: "2026-08-02T09:00:00.000" }),
      makeThread({ id: "open", latestHumanMessageAt: "2026-08-02T09:00:00.000" }),
    ];
    const pinnedThreadIdSet = new Set([
      ThreadId.makeUnsafe("done-pinned"),
      ThreadId.makeUnsafe("open-pinned"),
    ]);
    const model = buildActivityViewModel({ threads, pinnedThreadIdSet });

    const done = buildWorkspaceDoneThreads(model, (thread) => isThreadSettledForActivity(thread));

    expect(ids(done)).toEqual(["done-pinned", "done-early"]);
  });

  it("keeps a thread marked done a moment ago at the top before the server confirms", () => {
    const optimistic = makeThread({
      id: "just-now",
      latestHumanMessageAt: "2026-08-02T14:00:00.000",
    });
    const older = makeThread({
      id: "older",
      latestHumanMessageAt: "2026-08-01T09:00:00.000",
      settledAt: "2026-08-01T10:00:00.000",
    });
    const overrides = new Map([[optimistic.id, true]]);
    const model = buildActivityViewModel({
      threads: [optimistic, older],
      pinnedThreadIdSet: new Set(),
      settledOverrideByThreadId: overrides,
    });

    const done = buildWorkspaceDoneThreads(model, (thread) =>
      isThreadSettledForActivity(thread, overrides),
    );

    expect(ids(done)).toEqual(["just-now", "older"]);
  });
});
