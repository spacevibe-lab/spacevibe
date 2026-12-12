import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import type { WorkLogEntry } from "../../session-logic";
import { RunningToolLine } from "./TurnOutcomeCard";

function running(patch: Partial<WorkLogEntry> & Pick<WorkLogEntry, "id" | "label">): WorkLogEntry {
  return { createdAt: "2026-12-12T10:00:00.000Z", tone: "tool", toolStatus: "running", ...patch };
}

const text = (entry: WorkLogEntry, failed = false) =>
  renderToStaticMarkup(<RunningToolLine entry={entry} failed={failed} />).replace(/<[^>]+>/g, "");

describe("RunningToolLine", () => {
  it("says what a running tool is doing in the present tense", () => {
    expect(
      text(
        running({
          id: "e",
          label: "File change",
          itemType: "file_change",
          changedFiles: ["src/a.ts"],
        }),
      ),
    ).toBe("Editing a.ts");
    expect(
      text(
        running({
          id: "r",
          label: "Read",
          itemType: "dynamic_tool_call",
          toolName: "Read",
          detail: 'Read: {"file_path":"/repo/src/b.ts"}',
        }),
      ),
    ).toBe("Reading b.ts");
    expect(
      text(running({ id: "s", label: "Grep", itemType: "dynamic_tool_call", toolName: "Grep" })),
    ).toMatch(/^Searching/);
  });

  it("keeps the shared command line for commands", () => {
    expect(
      text(
        running({
          id: "c",
          label: "Ran command",
          itemType: "command_execution",
          command: "bun run lint",
        }),
      ),
    ).toBe("Running bun run lint");
  });
});
