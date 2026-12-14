// FILE: SidebarThreadRowContent.browser.tsx
// Purpose: Characterizes the shared Sidebar thread-row identity and status presentation.
// Layer: Browser UI test

import "../index.css";

import { ProjectId, ThreadId } from "@spacevibe/contracts";
import { afterEach, describe, expect, it } from "vitest";
import { render } from "vitest-browser-react";

import { useComposerDraftStore } from "../composerDraftStore";
import { DEFAULT_INTERACTION_MODE, type SidebarThreadSummary } from "../types";
import { type ThreadStatusPill } from "./Sidebar.logic";
import { SidebarStatusShapeGlyph } from "./SidebarStatusTrailingGlyph";
import { SidebarThreadRowContent, SidebarThreadRowTwoLineContent } from "./SidebarThreadRowContent";

function makeThread(overrides: Partial<SidebarThreadSummary> = {}): SidebarThreadSummary {
  return {
    id: ThreadId.makeUnsafe("thread-row-content"),
    projectId: ProjectId.makeUnsafe("project-row-content"),
    title: "Shared thread row",
    modelSelection: { provider: "codex", model: "gpt-5.4" },
    interactionMode: DEFAULT_INTERACTION_MODE,
    branch: null,
    worktreePath: null,
    session: null,
    createdAt: "2026-07-19T12:00:00.000Z",
    latestTurn: null,
    latestUserMessageAt: null,
    hasPendingApprovals: false,
    hasPendingUserInput: false,
    hasActionableProposedPlan: false,
    hasLiveTailWork: false,
    pendingBackgroundWorkCount: 0,
    ...overrides,
  };
}

describe("SidebarThreadRowContent", () => {
  afterEach(() => {
    document.body.innerHTML = "";
  });

  it("preserves the pinned title, pending state, terminal count, and suffix", async () => {
    const thread = makeThread();
    const screen = await render(
      <SidebarThreadRowContent
        thread={thread}
        terminalEntryPoint={false}
        terminalStatus={null}
        terminalCount={2}
        isActive
        variant="pinned"
        pendingStatusColorClass="text-amber-600"
        suffix={<span>Project Alpha</span>}
      />,
    );

    await expect
      .element(screen.getByTestId(`thread-title-${thread.id}`))
      .toHaveTextContent("Shared thread row");
    await expect.element(screen.getByLabelText("Pending approval")).toHaveTextContent("Pending");
    await expect.element(screen.getByLabelText("2 terminals open")).toBeVisible();
    await expect.element(screen.getByText("Project Alpha")).toBeVisible();
  });
});

function statusPill(label: ThreadStatusPill["label"]): ThreadStatusPill {
  return { label, colorClass: "", dotClass: "", pulse: false };
}

