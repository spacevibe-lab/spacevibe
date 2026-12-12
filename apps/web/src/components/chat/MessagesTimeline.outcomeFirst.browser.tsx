// FILE: MessagesTimeline.outcomeFirst.browser.tsx
// Purpose: Browser regressions for the outcome-first transcript (dev switch): the outcome
//          card per turn, the running card with its steps fold, the provider-error card,
//          densities, and end-follow while the running card is on screen. With
//          VITE_OUTCOME_FIRST_SHOTS=<dir> it also writes the state × density × theme × width
//          screenshots compared against specs/chat-mock.
// Layer: Vitest browser tests

import "../../index.css";

import { MessageId, TurnId } from "@spacevibe/contracts";
import { afterEach, describe, expect, it } from "vitest";
import { page } from "vitest/browser";
import { render } from "vitest-browser-react";

import {
  DEFAULT_THEME_STATE,
  buildThemeCssVariables,
  resolveThemePack,
  type ThemeVariant,
} from "~/theme/theme.logic";
import type { ChatWorkDensity } from "../../appSettings";
import type { TimelineEntry, WorkLogEntry } from "../../session-logic";
import type { TurnDiffSummary } from "../../types";
import type { TurnTiming } from "./MessagesTimeline.logic";
import { MessagesTimeline } from "./MessagesTimeline";

type Scenario = "done" | "running" | "failed";

const T0 = Date.parse("2026-12-12T09:00:00.000Z");
const at = (seconds: number) => new Date(T0 + seconds * 1000).toISOString();
const turn = (n: number) => TurnId.makeUnsafe(`outcome-turn-${n}`);

function work(
  id: string,
  seconds: number,
  turnNumber: number,
  entry: Omit<WorkLogEntry, "id" | "createdAt" | "turnId">,
): TimelineEntry {
  return {
    id,
    kind: "work",
    createdAt: at(seconds),
    entry: { id, createdAt: at(seconds), turnId: turn(turnNumber), ...entry },
  };
}

const read = (id: string, s: number, n: number, path: string) =>
  work(id, s, n, {
    label: "Read",
    tone: "tool",
    itemType: "dynamic_tool_call",
    toolName: "Read",
    detail: `Read: ${JSON.stringify({ file_path: path })}`,
    toolStatus: "completed",
  });
const edit = (id: string, s: number, n: number, path: string) =>
  work(id, s, n, {
    label: "Edited",
    tone: "tool",
    itemType: "file_change",
    changedFiles: [path],
    toolStatus: "completed",
  });
const run = (
  id: string,
  s: number,
  n: number,
  command: string,
  exitCode: number | undefined,
  toolStatus: WorkLogEntry["toolStatus"] = "completed",
) =>
  work(id, s, n, {
    label: "Ran command",
    tone: "tool",
    itemType: "command_execution",
    command,
    rawCommand: command,
    toolStatus,
    ...(exitCode === undefined ? {} : { exitCode }),
  });

function message(
  id: string,
  role: "user" | "assistant",
  seconds: number,
  turnNumber: number,
  text: string,
  options: { completed?: boolean } = {},
): TimelineEntry {
  return {
    id,
    kind: "message",
    createdAt: at(seconds),
    message: {
      id: MessageId.makeUnsafe(id),
      role,
      text,
      createdAt: at(seconds),
      ...(role === "assistant" && options.completed !== false
        ? { completedAt: at(seconds + 1) }
        : {}),
      streaming: false,
      turnId: turn(turnNumber),
    },
  };
}

const HEADER_DIR = "apps/web/src/components/chat/";
const HOOKS_DIR = "apps/web/src/hooks/";
const LONG_PROMPT = [
  "When a provider hits its usage limit in the middle of a turn, the session is left half open. After the limit resets, the queued turns either never start or start twice, and sometimes a tool call that already ran is replayed.",
  "I want the session lifecycle to recover cleanly: pause the turn, keep the queue, and on resume continue from the last confirmed tool call. Read the lifecycle code under packages/contracts and apps/server, find every place that assumes a session is either running or closed, and fix them.",
  "Add tests for: a pause in the middle of a command, a pause between two tool calls, a resume after a server restart, and a resume after the user switched provider while paused. Keep the migration additive. Do not touch the composer.",
].join("\n\n");

