import "../../index.css";

import { ThreadId, TurnId } from "@spacevibe/contracts";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { page } from "vitest/browser";
import { render } from "vitest-browser-react";

import { makeQueuedTurn } from "../../composerDraftStoreTestFixtures";
import type { ActiveTaskListState } from "../../session-logic";
import { expectOverflowingListKeepsRowHeight } from "../../test/listOverflow";
import { runningSubagentRosterItem } from "./environment/subagentRosterFixtures";

const state = vi.hoisted(() => ({
  dispatch: vi.fn(async (_input: unknown) => {}),
  roster: { active: [] as unknown[], previous: [] as unknown[] },
}));
vi.mock("../../nativeApi", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../../nativeApi")>()),
  readNativeApi: () => ({ orchestration: { dispatchCommand: state.dispatch } }),
}));
vi.mock("./useSubagentStripSource", () => ({
  useThreadSubagentRoster: () => ({
    roster: state.roster,
    source: { stripSourceThreadId: "parent", subagentParentRow: null },
  }),
}));

import { ComposerStatusDock, type ComposerStatusDockQueue } from "./ComposerStatusDock";

const taskList = (
  tasks: ActiveTaskListState["tasks"] = [
    { task: "Verify sidebar task controls", status: "completed" },
    { task: "Inspect banner layout", status: "inProgress" },
    { task: "Confirm compact banner width", status: "pending" },
  ],
): ActiveTaskListState => ({
  createdAt: "2026-12-18T00:00:00Z",
  turnId: TurnId.makeUnsafe("t"),
  tasks,
});

const queue = (count: number): ComposerStatusDockQueue => ({
  turns: Array.from({ length: count }, (_, index) => makeQueuedTurn(`queued-${index}`)),
  onSteer: vi.fn(),
  onRemove: vi.fn(),
  onEdit: vi.fn(),
});

const collapsedRow = () => page.getByTestId("composer-status-dock-collapsed");

beforeEach(() => {
  state.roster = { active: [], previous: [] };
  state.dispatch.mockImplementation(async () => {});
});
afterEach(() => {
  vi.restoreAllMocks();
});

