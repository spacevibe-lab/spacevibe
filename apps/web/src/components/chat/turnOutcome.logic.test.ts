import { describe, expect, it } from "vitest";

import type { WorkLogEntry } from "../../session-logic";
import type { MessagesTimelineRow } from "./MessagesTimeline.logic";
import {
  countTurnSteps,
  deriveOutcomeFirstRows,
  deriveTurnChecks,
  deriveTurnOutcome,
  isCheckCommand,
} from "./turnOutcome.logic";

function commandEntry(
  id: string,
  command: string,
  patch: Partial<WorkLogEntry> = {},
): WorkLogEntry {
  return {
    id,
    createdAt: "2026-12-12T10:00:00.000Z",
    label: "Ran command",
    tone: "tool",
    itemType: "command_execution",
    command,
    rawCommand: command,
    toolStatus: "completed",
    ...patch,
  };
}

const FILE = { path: "apps/web/src/a.ts", additions: 3, deletions: 1 };

describe("isCheckCommand", () => {
  it.each([
    "bun run lint",
    "bun run check",
    "bun run typecheck",
    "bun run test ChatHeader",
    "bun run migrations:check",
    "bun run --cwd apps/web test src/a.test.ts",
    "bun --cwd apps/web run lint",
    "pnpm --filter web typecheck",
    "npm test",
    "npm run build",
    "pnpm lint",
    "yarn test:unit",
    "cargo test",
    "cargo clippy --all-targets",
    "go test ./...",
    "go vet ./...",
    "pytest -q",
    "python -m pytest tests",
    "uv run pytest",
    "tsc --noEmit",
    "npx tsc -p .",
    "./node_modules/.bin/eslint src",
    "CI=1 bun run test",
    "cd apps/web && bun run lint",
    "bun install && bun run test",
    "make test",
    "swift build",
    "./gradlew check",
  ])("treats %s as a check", (command) => {
    expect(isCheckCommand(command)).toBe(true);
  });

  it.each([
    "ls -la",
    "bun install",
    "npm install",
    "bun run dev",
    "pnpm --filter test dev",
    "git commit -m 'fix: test the header'",
    "git status",
    "cat test.ts",
    "rg check src",
    "echo build",
    "cargo run",
    "go run .",
    "",
  ])("does not treat %s as a check", (command) => {
    expect(isCheckCommand(command)).toBe(false);
  });
});

describe("deriveTurnChecks", () => {
  it("reads the exit code a command kept", () => {
    const checks = deriveTurnChecks([
      commandEntry("a", "bun run test", { exitCode: 0 }),
      commandEntry("b", "bun run lint", { exitCode: 1, toolStatus: "completed" }),
      commandEntry("c", "ls"),
    ]);
    expect(checks.map((check) => [check.command, check.status, check.exitCode])).toEqual([
      ["bun run test", "passed", 0],
      ["bun run lint", "failed", 1],
    ]);
  });

  it("falls back to the tool status when no exit code was reported", () => {
    const [check] = deriveTurnChecks([commandEntry("a", "bun run lint", { toolStatus: "failed" })]);
    expect(check?.status).toBe("failed");
  });
});

describe("deriveTurnOutcome", () => {
  it("gives an answer-only turn no card", () => {
    expect(deriveTurnOutcome({ files: [], entries: [commandEntry("a", "ls")] })).toBeNull();
  });

  it("is green when every check passed", () => {
    const outcome = deriveTurnOutcome({
      files: [FILE],
      entries: [commandEntry("a", "bun run test", { exitCode: 0 })],
    });
    expect(outcome?.state).toBe("passed");
    expect(outcome?.additions).toBe(3);
  });

  it("is red when any check failed", () => {
    const outcome = deriveTurnOutcome({
      files: [FILE],
      entries: [
        commandEntry("a", "bun run test", { exitCode: 0 }),
        commandEntry("b", "bun run lint", { exitCode: 1 }),
      ],
    });
    expect(outcome?.state).toBe("checks-failed");
  });

  it("warns when files changed but no check ran", () => {
    const outcome = deriveTurnOutcome({ files: [FILE], entries: [commandEntry("a", "ls")] });
    expect(outcome?.state).toBe("not-checked");
    expect(outcome?.checks).toEqual([]);
  });

  it("shows a card for checks with no file changes", () => {
    const outcome = deriveTurnOutcome({
      files: [],
      entries: [commandEntry("a", "bun run check", { exitCode: 0 })],
    });
    expect(outcome?.state).toBe("passed");
  });

  it("marks a provider-interrupted turn apart from a failed command", () => {
    expect(deriveTurnOutcome({ files: [], entries: [], ending: "interrupted" })?.state).toBe(
      "provider-error",
    );
  });

  it("keeps a stopped turn's card only when it changed something", () => {
    expect(deriveTurnOutcome({ files: [], entries: [], ending: "stopped" })).toBeNull();
    expect(deriveTurnOutcome({ files: [FILE], entries: [], ending: "stopped" })?.state).toBe(
      "stopped",
    );
  });
});

describe("countTurnSteps", () => {
  it("counts tool calls, or every item when there were none", () => {
    expect(countTurnSteps([commandEntry("a", "ls"), commandEntry("b", "pwd")], 5)).toBe(2);
    expect(countTurnSteps([], 3)).toBe(3);
  });
});

describe("deriveOutcomeFirstRows", () => {
  const userRow: MessagesTimelineRow = {
    kind: "message",
    id: "user",
    createdAt: "2026-12-12T10:00:00.000Z",
    message: {
      id: "user" as never,
      role: "user",
      text: "Fix it",
      createdAt: "2026-12-12T10:00:00.000Z",
      streaming: false,
    },
    durationStart: "2026-12-12T10:00:00.000Z",
    showAssistantCopyButton: false,
    assistantCopyStreaming: false,
  };
  const workRow: MessagesTimelineRow = {
    kind: "work",
    id: "work",
    createdAt: "2026-12-12T10:00:01.000Z",
    groupedEntries: [commandEntry("a", "ls"), commandEntry("b", "bun run lint")],
  };
  const failureRow: MessagesTimelineRow = {
    kind: "work",
    id: "failure",
    createdAt: "2026-12-12T10:00:02.000Z",
    groupedEntries: [
      {
        ...commandEntry("f", "x"),
        turnFailure: { cause: "provider", message: "Overloaded (529)" },
      },
    ],
  };
  const headerRow: MessagesTimelineRow = {
    kind: "working-header",
    id: "working-header",
    createdAt: "2026-12-12T10:00:00.000Z",
  };
  const workingRow: MessagesTimelineRow = {
    kind: "working",
    id: "working",
    createdAt: "2026-12-12T10:00:00.000Z",
  };

  it("folds a running turn's plain steps into the running card in Compact", () => {
    const result = deriveOutcomeFirstRows(
      [userRow, headerRow, workRow, failureRow, workingRow],
      "compact",
    );
    expect(result.rows.map((row) => row.id)).toEqual(["user", "failure", "working"]);
    expect(result.liveSteps.map((entry) => entry.id)).toEqual(["a", "b"]);
  });

  it("keeps the step rows in Thinking and Full", () => {
    const result = deriveOutcomeFirstRows([userRow, headerRow, workRow, workingRow], "full");
    expect(result.rows.map((row) => row.id)).toEqual(["user", "work", "working"]);
  });

  it("leaves settled transcripts alone apart from the live header", () => {
    const result = deriveOutcomeFirstRows([userRow, workRow], "compact");
    expect(result.rows.map((row) => row.id)).toEqual(["user", "work"]);
    expect(result.liveSteps).toEqual([]);
  });
});
