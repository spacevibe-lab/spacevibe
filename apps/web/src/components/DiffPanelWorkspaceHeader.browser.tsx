import "../index.css";

import { TurnId } from "@spacevibe/contracts";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { expect, it, vi } from "vitest";
import { page } from "vitest/browser";
import { render } from "vitest-browser-react";

import { gitQueryKeys } from "../lib/gitReactQuery";
import type { TurnDiffSummary } from "../types";
import {
  DiffPanelWorkspaceHeader,
  type DiffPanelWorkspaceHeaderProps,
} from "./DiffPanelWorkspaceHeader";

const noop = () => {};

const TURN_ONE = TurnId.makeUnsafe("turn-1");
const TURN_TWO = TurnId.makeUnsafe("turn-2");

function turnSummary(turnId: TurnId, checkpointTurnCount: number): TurnDiffSummary {
  return {
    turnId,
    completedAt: "2026-12-15T10:00:00.000Z",
    status: "ready",
    checkpointTurnCount,
    checkpointRef: `ref-${checkpointTurnCount}`,
    files: [],
  } as unknown as TurnDiffSummary;
}

function fixtureFile(name: string) {
  return { name, prevName: undefined, type: "change", hunks: [] } as never;
}

function buildClient() {
  const client = new QueryClient();
  client.setQueryData(gitQueryKeys.branches("/fixture"), {
    isRepo: true,
    hasOriginRemote: true,
    branches: [
      {
        name: "feature/work",
        current: true,
        isDefault: false,
        isRemote: false,
        worktreePath: null,
      },
    ],
  });
  client.setQueryData(gitQueryKeys.status("/fixture"), {
    branch: "feature/work",
    hasWorkingTreeChanges: true,
    workingTree: { files: [], insertions: 3, deletions: 1 },
    hasUpstream: true,
    upstreamBranch: "origin/feature/work",
    aheadCount: 0,
    behindCount: 0,
    pr: null,
  });
  return client;
}

function baseProps(
  overrides: Partial<DiffPanelWorkspaceHeaderProps> = {},
): DiffPanelWorkspaceHeaderProps {
  return {
    activeCwd: "/fixture",
    activeThreadId: null,
    viewSource: { kind: "repo", scope: "workingTree" },
    turnScopeIntent: "all",
    scopeFileCounts: { workingTree: 2 },
    activeStats: { additions: 3, deletions: 1 },
    orderedTurnDiffSummaries: [turnSummary(TURN_TWO, 2), turnSummary(TURN_ONE, 1)],
    inferredCheckpointTurnCountByTurnId: {},
    selectedTurnId: null,
    timestampFormat: "locale",
    renderableFiles: [fixtureFile("a.ts"), fixtureFile("b.ts")],
    selectedFilePath: null,
    fileTreeOpen: false,
    resolvedTheme: "light",
    diffRenderMode: "stacked",
    diffWordWrap: true,
    diffIgnoreWhitespace: false,
    diffCopyText: null,
    diffCopyLabel: "Copy diff",
    reloading: false,
    allFilesCollapsed: false,
    changeMarkersEnabled: false,
    compareRef: null,
    changeNavigation: {
      canGoToPrevious: false,
      canGoToNext: true,
      previousShortcutLabel: null,
      nextShortcutLabel: null,
      onGoToPrevious: noop,
      onGoToNext: noop,
    },
    onChangeMarkersEnabledChange: noop,
    onSelectRepoScope: noop,
    onSelectCompareRef: noop,
    onSelectAllTurns: noop,
    onSelectLastTurn: noop,
    onSelectTurn: noop,
    onSelectFile: noop,
    onToggleFileTree: noop,
    onDiffRenderModeChange: noop,
    onDiffWordWrapChange: noop,
    onDiffIgnoreWhitespaceChange: noop,
    onCopyDiff: noop,
    onReload: noop,
    onToggleCollapseAll: noop,
    ...overrides,
  };
}

async function mountHeader(overrides: Partial<DiffPanelWorkspaceHeaderProps> = {}) {
  await page.viewport(1280, 800);
  return render(
    <QueryClientProvider client={buildClient()}>
      <div style={{ width: 404 }}>
        <DiffPanelWorkspaceHeader {...baseProps(overrides)} />
      </div>
    </QueryClientProvider>,
  );
}

it("renders both rows with the source, counts and review tools, and no close button", async () => {
  const onReload = vi.fn();
  const mounted = await mountHeader({ onReload });
  await expect
    .element(page.getByRole("button", { name: "Choose diff source" }))
    .toHaveTextContent("Working tree");
  await expect.element(page.getByText("2 files")).toBeVisible();
  await expect.element(page.getByText("+3")).toBeVisible();
  await expect.element(page.getByText("−1")).toBeVisible();
  await expect.element(page.getByRole("button", { name: "Previous change" })).toBeDisabled();
  await expect.element(page.getByRole("button", { name: "Next change" })).toBeEnabled();
  await expect.element(page.getByRole("button", { name: "Jump to file" })).toBeVisible();
  await expect.element(page.getByRole("button", { name: "Diff view options" })).toBeVisible();
  expect(page.getByRole("button", { name: "Close file view" }).elements()).toHaveLength(0);
  await page.getByRole("button", { name: "Reload diff" }).click();
  expect(onReload).toHaveBeenCalledOnce();
  await mounted.unmount();
});

it("uses the singular for one file", async () => {
  const mounted = await mountHeader({ renderableFiles: [fixtureFile("a.ts")] });
  await expect.element(page.getByText("1 file", { exact: true })).toBeVisible();
  await mounted.unmount();
});

it("names a selected turn on the source button", async () => {
  const mounted = await mountHeader({
    viewSource: { kind: "turn", turnId: TURN_ONE },
    selectedTurnId: TURN_ONE,
  });
  await expect
    .element(page.getByRole("button", { name: "Choose diff source" }))
    .toHaveTextContent("Turn 1");
  await mounted.unmount();
});

it("reports the file tree toggle pressed state", async () => {
  const mounted = await mountHeader({ fileTreeOpen: true });
  await expect
    .element(page.getByRole("button", { name: "Hide file tree" }))
    .toHaveAttribute("aria-pressed", "true");
  await mounted.unmount();
});

it("merges changes, turns and compare into one menu and selects a turn", async () => {
  const onSelectTurn = vi.fn();
  const mounted = await mountHeader({ onSelectTurn });
  await page.getByRole("button", { name: "Choose diff source" }).click();
  await expect.element(page.getByText("Changes", { exact: true })).toBeVisible();
  await expect.element(page.getByText("Turns", { exact: true })).toBeVisible();
  await expect.element(page.getByText("Compare with", { exact: true })).toBeVisible();
  await expect.element(page.getByRole("menuitemradio", { name: "All turns" })).toBeVisible();
  await page.getByRole("menuitemradio", { name: /Turn 2/ }).click();
  expect(onSelectTurn).toHaveBeenCalledWith(TURN_TWO);
  await mounted.unmount();
});
