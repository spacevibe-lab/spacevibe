import { ProjectId, ThreadId } from "@spacevibe/contracts";
import { afterEach, describe, expect, it, vi } from "vitest";

import { useStore } from "~/store";
import type { SidebarThreadSummary } from "~/types";
import { undoOnboardingImport } from "./undoOnboardingImport";

const IMPORTED_AT = "2026-12-12T10:00:00.000Z";

function seedThreads(entries: ReadonlyArray<readonly [string, string]>) {
  useStore.setState({
    sidebarThreadSummaryById: Object.fromEntries(
      entries.map(([id, updatedAt]) => [
        id,
        { id: ThreadId.makeUnsafe(id), updatedAt } as unknown as SidebarThreadSummary,
      ]),
    ),
  });
}

function apiWith(dispatch: (command: { type: string }) => Promise<unknown>) {
  return { orchestration: { dispatchCommand: vi.fn(dispatch) } } as never;
}

afterEach(() => {
  useStore.setState(useStore.getInitialState(), true);
  vi.restoreAllMocks();
});

describe("undoOnboardingImport", () => {
  it("keeps a copy the user continued after the import", async () => {
    seedThreads([
      ["untouched", "2026-12-11T08:00:00.000Z"],
      ["continued", "2026-12-12T10:05:00.000Z"],
    ]);
    const dispatched: string[] = [];
    const api = apiWith(async (command) => {
      dispatched.push(`${command.type}:${"threadId" in command ? command.threadId : ""}`);
    });

    const result = await undoOnboardingImport({
      api,
      threadIds: [ThreadId.makeUnsafe("untouched"), ThreadId.makeUnsafe("continued")],
      projectIds: [],
      importedAt: IMPORTED_AT,
    });

    expect(dispatched).toEqual(["thread.delete:untouched"]);
    expect(result.kept).toBe(1);
  });

  it("goes on after one delete fails instead of stranding the rest", async () => {
    seedThreads([]);
    const api = apiWith(async (command) => {
      if (command.type === "project.delete" && "projectId" in command) {
        if (command.projectId === "first") throw new Error("Project still has threads");
      }
    });

    const result = await undoOnboardingImport({
      api,
      threadIds: [],
      projectIds: [ProjectId.makeUnsafe("first"), ProjectId.makeUnsafe("second")],
      importedAt: IMPORTED_AT,
    });

    const calls = (api as { orchestration: { dispatchCommand: { mock: { calls: unknown[][] } } } })
      .orchestration.dispatchCommand.mock.calls;
    expect(calls.map(([command]) => (command as { projectId: string }).projectId)).toEqual([
      "first",
      "second",
    ]);
    expect(result.kept).toBe(1);
  });
});
