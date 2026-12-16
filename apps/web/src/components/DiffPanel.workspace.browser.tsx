// FILE: DiffPanel.workspace.browser.tsx
// Purpose: Browser coverage for the workspace-layout Diff pane (right dock, dev switch on)
//          and the unchanged classic toolbar when the layout is off.
// Layer: Focused component integration tests

import "../index.css";

import { type NativeApi, type TurnId } from "@spacevibe/contracts";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { page } from "vitest/browser";
import { afterEach, expect, it, vi } from "vitest";
import { render } from "vitest-browser-react";

import { useDiffRenderModeStore } from "../diffRenderModeStore";
import { useStore } from "../store";
import { makeState, makeThread } from "../storeTestFixtures";

vi.mock("@tanstack/react-router", () => ({
  useNavigate: () => vi.fn(),
  useParams: () => null,
}));

vi.mock("../hooks/useDiffRouteSearch", () => ({
  useDiffRouteSearch: () => ({}),
}));

import DiffPanel from "./DiffPanel";

const THREAD = makeThread({});
const TWO_FILE_PATCH = [
  "diff --git a/src/alpha.ts b/src/alpha.ts",
  "--- a/src/alpha.ts",
  "+++ b/src/alpha.ts",
  "@@ -1 +1 @@",
  "-export const alpha = 1;",
  "+export const alpha = 2;",
  "diff --git a/src/beta.ts b/src/beta.ts",
  "--- a/src/beta.ts",
  "+++ b/src/beta.ts",
  "@@ -1 +1 @@",
  "-export const beta = 1;",
  "+export const beta = 2;",
  "",
].join("\n");
let screen: Awaited<ReturnType<typeof render>> | undefined;
let queryClient: QueryClient | undefined;

async function mountPanel(input: {
  patch: string;
  workspaceLayout: boolean;
  onClose?: boolean;
  hideHeader?: boolean;
  diffTurnId?: TurnId;
}) {
  vi.stubGlobal("nativeApi", {
    git: {
      listBranches: vi.fn().mockResolvedValue({ isRepo: true, branches: [] }),
      status: vi.fn().mockResolvedValue({
        branch: "main",
        hasWorkingTreeChanges: input.patch.length > 0,
        workingTree: { files: [], insertions: 0, deletions: 0 },
        hasUpstream: false,
        upstreamBranch: null,
        aheadCount: 0,
        behindCount: 0,
        pr: null,
      }),
      readWorkingTreeDiff: vi.fn().mockResolvedValue({ patch: input.patch, truncated: false }),
      workingTreeDiffStats: vi.fn().mockResolvedValue({ fileCount: input.patch ? 2 : 0 }),
      listRecentCommits: vi.fn().mockResolvedValue({ commits: [] }),
      onActionProgress: () => () => undefined,
    },
  } as unknown as NativeApi);
  useStore.setState(makeState(THREAD));
  await page.viewport(900, 700);
  queryClient = new QueryClient({
    defaultOptions: {
      queries: { retry: false, refetchOnWindowFocus: false, refetchOnReconnect: false },
    },
  });
  screen = await render(
    <QueryClientProvider client={queryClient}>
      <div style={{ width: 480, height: 640 }}>
        <DiffPanel
          threadId={THREAD.id}
          panelState={{ panel: "diff", diffTurnId: input.diffTurnId ?? null, diffFilePath: null }}
          workspaceLayout={input.workspaceLayout}
          {...(input.hideHeader ? { hideHeader: true } : {})}
          {...(input.onClose ? { onClosePanel: () => undefined } : {})}
        />
      </div>
    </QueryClientProvider>,
  );
}

afterEach(async () => {
  await screen?.unmount();
  screen = undefined;
  queryClient?.clear();
  queryClient = undefined;
  useStore.setState(useStore.getInitialState(), true);
  useDiffRenderModeStore.setState(useDiffRenderModeStore.getInitialState(), true);
  vi.unstubAllGlobals();
  localStorage.clear();
});

it("shows the two-row header without a close button and opens the file tree above the diff", async () => {
  await mountPanel({ patch: TWO_FILE_PATCH, workspaceLayout: true, onClose: true });

  const source = page.getByRole("button", { name: "Choose diff source", exact: true });
  await expect.element(source).toBeVisible();
  await expect.element(source).toHaveTextContent("Working tree");
  expect(document.querySelector('button[aria-label="Close file view"]')).toBeNull();

  await vi.waitFor(() => {
    expect(document.querySelectorAll("[data-diff-file-header]").length).toBeGreaterThan(0);
  });
  await page.getByRole("button", { name: "Show file tree", exact: true }).click();
  const tree = page.getByRole("complementary", { name: "Review files" });
  await expect.element(tree).toBeVisible();
  const treeBox = tree.element().getBoundingClientRect();
  const viewportBox = document.querySelector(".diff-panel-viewport")!.getBoundingClientRect();
  expect(treeBox.bottom).toBeLessThanOrEqual(viewportBox.top + 1);
  expect(treeBox.height).toBeLessThanOrEqual(640 * 0.45 + 1);

  await page.getByRole("button", { name: "Hide file tree", exact: true }).first().click();
  await vi.waitFor(() => {
    expect(
      document.querySelector('aside[aria-label="Review files"]')?.closest("[inert]"),
    ).not.toBeNull();
  });
});

