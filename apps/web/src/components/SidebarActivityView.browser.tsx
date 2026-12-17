// FILE: SidebarActivityView.browser.tsx
// Purpose: Browser regressions for the sidebar's flat views (Recent, Done, Snoozed): their
//          two-line rows, sections, actions and empty states.
// Layer: Sidebar Activity UI test

import "../index.css";

import { ProjectId, ThreadId, type OrchestrationThreadPullRequest } from "@spacevibe/contracts";
import {
  type MouseEvent as ReactMouseEvent,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
} from "react";
import { page } from "vitest/browser";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { render } from "vitest-browser-react";

import type { Project, SidebarThreadSummary } from "../types";
import { type ThreadStatusPill } from "./Sidebar.logic";
import { SidebarActivityView } from "./SidebarActivityView";
import { type WorkspaceThreadEntry } from "../lib/hosts/workspaceSidebar";

const PROJECT_A = ProjectId.makeUnsafe("activity-project-a");
const PROJECT_B = ProjectId.makeUnsafe("activity-project-b");

function makeProject(id: ProjectId, name: string): Project {
  return {
    id,
    kind: "project",
    name,
    remoteName: name,
    folderName: name,
    localName: null,
    cwd: `/tmp/${id}`,
    defaultModelSelection: null,
    expanded: true,
    scripts: [],
  };
}

function makeThread(
  index: number,
  overrides: Partial<SidebarThreadSummary> = {},
): SidebarThreadSummary {
  const completedAt = `2026-08-02T10:${String(index % 60).padStart(2, "0")}:00.000Z`;
  return {
    id: ThreadId.makeUnsafe(`activity-thread-${index}`),
    projectId: PROJECT_A,
    title: `Activity thread ${index}`,
    modelSelection: { provider: "codex", model: "gpt-5" },
    interactionMode: "default",
    branch: null,
    worktreePath: null,
    session: null,
    createdAt: "2026-08-02T09:00:00.000Z",
    updatedAt: completedAt,
    latestTurn: {
      turnId: `activity-turn-${index}`,
      state: "completed",
      requestedAt: completedAt,
      startedAt: completedAt,
      completedAt,
      assistantMessageId: null,
    } as SidebarThreadSummary["latestTurn"],
    lastVisitedAt: "2026-08-02T12:00:00.000Z",
    latestUserMessageAt: null,
    latestHumanMessageAt: completedAt,
    hasPendingApprovals: false,
    hasPendingUserInput: false,
    hasActionableProposedPlan: false,
    hasLiveTailWork: false,
    pendingBackgroundWorkCount: 0,
    ...overrides,
  };
}

function renderActivity(input: {
  threads: readonly SidebarThreadSummary[];
  projects?: readonly Project[];
  activeThreadId?: ThreadId | null;
  visualActiveThreadId?: ThreadId | null;
  pinnedThreadIdSet?: ReadonlySet<ThreadId>;
  settledOverrideByThreadId?: ReadonlyMap<ThreadId, boolean>;
  prByThreadId?: ReadonlyMap<ThreadId, OrchestrationThreadPullRequest | null>;
  externalRows?: ReadonlyMap<
    ThreadId,
    {
      hostName: string;
      onOpen: () => void;
      status: ThreadStatusPill | null;
      entry?: WorkspaceThreadEntry;
    }
  >;
  onVisibleThreadIdsChange?: (threadIds: readonly ThreadId[]) => void;
  renderThreadHoverCard?: (thread: SidebarThreadSummary, anchorId: string) => ReactNode;
  onOpenThread?: (threadId: ThreadId) => void;
  onOpenThreadPullRequest?: (
    event: ReactMouseEvent<HTMLElement>,
    thread: SidebarThreadSummary,
    pr: OrchestrationThreadPullRequest,
  ) => void;
  onSetThreadSettled?: (threadId: ThreadId, settled: boolean) => void;
  onToggleThreadPinned?: (threadId: ThreadId) => void;
  onArchiveThread?: (threadId: ThreadId) => void;
  onReturnSnoozedThread?: (threadId: ThreadId) => void;
  onMarkThreadRead?: (threadId: ThreadId, completedAt?: string) => void;
  onRenameThread?: (threadId: ThreadId) => void;
  onThreadRenamePointerUp?: (event: ReactPointerEvent<HTMLElement>, threadId: ThreadId) => void;
  onThreadContextMenu?: (threadId: ThreadId, position: { x: number; y: number }) => void;
  resolveThreadStatus?: (thread: SidebarThreadSummary) => ThreadStatusPill | null;
  threadsHydrated?: boolean;
  workspaceView: "recent" | "done" | "snoozed";
}) {
  return <ActivityHarness {...input} />;
}