function buildScenario(scenario: Scenario, lastPrompt?: string) {
  const entries: TimelineEntry[] = [
    // Turn 1: files changed, the test passed (green).
    message("u1", "user", 0, 1, LONG_PROMPT),
    work("search-1", 2, 1, {
      label: "Searched",
      tone: "tool",
      itemType: "dynamic_tool_call",
      toolName: "Grep",
      detail: 'Grep: {"pattern":"innerWidth"}',
      toolStatus: "completed",
    }),
    read("read-1", 3, 1, `${HEADER_DIR}ChatHeader.tsx`),
    read("read-2", 4, 1, `${HOOKS_DIR}useHeaderLayout.ts`),
    message(
      "a1-note",
      "assistant",
      5,
      1,
      "Confirmed: useHeaderLayout reads window.innerWidth. A ResizeObserver on the header fixes both cases.",
    ),
    edit("edit-1", 6, 1, `${HOOKS_DIR}useHeaderLayout.ts`),
    edit("edit-2", 7, 1, `${HEADER_DIR}ChatHeader.tsx`),
    edit("edit-3", 8, 1, `${HOOKS_DIR}useHeaderLayout.ts`),
    run("cmd-1", 9, 1, "bun run test ChatHeader", 0),
    message(
      "a1",
      "assistant",
      72,
      1,
      "The header measured the **window**, so with the dock open its actions ran past the edge. It now measures its own box.",
    ),
    // Turn 2: answer only (no card).
    message("u2", "user", 100, 2, "Why not hide the low-priority controls with a container query?"),
    read("read-3", 101, 2, `${HEADER_DIR}ChatHeader.tsx`),
    message(
      "a2",
      "assistant",
      114,
      2,
      "A container query only hides them. They would stay in the tab order and the menu could not list what is hidden.",
    ),
    // Turn 3: a check failed (red).
    message("u3", "user", 200, 3, "Add a test for the 466px column."),
    edit("edit-4", 201, 3, `${HEADER_DIR}ChatHeader.test.tsx`),
    run("cmd-2", 202, 3, "bun run test ChatHeader", 0),
    run("cmd-3", 203, 3, "bun run lint", 1),
    message(
      "a3",
      "assistant",
      248,
      3,
      "The test passes. Lint fails on one unused import in useHeaderLayout.ts.",
    ),
    // Turn 4: the state under test.
    message(
      "u4",
      "user",
      300,
      4,
      lastPrompt ?? "Fix the lint error, run the full check, then commit.",
    ),
    run("cmd-4", 302, 4, "bun run check", 0),
    edit("edit-5", 303, 4, `${HOOKS_DIR}useHeaderLayout.ts`),
  ];
  const summaries = new Map<MessageId, TurnDiffSummary>([
    [
      MessageId.makeUnsafe("a1"),
      {
        turnId: turn(1),
        completedAt: at(73),
        checkpointRef: "refs/spacevibe/checkpoint-1" as TurnDiffSummary["checkpointRef"],
        checkpointTurnCount: 1,
        assistantMessageId: MessageId.makeUnsafe("a1"),
        files: [
          { path: `${HOOKS_DIR}useHeaderLayout.ts`, additions: 30, deletions: 10 },
          { path: `${HEADER_DIR}ChatHeader.tsx`, additions: 12, deletions: 3 },
        ],
      },
    ],
    [
      MessageId.makeUnsafe("a3"),
      {
        turnId: turn(3),
        completedAt: at(249),
        assistantMessageId: MessageId.makeUnsafe("a3"),
        files: [{ path: `${HEADER_DIR}ChatHeader.test.tsx`, additions: 54, deletions: 0 }],
      },
    ],
  ]);
  const timings = new Map<TurnId, TurnTiming>([
    [turn(1), { startedAt: at(0), completedAt: at(73), interrupted: false }],
    [turn(2), { startedAt: at(100), completedAt: at(115), interrupted: false }],
    [turn(3), { startedAt: at(200), completedAt: at(249), interrupted: false }],
  ]);
  let isWorking = false;
  if (scenario === "done") {
    entries.push(run("cmd-5", 304, 4, "bun run lint", 0));
    entries.push(
      message(
        "a4",
        "assistant",
        450,
        4,
        "All checks pass. Committed as `fix(web): measure the header`.",
      ),
    );
    summaries.set(MessageId.makeUnsafe("a4"), {
      turnId: turn(4),
      completedAt: at(451),
      assistantMessageId: MessageId.makeUnsafe("a4"),
      files: [{ path: `${HOOKS_DIR}useHeaderLayout.ts`, additions: 2, deletions: 2 }],
    });
    timings.set(turn(4), { startedAt: at(300), completedAt: at(451), interrupted: false });
  } else if (scenario === "running") {
    entries.push(run("cmd-5", 304, 4, "bun run lint", undefined, "running"));
    isWorking = true;
    timings.set(turn(4), { startedAt: at(300), completedAt: null, interrupted: false });
  } else {
    entries.push(
      work("failure-4", 305, 4, {
        label: "Turn failed",
        tone: "error",
        turnFailure: {
          cause: "provider",
          message: "The provider stopped responding (overloaded, 529).",
        },
      }),
    );
    timings.set(turn(4), {
      startedAt: at(300),
      completedAt: at(306),
      interrupted: false,
      failed: true,
      failureReason: "model at capacity",
    });
  }
  return { entries, summaries, timings, isWorking };
}

