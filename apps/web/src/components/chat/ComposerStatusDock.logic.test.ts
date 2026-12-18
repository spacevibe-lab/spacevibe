import { describe, expect, it } from "vitest";

import {
  availableStatusDockTabs,
  resolveStatusDockTab,
  summarizeDockTasks,
} from "./ComposerStatusDock.logic";

describe("availableStatusDockTabs", () => {
  it("keeps the fixed order and drops tabs without content", () => {
    expect(
      availableStatusDockTabs({ tasks: false, changes: true, agents: false, queue: true }),
    ).toEqual(["changes", "queue"]);
    expect(
      availableStatusDockTabs({ tasks: false, changes: false, agents: false, queue: false }),
    ).toEqual([]);
  });
});

describe("resolveStatusDockTab", () => {
  it("keeps the picked tab while it has content, else falls back to the first", () => {
    expect(resolveStatusDockTab(["tasks", "queue"], "queue")).toBe("queue");
    expect(resolveStatusDockTab(["tasks", "changes"], "queue")).toBe("tasks");
    expect(resolveStatusDockTab(["agents"], null)).toBe("agents");
    expect(resolveStatusDockTab([], "tasks")).toBeNull();
  });
});

describe("summarizeDockTasks", () => {
  it("names the running task, else the next pending one, else the last", () => {
    expect(
      summarizeDockTasks([
        { task: "a", status: "completed" },
        { task: "b", status: "pending" },
        { task: "c", status: "inProgress" },
      ]),
    ).toEqual({ completed: 1, total: 3, current: "c" });
    expect(
      summarizeDockTasks([
        { task: "a", status: "completed" },
        { task: "b", status: "pending" },
      ]).current,
    ).toBe("b");
    expect(summarizeDockTasks([{ task: "a", status: "completed" }]).current).toBe("a");
    expect(summarizeDockTasks([]).current).toBeNull();
  });
});