function ActivityHarness(input: Parameters<typeof renderActivity>[0]) {
  const projects = input.projects ?? [makeProject(PROJECT_A, "Project A")];
  return (
    <SidebarActivityView
      threads={input.threads}
      projectById={new Map(projects.map((project) => [project.id, project]))}
      externalRows={input.externalRows}
      activeThreadId={input.activeThreadId ?? null}
      {...(input.visualActiveThreadId === undefined
        ? {}
        : { visualActiveThreadId: input.visualActiveThreadId })}
      pinnedThreadIdSet={input.pinnedThreadIdSet ?? new Set()}
      settledOverrideByThreadId={input.settledOverrideByThreadId ?? new Map()}
      threadsHydrated={input.threadsHydrated ?? true}
      prByThreadId={input.prByThreadId ?? new Map()}
      threadJumpLabelByThreadId={new Map()}
      onVisibleThreadIdsChange={input.onVisibleThreadIdsChange ?? (() => {})}
      resolveThreadStatus={input.resolveThreadStatus ?? (() => null)}
      onOpenThread={input.onOpenThread ?? (() => {})}
      onOpenThreadPullRequest={input.onOpenThreadPullRequest ?? (() => {})}
      onSetThreadSettled={input.onSetThreadSettled ?? (() => {})}
      onReturnSnoozedThread={input.onReturnSnoozedThread ?? (() => {})}
      onToggleThreadPinned={input.onToggleThreadPinned ?? (() => {})}
      onArchiveThread={input.onArchiveThread ?? (() => {})}
      onMarkThreadRead={input.onMarkThreadRead ?? (() => {})}
      onRenameThread={input.onRenameThread ?? (() => {})}
      onThreadRenamePointerUp={input.onThreadRenamePointerUp ?? (() => {})}
      onThreadContextMenu={input.onThreadContextMenu ?? (() => {})}
      renderThreadHoverCard={input.renderThreadHoverCard ?? (() => null)}
      workspaceView={input.workspaceView}
    />
  );
}

/** Section labels ("# Label") and row ids in document order. */
function activityLayout(): string[] {
  return [
    ...document.querySelectorAll(
      '[data-slot="activity-section-label"], [data-testid^="activity-thread-"]',
    ),
  ].map((element) =>
    element.getAttribute("data-slot") === "activity-section-label"
      ? `# ${element.textContent}`
      : element.getAttribute("data-testid")!.replace("activity-thread-", ""),
  );
}

describe("SidebarActivityView workspace flat views", () => {
  beforeEach(() => {
    vi.spyOn(Date, "now").mockReturnValue(Date.parse("2026-08-02T12:00:00.000Z"));
  });
  afterEach(() => {
    vi.restoreAllMocks();
    document.body.innerHTML = "";
  });

  it("lists Recent as Today then Earlier, without done, snoozed, pinned or feed controls", async () => {
    const chatProject: Project = { ...makeProject(PROJECT_B, "Chats"), kind: "chat" };
    const today = makeThread(1);
    const todayChat = makeThread(2, { projectId: PROJECT_B });
    const earlier = makeThread(3, {
      latestHumanMessageAt: "2026-07-30T10:00:00.000Z",
      latestTurn: null,
      createdAt: "2026-07-30T10:00:00.000Z",
    });
    const done = makeThread(4, { settledAt: "2026-08-02T11:00:00.000Z" });
    const snoozed = makeThread(5, { snoozedUntil: "2026-08-02T15:00:00.000Z" });
    const pinned = makeThread(6);
    const mounted = await render(
      renderActivity({
        workspaceView: "recent",
        projects: [makeProject(PROJECT_A, "Project A"), chatProject],
        threads: [today, todayChat, earlier, done, snoozed, pinned],
        pinnedThreadIdSet: new Set([pinned.id]),
      }),
    );

    await expect
      .poll(activityLayout)
      .toEqual(["# Today", todayChat.id, today.id, "# Earlier", earlier.id]);
    // Line 2 names the project (D58); a chat reads "No project" (D47).
    await expect
      .element(mounted.getByTestId(`activity-thread-${today.id}`).element().parentElement!)
      .toHaveTextContent("Project A");
    await expect
      .element(mounted.getByTestId(`activity-thread-${todayChat.id}`).element().parentElement!)
      .toHaveTextContent("No project");
    await expect
      .element(page.getByRole("button", { name: "Filter activity by project" }))
      .not.toBeInTheDocument();
    await mounted.unmount();
  });

  it("lists Done threads with an Undo action that reopens them", async () => {
    const open = makeThread(1);
    const done = makeThread(2, { settledAt: "2026-08-02T11:00:00.000Z" });
    const onSetThreadSettled = vi.fn();
    const mounted = await render(
      renderActivity({ workspaceView: "done", threads: [open, done], onSetThreadSettled }),
    );

    await expect.poll(activityLayout).toEqual([done.id]);
    await mounted.getByRole("button", { name: "Undo", exact: true }).click();
    expect(onSetThreadSettled).toHaveBeenCalledWith(done.id, false);
    await mounted.unmount();
  });

  it("lists Snoozed threads with the time left and Return now", async () => {
    const open = makeThread(1);
    const snoozed = makeThread(2, { snoozedUntil: "2026-08-02T15:00:00.000Z" });
    const onReturnSnoozedThread = vi.fn();
    const mounted = await render(
      renderActivity({
        workspaceView: "snoozed",
        threads: [open, snoozed],
        onReturnSnoozedThread,
      }),
    );

    await expect.poll(activityLayout).toEqual([snoozed.id]);
    const row = mounted.getByTestId(`activity-thread-${snoozed.id}`).element().parentElement!;
    await expect.element(row).toHaveTextContent("Project A");
    await expect.element(row).toHaveTextContent(/left/u);
    await expect.element(row).not.toHaveTextContent(/Returns/u);
    await mounted.getByRole("button", { name: "Return now", exact: true }).click();
    expect(onReturnSnoozedThread).toHaveBeenCalledWith(snoozed.id);
    await mounted.unmount();
  });

  it("shows an empty state that names the view", async () => {
    const mounted = await render(
      renderActivity({ workspaceView: "done", threads: [makeThread(1)] }),
    );
    await expect.element(mounted.getByText("No threads marked done")).toBeVisible();
    await mounted.unmount();
  });
});