function OutcomeTimeline(props: {
  scenario: Scenario;
  density: ChatWorkDensity;
  lastPrompt?: string;
  followLiveOutput?: boolean;
}) {
  const { entries, summaries, timings, isWorking } = buildScenario(
    props.scenario,
    props.lastPrompt,
  );
  return (
    <MessagesTimeline
      hasMessages
      outcomeFirst
      workDensity={props.density}
      {...(props.followLiveOutput ? { followLiveOutput: true } : {})}
      isWorking={isWorking}
      activeTurnInProgress={isWorking}
      activeTurnId={isWorking ? turn(4) : null}
      activeTurnStartedAt={isWorking ? new Date(Date.now() - 42_000).toISOString() : null}
      timelineEntries={entries}
      turnDiffSummaryByAssistantMessageId={summaries}
      turnTimingByTurnId={timings}
      nowIso={at(460)}
      expandedWorkGroups={{}}
      onToggleWorkGroup={() => {}}
      onOpenTurnDiff={() => {}}
      onUndoTurnFiles={() => {}}
      revertTurnCountByUserMessageId={new Map()}
      onRevertUserMessage={() => {}}
      isRevertingCheckpoint={false}
      onImageExpand={() => {}}
      markdownCwd={undefined}
      resolvedTheme="dark"
      timestampFormat="locale"
      workspaceRoot={undefined}
    />
  );
}

// Transcript column widths of the mock's window sizes (window minus the sidebar card).
const SIZES = {
  compact: { width: 482, height: 440 },
  regular: { width: 754, height: 560 },
  wide: { width: 994, height: 680 },
} as const;

function createHost(size: keyof typeof SIZES): HTMLDivElement {
  const host = document.createElement("div");
  const { width, height } = SIZES[size];
  host.style.cssText = `display:flex;flex-direction:column;width:${width}px;height:${height}px;overflow:hidden;background:var(--background);color:var(--foreground);`;
  document.body.append(host);
  return host;
}

