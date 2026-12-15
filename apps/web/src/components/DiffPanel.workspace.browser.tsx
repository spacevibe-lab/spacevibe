// FILE: DiffPanel.workspace.browser.tsx
// Purpose: Browser coverage for the workspace-layout Diff pane (right dock, dev switch on)
//          and the unchanged classic toolbar when the layout is off.
// Layer: Focused component integration tests

import "../index.css";

import { type NativeApi } from "@spacevibe/contracts";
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
const initialStore = useStore.getState();
let screen: Awaited<ReturnType<typeof render>> | undefined;
let queryClient: QueryClient | undefined;

async function mountPanel(input: { patch: string; workspaceLayout: boolean; onClose?: boolean }) {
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
          panelState={{ panel: "diff", diffTurnId: null, diffFilePath: null }}
          workspaceLayout={input.workspaceLayout}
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
  useStore.setState(initialStore);
  useDiffRenderModeStore.setState({ modeByThreadId: {} });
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
