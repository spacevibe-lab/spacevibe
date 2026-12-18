import "../../index.css";

import { describe, expect, it, vi } from "vitest";
import { page } from "vitest/browser";
import { render } from "vitest-browser-react";

import { makeQueuedTurn } from "../../composerDraftStoreTestFixtures";
import type { ActiveTaskListState } from "../../session-logic";
import { expectOverflowingListKeepsRowHeight } from "../../test/listOverflow";
import { ComposerDockStatus, type ComposerDockStatusProps } from "./ComposerDockStatus";

const taskList = {
  tasks: [
    { task: "Verify sidebar task controls", status: "completed" },
    { task: "Inspect banner layout", status: "inProgress" },
    { task: "Confirm compact width", status: "pending" },
  ],
} as unknown as ActiveTaskListState;

function props(overrides: Partial<ComposerDockStatusProps> = {}): ComposerDockStatusProps {
  return {
    tasks: { list: taskList, backgroundTaskCount: 0, onOpenSidebar: () => {} },
    changes: {
      files: [
        { path: "src/dock/ComposerDock.tsx", additions: 12, deletions: 3 },
        { path: "src/styles/composer.css", additions: 4, deletions: 1 },
      ],
      fileCount: 2,
      additions: 16,
      deletions: 4,
      onReview: () => {},
    },
    agents: null,
    queue: null,
    ...overrides,
  };
}

describe("ComposerDockStatus", () => {
  it("renders nothing when no tab has content", async () => {
    const screen = await render(<ComposerDockStatus {...props({ tasks: null, changes: null })} />);
    expect(screen.container.textContent).toBe("");
  });

  it("collapses to the running task with its count and the other tabs' counts", async () => {
    await render(<ComposerDockStatus {...props()} />);
    const row = page.getByTestId("composer-dock-collapsed");
    await expect.element(row).toHaveTextContent("Inspect banner layout");
    await expect.element(row).toHaveTextContent("Changes 2");
    await expect.element(row).toHaveTextContent("1/3");
    await expect.element(row).toHaveAttribute("aria-expanded", "false");
  });

  it("expands to tabs, switches to Changes, and folds back from the selected tab", async () => {
    const onReview = vi.fn();
    const base = props();
    await render(<ComposerDockStatus {...base} changes={{ ...base.changes!, onReview }} />);
    await page.getByTestId("composer-dock-collapsed").click();

    const tasksTab = page.getByTestId("composer-dock-tab-tasks");
    await expect.element(tasksTab).toHaveAttribute("aria-pressed", "true");
    // The running row is the only one on the open-item fill, in 500 weight.
    const running = page.getByText("Inspect banner layout").element();
    expect(getComputedStyle(running).fontWeight).toBe("500");
    expect(running.closest("li")?.className).toContain("bg-open-item");

    await page.getByTestId("composer-dock-tab-changes").click();
    await expect.element(page.getByText("src/dock/ComposerDock.tsx")).toBeInTheDocument();
    await expect.element(page.getByText("+12")).toBeInTheDocument();
    await page.getByRole("button", { name: "Review" }).click();
    expect(onReview).toHaveBeenCalledOnce();

    await page.getByTestId("composer-dock-tab-changes").click();
    await expect.element(page.getByTestId("composer-dock-collapsed")).toBeInTheDocument();
  });

  it("opens the Queue tab when a message is queued, and on mount with a queue", async () => {
    const queue = (ids: string[]) => ({
      queuedTurns: ids.map(makeQueuedTurn),
      onSteer: () => {},
      onRemove: () => {},
      onEdit: () => {},
    });
    const screen = await render(<ComposerDockStatus {...props()} />);
    await expect.element(page.getByTestId("composer-dock-collapsed")).toBeInTheDocument();

    await screen.rerender(<ComposerDockStatus {...props({ queue: queue(["a"]) })} />);
    await expect
      .element(page.getByTestId("composer-dock-tab-queue"))
      .toHaveAttribute("aria-pressed", "true");
    await expect.element(page.getByText("queued a")).toBeInTheDocument();

    // A message leaving the queue keeps whatever the reader chose.
    await page.getByTestId("composer-dock-tab-queue").click();
    await screen.rerender(<ComposerDockStatus {...props({ queue: queue(["a", "b"]) })} />);
    await expect.element(page.getByText("queued b")).toBeInTheDocument();
    await page.getByTestId("composer-dock-tab-queue").click();
    await screen.rerender(<ComposerDockStatus {...props({ queue: queue(["b"]) })} />);
    await expect.element(page.getByTestId("composer-dock-collapsed")).toHaveTextContent("Queue 1");

    await screen.unmount();
    await render(<ComposerDockStatus {...props({ queue: queue(["c"]) })} />);
    await expect.element(page.getByText("queued c")).toBeInTheDocument();
  });

  it("opens one file's diff from its row", async () => {
    const onOpenFile = vi.fn();
    const base = props();
    await render(<ComposerDockStatus {...base} changes={{ ...base.changes!, onOpenFile }} />);
    await page.getByTestId("composer-dock-collapsed").click();
    await page.getByTestId("composer-dock-tab-changes").click();
    await page.getByRole("button", { name: "src/styles/composer.css" }).click();
    expect(onOpenFile).toHaveBeenCalledWith("src/styles/composer.css");
  });

  it("scrolls a long task list at fixed row height and opens it at the running task", async () => {
    const list = {
      tasks: Array.from({ length: 30 }, (_, index) => ({
        task: `Task ${index}`,
        status: index < 20 ? "completed" : index === 20 ? "inProgress" : "pending",
      })),
    } as unknown as ActiveTaskListState;
    await render(
      <ComposerDockStatus
        {...props({
          changes: null,
          tasks: { list, backgroundTaskCount: 0, onOpenSidebar: () => {} },
        })}
      />,
    );
    await page.getByTestId("composer-dock-collapsed").click();
    const region = page.getByTestId("composer-dock-scroll-region").element() as HTMLElement;
    expectOverflowingListKeepsRowHeight(region, "li", 28);
    const running = region
      .querySelector('[data-task-status="inProgress"]')!
      .getBoundingClientRect();
    const box = region.getBoundingClientRect();
    expect(running.top).toBeGreaterThanOrEqual(box.top);
    expect(running.bottom).toBeLessThanOrEqual(box.bottom);
  });
});