// The app's own theme tokens, as useTheme applies them at runtime.
function applyAppTheme(variant: ThemeVariant) {
  const root = document.documentElement;
  const build = buildThemeCssVariables(resolveThemePack(DEFAULT_THEME_STATE, variant), variant, {
    windowTranslucency: "native",
  });
  root.classList.toggle("dark", variant === "dark");
  root.setAttribute("data-theme-variant", variant);
  for (const [name, value] of Object.entries(build.variables)) {
    if (value.trim().length > 0) root.style.setProperty(name, value);
  }
}

function resetAppTheme() {
  localStorage.removeItem("spacevibe:theme");
  const root = document.documentElement;
  root.classList.remove("dark");
  root.removeAttribute("data-theme-variant");
  root.removeAttribute("style");
}

const outcomeStates = () =>
  [...document.querySelectorAll<HTMLElement>("[data-turn-outcome]")].map(
    (node) => node.dataset.turnOutcome,
  );

describe("MessagesTimeline outcome-first", () => {
  afterEach(() => {
    document.body.innerHTML = "";
    document.documentElement.classList.remove("dark");
  });

  it("leads each turn that changed or checked something with its outcome", async () => {
    const host = createHost("regular");
    const screen = await render(<OutcomeTimeline scenario="done" density="compact" />, {
      container: host,
    });
    try {
      // Answer-only turn 2 gets no card; turn 3 failed its lint; turn 4 passed.
      await expect.poll(outcomeStates).toEqual(["passed", "checks-failed", "passed"]);
      const text = document.body.textContent ?? "";
      expect(text).toContain("Changed 2 files");
      expect(text).toContain("Checks failed · Changed 1 file");
      expect(text).not.toContain("Worked for");
      // Undo and Review stay on the card that has a checkpoint.
      const firstCard = document.querySelector('[data-turn-outcome="passed"]')!;
      expect(firstCard.textContent).toContain("Undo");
      expect(firstCard.textContent).toContain("Review");
      // The steps fold sits at the end of each settled turn, closed.
      const folds = [...document.querySelectorAll('[data-turn-steps-fold="settled"] button')];
      expect(folds.length).toBeGreaterThanOrEqual(3);
      expect(folds[0]?.textContent).toMatch(/How it got there · \d+ steps/);
      expect(folds[0]?.getAttribute("aria-expanded")).toBe("false");
    } finally {
      await screen.unmount();
      host.remove();
    }
  });

  it("shows the prompt without a bubble, clamped at six lines", async () => {
    const host = createHost("regular");
    const screen = await render(
      <OutcomeTimeline scenario="done" density="compact" lastPrompt={LONG_PROMPT} />,
      { container: host },
    );
    try {
      await expect
        .poll(() => document.querySelector('[data-message-id="u4"] [data-user-message-clamp]'))
        .toBeTruthy();
      const prompt = document.querySelector<HTMLElement>('[data-message-id="u4"]')!;
      await expect
        .poll(() =>
          prompt
            .querySelector("[data-user-message-clamp]")
            ?.getAttribute("data-user-message-clamp"),
        )
        .toBe("true");
      const clamp = prompt.querySelector<HTMLElement>("[data-user-message-clamp]")!;
      const lineHeight = Number.parseFloat(
        getComputedStyle(clamp.querySelector(".chat-markdown")!).lineHeight,
      );
      expect(Math.round(clamp.getBoundingClientRect().height)).toBe(Math.round(lineHeight * 6));
      expect(prompt.querySelector(".bg-\\[var\\(--app-user-message-background\\)\\]")).toBeNull();
      expect(prompt.textContent).toContain("Show more");
    } finally {
      await screen.unmount();
      host.remove();
    }
  });

  it("opens the steps in place when the fold is pressed", async () => {
    const host = createHost("regular");
    const screen = await render(<OutcomeTimeline scenario="done" density="compact" />, {
      container: host,
    });
    try {
      const fold = await expect
        .poll(() =>
          document.querySelector<HTMLButtonElement>('[data-turn-steps-fold="settled"] button'),
        )
        .toBeTruthy()
        .then(
          () =>
            document.querySelector<HTMLButtonElement>('[data-turn-steps-fold="settled"] button')!,
        );
      fold.click();
      await expect.poll(() => fold.getAttribute("aria-expanded")).toBe("true");
      await expect
        .poll(() => fold.parentElement?.textContent ?? "")
        .toContain("1 search · 2 files read");
      // Tool runs read as nouns; the agent's own note stays between them.
      expect(fold.parentElement?.textContent).toContain("3 edits in 2 files · 1 command");
      expect(fold.parentElement?.textContent).toContain("Confirmed: useHeaderLayout");
    } finally {
      await screen.unmount();
      host.remove();
    }
  });

  it("shows a running turn as one card with its steps folded", async () => {
    const host = createHost("regular");
    const screen = await render(<OutcomeTimeline scenario="running" density="compact" />, {
      container: host,
    });
    try {
      await expect
        .poll(() => document.querySelector('[data-turn-outcome="running"]') !== null)
        .toBe(true);
      const card = document.querySelector<HTMLElement>('[data-turn-outcome="running"]')!;
      expect(card.textContent).toContain("bun run lint");
      expect(card.querySelector("[data-running-turn-timer]")?.textContent).toMatch(/\d+s/);
      expect(document.querySelector('[data-turn-steps-fold="live"]')?.textContent).toMatch(
        /Steps so far · \d+ steps?/,
      );
      // No live "Working for" header and no step rows listed one by one in Compact.
      expect(document.querySelector('[data-timeline-row-kind="working-header"]')).toBeNull();
      expect(document.querySelector('[data-timeline-row-kind="work"]')).toBeNull();
      // The running card has a fixed height whatever it shows.
      expect(Math.round(card.getBoundingClientRect().height)).toBe(40);
    } finally {
      await screen.unmount();
      host.remove();
    }
  });

  it("keeps a reader at the end as the running card settles into the outcome card", async () => {
    const host = createHost("regular");
    const screen = await render(
      <OutcomeTimeline scenario="running" density="compact" followLiveOutput />,
      { container: host },
    );
    const scroller = () => host.querySelector<HTMLElement>(".scroll-edge-fade")!;
    const distanceFromEnd = () => {
      const node = scroller();
      return node.scrollHeight - node.clientHeight - node.scrollTop;
    };
    try {
      await expect
        .poll(() => document.querySelector('[data-turn-outcome="running"]') !== null)
        .toBe(true);
      await expect.poll(distanceFromEnd).toBeLessThan(2);
      await screen.rerender(<OutcomeTimeline scenario="done" density="compact" followLiveOutput />);
      await expect.poll(() => document.querySelector('[data-turn-outcome="running"]')).toBeNull();
      await expect.poll(distanceFromEnd).toBeLessThan(2);
      expect(document.body.textContent).toContain("All checks pass.");
    } finally {
      await screen.unmount();
      host.remove();
    }
  });

  it("leaves a reader who scrolled up in place when the turn settles", async () => {
    const host = createHost("regular");
    const screen = await render(<OutcomeTimeline scenario="running" density="compact" />, {
      container: host,
    });
    try {
      await expect
        .poll(() => document.querySelector('[data-turn-outcome="running"]') !== null)
        .toBe(true);
      const scroller = host.querySelector<HTMLElement>(".scroll-edge-fade")!;
      scroller.scrollTop = 0;
      scroller.dispatchEvent(new WheelEvent("wheel", { deltaY: -400, bubbles: true }));
      await new Promise((resolve) => setTimeout(resolve, 100));
      const rowAtTop = () => {
        const box = scroller.getBoundingClientRect();
        const node = document.elementFromPoint(box.left + 40, box.top + 24);
        return node?.closest<HTMLElement>("[data-timeline-row-kind]")?.dataset.messageId ?? null;
      };
      const before = rowAtTop();
      expect(before).not.toBeNull();
      await screen.rerender(<OutcomeTimeline scenario="done" density="compact" />);
      await expect.poll(() => document.querySelector('[data-turn-outcome="running"]')).toBeNull();
      await new Promise((resolve) => setTimeout(resolve, 200));
      // Not pulled back to the end: the row the reader was looking at is still on top.
      expect(rowAtTop()).toBe(before);
    } finally {
      await screen.unmount();
      host.remove();
    }
  });

  it("marks a provider error apart from a failed command and keeps its Retry line", async () => {
    const host = createHost("regular");
    const screen = await render(<OutcomeTimeline scenario="failed" density="compact" />, {
      container: host,
    });
    try {
      await expect.poll(outcomeStates).toEqual(["passed", "checks-failed", "provider-error"]);
      const card = document.querySelector('[data-turn-outcome="provider-error"]')!;
      expect(card.textContent).toContain("Stopped: model at capacity");
      expect(card.textContent).toContain("1 file was changed before this and stays as is.");
      expect(document.querySelector("[data-turn-failure]")).not.toBeNull();
      expect(document.querySelector("[data-interrupted-turn]")).toBeNull();
    } finally {
      await screen.unmount();
      host.remove();
    }
  });

  it.each(["thinking", "full"] as const)("lists the steps openly in %s", async (density) => {
    const host = createHost("regular");
    const screen = await render(<OutcomeTimeline scenario="done" density={density} />, {
      container: host,
    });
    try {
      await expect
        .poll(() => document.querySelectorAll('[data-turn-steps-fold="open"]').length)
        .toBeGreaterThan(0);
      expect(document.querySelector('[data-turn-steps-fold="settled"]')).toBeNull();
    } finally {
      await screen.unmount();
      host.remove();
    }
  });
});