describe("ComposerStatusDock", () => {
  it("stays closed with nothing to show", async () => {
    const screen = await render(
      <ComposerStatusDock tasks={null} changes={null} agents={null} queue={null} />,
    );
    const dock = screen.container.querySelector("[data-composer-dock]")!;
    expect(dock.getAttribute("data-state")).toBe("closed");
    expect(dock.getBoundingClientRect().height).toBe(0);
  });

  it("opens collapsed: the running task, the other tabs' counts, then the task count", async () => {
    await render(
      <ComposerStatusDock
        tasks={{ list: taskList(), backgroundTaskCount: 0, onOpenSidebar: vi.fn() }}
        changes={{ files: [{ path: "a.ts", additions: 2, deletions: 1 }], fileCount: 4 }}
        agents={{ hostThreadId: ThreadId.makeUnsafe("parent"), count: 2, onShow: vi.fn() }}
        queue={null}
      />,
    );
    await expect
      .element(collapsedRow())
      .toHaveTextContent(/^Inspect banner layoutChanges 4 · Agents 21\/3$/);
    expect(document.querySelector('[role="tablist"]')).toBeNull();
  });

  it("expands into tabs that show only while they have content", async () => {
    const onOpenSidebar = vi.fn();
    await render(
      <ComposerStatusDock
        tasks={{ list: taskList(), backgroundTaskCount: 1, onOpenSidebar }}
        changes={null}
        agents={{ hostThreadId: ThreadId.makeUnsafe("parent"), count: 1, onShow: vi.fn() }}
        queue={null}
      />,
    );
    await collapsedRow().click();

    const tabs = [...document.querySelectorAll('[role="tab"]')].map((tab) => tab.textContent);
    expect(tabs).toEqual(["Tasks", "Agents"]);
    const rows = document.querySelector('[data-testid="composer-dock-task-rows"]')!;
    const running = rows.querySelector<HTMLElement>('[data-status="inProgress"]')!;
    // The running row: 500 weight on the open-item fill, no step numbers or status words.
    expect(getComputedStyle(running).fontWeight).toBe("500");
    expect(running.className).toContain("bg-open-item");
    expect(rows.textContent).not.toMatch(/\d\.|completed|pending/i);
    expect(document.body.textContent).toContain("1/3");
    expect(document.body.textContent).toContain("1 background agent");

    await page.getByRole("button", { name: "Open tasks sidebar" }).click();
    expect(onOpenSidebar).toHaveBeenCalledOnce();

    await page.getByRole("button", { name: "Hide details" }).click();
    await expect.element(collapsedRow()).toBeInTheDocument();
  });

  it("lists running agents with their clock and a stop button", async () => {
    state.roster = { active: [runningSubagentRosterItem("Scout")], previous: [] };
    await render(
      <ComposerStatusDock
        tasks={null}
        changes={null}
        agents={{ hostThreadId: ThreadId.makeUnsafe("parent"), count: 1, onShow: vi.fn() }}
        queue={null}
      />,
    );
    await collapsedRow().click();
    const rows = page.getByTestId("composer-dock-agent-rows");
    await expect.element(rows).toHaveTextContent(/Scout/);
    await page.getByRole("button", { name: "Stop agent" }).click();
    await vi.waitFor(() => expect(state.dispatch).toHaveBeenCalledOnce());
  });

  it("opens a changed file's diff from its row and the whole review from the header", async () => {
    const onOpenFile = vi.fn();
    const onReview = vi.fn();
    await render(
      <ComposerStatusDock
        tasks={null}
        changes={{
          files: [{ path: "src/dock/ComposerDock.tsx", additions: 12, deletions: 3 }],
          fileCount: 1,
          onReview,
          onOpenFile,
        }}
        agents={null}
        queue={null}
      />,
    );
    await collapsedRow().click();
    await page.getByRole("button", { name: /src\/dock\/ComposerDock\.tsx/ }).click();
    expect(onOpenFile).toHaveBeenCalledWith("src/dock/ComposerDock.tsx");
    await page.getByRole("button", { name: "Review" }).click();
    expect(onReview).toHaveBeenCalledOnce();
  });

  it("shows a message the reader queues at once, on the Queue tab", async () => {
    const screen = await render(
      <ComposerStatusDock
        tasks={{ list: taskList(), backgroundTaskCount: 0, onOpenSidebar: vi.fn() }}
        changes={null}
        agents={null}
        queue={null}
      />,
    );
    await expect.element(collapsedRow()).toBeInTheDocument();
    await screen.rerender(
      <ComposerStatusDock
        tasks={{ list: taskList(), backgroundTaskCount: 0, onOpenSidebar: vi.fn() }}
        changes={null}
        agents={null}
        queue={queue(1)}
      />,
    );
    await expect
      .element(page.getByRole("tab", { name: "Queue" }))
      .toHaveAttribute("aria-selected", "true");
    expect(document.querySelectorAll('[data-testid="queued-follow-up-row"]')).toHaveLength(1);
  });

  it("never expands on its own when the agent adds tasks", async () => {
    const screen = await render(
      <ComposerStatusDock
        tasks={{ list: taskList(), backgroundTaskCount: 0, onOpenSidebar: vi.fn() }}
        changes={null}
        agents={null}
        queue={null}
      />,
    );
    await screen.rerender(
      <ComposerStatusDock
        tasks={{
          list: taskList([...taskList().tasks, { task: "Another step", status: "pending" }]),
          backgroundTaskCount: 0,
          onOpenSidebar: vi.fn(),
        }}
        changes={{ files: [], fileCount: null }}
        agents={null}
        queue={null}
      />,
    );
    await expect.element(collapsedRow()).toHaveTextContent(/Changes/);
    expect(document.querySelector('[role="tablist"]')).toBeNull();
  });

  it("keeps 32px task rows and scrolls when the list passes its cap", async () => {
    await render(
      <ComposerStatusDock
        tasks={{
          list: taskList(
            Array.from({ length: 30 }, (_, index) => ({
              task: `A long task name that keeps going so it has to truncate ${index}`,
              status:
                index < 20
                  ? ("completed" as const)
                  : index === 20
                    ? ("inProgress" as const)
                    : ("pending" as const),
            })),
          ),
          backgroundTaskCount: 0,
          onOpenSidebar: vi.fn(),
        }}
        changes={null}
        agents={null}
        queue={null}
      />,
    );
    await collapsedRow().click();
    const list = document.querySelector<HTMLElement>('[data-testid="composer-dock-task-rows"]')!;
    expectOverflowingListKeepsRowHeight(list, "li", 32);
    // A long list opens at the running task, not at the top.
    const running = list
      .querySelector<HTMLElement>('[data-status="inProgress"]')!
      .getBoundingClientRect();
    const box = list.getBoundingClientRect();
    expect(running.top).toBeGreaterThanOrEqual(box.top);
    expect(running.bottom).toBeLessThanOrEqual(box.bottom);
    const dockBlock = document.querySelector<HTMLElement>("[data-composer-dock] > * > *")!;
    expect(dockBlock.getBoundingClientRect().height).toBeLessThanOrEqual(504);
  });
});