it("offers Compare with from the empty repo view and opens the source menu", async () => {
  await mountPanel({ patch: "", workspaceLayout: true });

  await expect.element(page.getByText("No changes", { exact: true })).toBeVisible();
  await expect
    .element(page.getByText("The working tree matches the last commit.", { exact: true }))
    .toBeVisible();
  await page.getByRole("button", { name: "Compare with…", exact: true }).click();
  await expect
    .element(page.getByRole("menuitemradio", { name: "Staged", exact: true }))
    .toBeVisible();
});

it("keeps the classic toolbar and its close button when the workspace layout is off", async () => {
  await mountPanel({ patch: TWO_FILE_PATCH, workspaceLayout: false, onClose: true });

  await expect.element(page.getByRole("button", { name: "Close file view" })).toBeVisible();
  expect(document.querySelector("[data-diff-workspace-empty-state]")).toBeNull();
});

async function openViewOptions() {
  // Let the panel-opened effect (timeout 0) settle before reading state.
  await new Promise((resolve) => setTimeout(resolve, 50));
  await page.getByRole("button", { name: "Diff view options", exact: true }).click();
}

it("names each file without a file-type icon in the workspace layout (R10)", async () => {
  await mountPanel({ patch: TWO_FILE_PATCH, workspaceLayout: true });

  await vi.waitFor(() => {
    expect(document.querySelectorAll("[data-diff-file-header]").length).toBe(2);
  });
  for (const header of document.querySelectorAll("[data-diff-file-header]")) {
    // The only glyphs are the leading collapse chevron and the trailing actions menu.
    const leading = header.firstElementChild;
    expect(leading?.querySelector("svg")).not.toBeNull();
    const otherGlyphs = [...header.querySelectorAll("svg")].filter(
      (svg) => !leading?.contains(svg) && !svg.closest("[data-diff-header-menu]"),
    );
    expect(otherGlyphs).toHaveLength(0);
  }
});

it("starts without the change-marker rail in the workspace layout and turns it on from View (R12)", async () => {
  await mountPanel({ patch: TWO_FILE_PATCH, workspaceLayout: true });

  await vi.waitFor(() => {
    expect(document.querySelectorAll("[data-diff-file-header]").length).toBe(2);
  });
  await openViewOptions();
  // The rail measures itself in an animation frame; by the time the menu is open it would be there.
  expect(document.querySelector('[role="group"][aria-label="Change markers"]')).toBeNull();
  const markersSwitch = page.getByRole("menuitemcheckbox", { name: "Change markers" });
  await expect.element(markersSwitch).not.toBeChecked();
  await markersSwitch.click();
  await vi.waitFor(() => {
    expect(document.querySelector('[role="group"][aria-label="Change markers"]')).not.toBeNull();
  });
});

it("keeps the change-marker rail on by default in the classic layout", async () => {
  await mountPanel({ patch: TWO_FILE_PATCH, workspaceLayout: false });

  await vi.waitFor(() => {
    expect(document.querySelector('[role="group"][aria-label="Change markers"]')).not.toBeNull();
  });
});

it("wraps long lines by default in the workspace layout", async () => {
  await mountPanel({ patch: TWO_FILE_PATCH, workspaceLayout: true });
  await openViewOptions();
  await expect
    .element(page.getByRole("menuitemcheckbox", { name: "Wrap long lines" }))
    .toBeChecked();
});

it("takes the workspace defaults when the switch turns on under an open pane", async () => {
  await mountPanel({ patch: TWO_FILE_PATCH, workspaceLayout: false });
  await vi.waitFor(() => {
    expect(document.querySelector('[role="group"][aria-label="Change markers"]')).not.toBeNull();
  });

  await screen!.rerender(
    <QueryClientProvider client={queryClient!}>
      <div style={{ width: 480, height: 640 }}>
        <DiffPanel
          threadId={THREAD.id}
          panelState={{ panel: "diff", diffTurnId: null, diffFilePath: null }}
          workspaceLayout
        />
      </div>
    </QueryClientProvider>,
  );
  await openViewOptions();
  await expect
    .element(page.getByRole("menuitemcheckbox", { name: "Wrap long lines" }))
    .toBeChecked();
  await expect
    .element(page.getByRole("menuitemcheckbox", { name: "Change markers" }))
    .not.toBeChecked();
});

it("starts stacked without a stored mode and lets a stored per-thread mode win", async () => {
  await mountPanel({ patch: TWO_FILE_PATCH, workspaceLayout: true });
  await openViewOptions();
  await expect.element(page.getByRole("menuitemradio", { name: "Stacked" })).toBeChecked();
  await screen?.unmount();
  screen = undefined;
  queryClient?.clear();

  useDiffRenderModeStore.getState().setModeForThread(THREAD.id, "split");
  await mountPanel({ patch: TWO_FILE_PATCH, workspaceLayout: true });
  await openViewOptions();
  await expect.element(page.getByRole("menuitemradio", { name: "Split" })).toBeChecked();
});

it("shows the no-turns empty state with a way back to the working tree", async () => {
  await mountPanel({
    patch: TWO_FILE_PATCH,
    workspaceLayout: true,
    diffTurnId: "turn-missing" as TurnId,
  });

  await expect.element(page.getByText("No turn diffs are available yet.")).toBeVisible();
  await expect.element(page.getByRole("button", { name: "Show working tree" })).toBeVisible();
});

it("falls back to the classic layout when the header is hidden", async () => {
  await mountPanel({ patch: "", workspaceLayout: true, hideHeader: true });

  await expect.element(page.getByText("No changes in the selected diff source.")).toBeVisible();
  expect(document.querySelector("[data-diff-workspace-empty-state]")).toBeNull();
  expect(document.querySelector('button[aria-label="Choose diff source"]')).toBeNull();
});