// Screenshot matrix for the runtime comparison against specs/chat-mock. Writes files only
// when VITE_OUTCOME_FIRST_SHOTS names an output directory.
const SHOTS_DIR = import.meta.env.VITE_OUTCOME_FIRST_SHOTS as string | undefined;
describe.runIf(Boolean(SHOTS_DIR))("MessagesTimeline outcome-first screenshots", () => {
  afterEach(() => {
    document.body.innerHTML = "";
    resetAppTheme();
  });

  const cases: Array<[Scenario, ChatWorkDensity, "dark" | "light", keyof typeof SIZES]> = [];
  for (const scenario of ["done", "running", "failed"] as const)
    for (const density of ["compact", "thinking", "full"] as const)
      for (const theme of ["dark", "light"] as const)
        for (const size of ["compact", "regular", "wide"] as const)
          cases.push([scenario, density, theme, size]);

  it.each(cases)("%s · %s · %s · %s", async (scenario, density, theme, size) => {
    await page.viewport(SIZES[size].width + 40, SIZES[size].height + 40);
    applyAppTheme(theme);
    const host = createHost(size);
    const screen = await render(<OutcomeTimeline scenario={scenario} density={density} />, {
      container: host,
    });
    try {
      await expect
        .poll(() => document.querySelectorAll("[data-turn-outcome]").length)
        .toBeGreaterThan(1);
      await new Promise((resolve) => setTimeout(resolve, 300));
      // The app's theme hook owns the root class; point it at this variant too.
      localStorage.setItem("spacevibe:theme", theme);
      window.dispatchEvent(new StorageEvent("storage", { key: "spacevibe:theme" }));
      applyAppTheme(theme);
      await new Promise((resolve) => setTimeout(resolve, 100));
      await page.screenshot({
        element: host,
        path: `${SHOTS_DIR}/${scenario}-${density}-${theme}-${size}.png`,
      });
    } finally {
      await screen.unmount();
      host.remove();
    }
  });
});