describe("SidebarThreadRowTwoLineContent", () => {
  afterEach(() => {
    useComposerDraftStore.setState(useComposerDraftStore.getInitialState(), true);
    document.body.innerHTML = "";
  });

  it("keeps the agent logo in its own colours on line 2 (D26)", async () => {
    const thread = makeThread({
      branch: "fix/reconnect",
      modelSelection: { provider: "claudeAgent", model: "claude-sonnet-4-5" },
    });
    const screen = await render(
      <div style={{ width: 224 }}>
        <SidebarThreadRowTwoLineContent
          thread={thread}
          terminalEntryPoint={false}
          terminalStatus={null}
          terminalCount={0}
          isActive={false}
          contextLabel={thread.branch}
        />
      </div>,
    );
    try {
      await expect.element(screen.getByText("fix/reconnect")).toBeVisible();
      const logo = screen.container.querySelector("svg");
      expect(logo).not.toBeNull();
      for (
        let node: Element | null = logo;
        node && node !== screen.container;
        node = node.parentElement
      ) {
        expect(getComputedStyle(node).filter).toBe("none");
      }
      const muted = getComputedStyle(screen.getByText("fix/reconnect").element()).color;
      expect(getComputedStyle(logo!).color).not.toBe(muted);
    } finally {
      await screen.unmount();
    }
  });

  it("draws the unsent-draft pencil in the muted colour, not orange (D59)", async () => {
    const thread = makeThread();
    useComposerDraftStore.getState().setPrompt(thread.id, "half-written prompt");
    const screen = await render(
      <div style={{ width: 224 }}>
        <SidebarThreadRowTwoLineContent
          thread={thread}
          terminalEntryPoint={false}
          terminalStatus={null}
          terminalCount={0}
          isActive={false}
        />
        <span data-testid="muted-reference" className="text-muted-foreground" />
      </div>,
    );
    try {
      const pencil = screen.getByRole("img", { name: "Unsent draft" });
      await expect.element(pencil).toBeVisible();
      const reference = screen.getByTestId("muted-reference").element();
      expect(getComputedStyle(pencil.element()).color).toBe(getComputedStyle(reference).color);
    } finally {
      await screen.unmount();
    }
  });

  it("puts the title and status on line 1 and the logo, branch and chips on line 2", async () => {
    const thread = makeThread({ branch: "fix/reconnect" });
    const screen = await render(
      <div style={{ width: 224 }}>
        <SidebarThreadRowTwoLineContent
          thread={thread}
          terminalEntryPoint={false}
          terminalStatus={null}
          terminalCount={0}
          isActive={false}
          statusSlot={<SidebarStatusShapeGlyph status={statusPill("Pending Approval")} />}
          contextLabel={thread.branch}
          chips={<span data-testid="row-chip">PR</span>}
        />
      </div>,
    );
    try {
      const title = screen.getByText("Shared thread row");
      const branch = screen.getByText("fix/reconnect");
      const status = screen.getByRole("img", { name: "Pending approval" });
      await expect.element(title).toBeVisible();
      await expect.element(branch).toBeVisible();
      await expect.element(status).toBeVisible();
      const titleBox = title.element().getBoundingClientRect();
      const branchBox = branch.element().getBoundingClientRect();
      const statusBox = status.element().getBoundingClientRect();
      const chipBox = screen.getByTestId("row-chip").element().getBoundingClientRect();
      expect(branchBox.top).toBeGreaterThanOrEqual(titleBox.bottom - 1);
      expect(
        Math.abs(statusBox.top + statusBox.height / 2 - (titleBox.top + titleBox.height / 2)),
      ).toBeLessThan(2);
      expect(chipBox.left).toBeGreaterThan(branchBox.left);
      expect(statusBox.width).toBe(12);
    } finally {
      await screen.unmount();
    }
  });

  it("truncates a long branch before the chips", async () => {
    const thread = makeThread({ branch: "refactor/request-context-and-a-very-long-branch-name" });
    const screen = await render(
      <div style={{ width: 200 }}>
        <SidebarThreadRowTwoLineContent
          thread={thread}
          terminalEntryPoint={false}
          terminalStatus={null}
          terminalCount={0}
          isActive={false}
          contextLabel={thread.branch}
          chips={<span data-testid="row-chip" className="inline-block w-4 shrink-0" />}
        />
      </div>,
    );
    try {
      const branch = screen.getByText(thread.branch!).element() as HTMLElement;
      const chip = screen.getByTestId("row-chip").element().getBoundingClientRect();
      expect(branch.scrollWidth).toBeGreaterThan(branch.clientWidth);
      expect(chip.width).toBe(16);
      expect(chip.right).toBeLessThanOrEqual(200);
    } finally {
      await screen.unmount();
    }
  });
});

describe("SidebarStatusShapeGlyph", () => {
  afterEach(() => {
    document.body.innerHTML = "";
  });

  it("names every state and draws a distinct shape for each one", async () => {
    const labels: Array<[ThreadStatusPill["label"], string]> = [
      ["Pending Approval", "Pending approval"],
      ["Awaiting Input", "Awaiting input"],
      ["Plan Ready", "Plan ready"],
      ["Reminder", "Reminder"],
      ["Working", "Working"],
      ["In Background", "In background"],
      ["Completed", "Completed"],
    ];
    const screen = await render(
      <div>
        {labels.map(([label]) => (
          <SidebarStatusShapeGlyph key={label} status={statusPill(label)} />
        ))}
      </div>,
    );
    try {
      const shapes = new Set<string>();
      for (const [, name] of labels) {
        const glyph = screen.getByRole("img", { name });
        await expect.element(glyph).toBeVisible();
        expect(glyph.element().getAttribute("title")).toBe(
          glyph.element().getAttribute("aria-label"),
        );
        shapes.add(
          glyph
            .element()
            .querySelector("svg")!
            .innerHTML.replace(/class="[^"]*"/g, ""),
        );
      }
      expect(shapes.size).toBe(labels.length);
    } finally {
      await screen.unmount();
    }
  });
});
