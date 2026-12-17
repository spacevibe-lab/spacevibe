// FILE: BranchToolbar.pendingProject.browser.tsx
// Purpose: With the "new-project-picker" flow a draft can hold a folder that is not a project
//          yet. The branch line may show that folder's branch, but no git command may write in it
//          (or in the draft's old project) before the first message creates the project.
// Layer: Web browser tests

import "../index.css";

import { ProjectId, ThreadId, type NativeApi } from "@spacevibe/contracts";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { page } from "vitest/browser";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { render } from "vitest-browser-react";

import { useComposerDraftStore } from "../composerDraftStore";
import { useStore } from "../store";
import type { Project } from "../types";
import BranchToolbar from "./BranchToolbar";

const REPO_A = "/work/repo-a";
const REPO_B = "/work/repo-b";
const PROJECT_A = ProjectId.makeUnsafe("project-a");
const THREAD_ID = ThreadId.makeUnsafe("thread-branch-pending");

const projectA: Project = {
  id: PROJECT_A,
  kind: "project",
  name: "repo-a",
  remoteName: "",
  folderName: "repo-a",
  localName: null,
  cwd: REPO_A,
  defaultModelSelection: null,
  expanded: true,
  spaceId: null,
  scripts: [],
};

function installGitApi() {
  const git = {
    listBranches: vi.fn(async ({ cwd }: { cwd: string }) => ({
      isRepo: true,
      hasOriginRemote: true,
      branches: [
        {
          name: cwd === REPO_B ? "trunk" : "main",
          current: true,
          isDefault: true,
          isRemote: false,
          worktreePath: null,
        },
        {
          name: "feature/x",
          current: false,
          isDefault: false,
          isRemote: false,
          worktreePath: null,
        },
      ],
    })),
    status: vi.fn(async ({ cwd }: { cwd: string }) => ({
      isRepo: true,
      hasOriginRemote: true,
      isDefaultBranch: true,
      branch: cwd === REPO_B ? "trunk" : "main",
      hasWorkingTreeChanges: true,
      workingTree: {
        files: [{ path: "a.ts", insertions: 1, deletions: 0 }],
        insertions: 1,
        deletions: 0,
      },
      hasUpstream: false,
      aheadCount: 0,
      behindCount: 0,
      pr: null,
    })),
    checkout: vi.fn(async () => ({})),
    createBranch: vi.fn(async () => ({})),
    stashAndCheckout: vi.fn(async () => ({})),
    stashInfo: vi.fn(async () => ({})),
    stashDrop: vi.fn(async () => ({})),
    removeIndexLock: vi.fn(async () => ({})),
  };
  Object.defineProperty(window, "nativeApi", {
    configurable: true,
    value: { git } as unknown as NativeApi,
  });
  return git;
}

async function mountToolbar() {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={queryClient}>
      <BranchToolbar
        threadId={THREAD_ID}
        onEnvModeChange={vi.fn()}
        envLocked={false}
        threadDetailReady
      />
    </QueryClientProvider>,
  );
}

describe("BranchToolbar while the draft's folder is not a project yet", () => {
  beforeEach(async () => {
    await page.viewport(1100, 800);
    useStore.setState({ ...useStore.getInitialState(), projects: [projectA] });
    useComposerDraftStore.setState(useComposerDraftStore.getInitialState(), true);
    useComposerDraftStore.getState().setProjectDraftThreadId(PROJECT_A, THREAD_ID);
  });

  afterEach(() => {
    Reflect.deleteProperty(window, "nativeApi");
    vi.restoreAllMocks();
    useStore.setState(useStore.getInitialState(), true);
    useComposerDraftStore.setState(useComposerDraftStore.getInitialState(), true);
  });

  it("shows the folder's branch read-only, explains why, and can write no git command", async () => {
    const git = installGitApi();
    useComposerDraftStore
      .getState()
      .setDraftPendingProject(THREAD_ID, { root: REPO_B, createFolder: false });
    const screen = await mountToolbar();
    try {
      const readonly = page.getByTestId("branch-selector-readonly");
      await expect.element(readonly).toHaveTextContent("trunk");
      await expect
        .element(readonly)
        .toHaveAttribute("title", "Choose a branch after your first message creates the project.");
      // It reads the picked folder, never the draft's old project.
      expect(git.listBranches).toHaveBeenCalledWith({ cwd: REPO_B });
      expect(git.listBranches).not.toHaveBeenCalledWith({ cwd: REPO_A });

      // Nothing to open: no branch menu, no create-branch entry.
      await readonly.click();
      expect(page.getByPlaceholder("Search branches").elements()).toHaveLength(0);
      expect(page.getByText("Create and checkout new branch").elements()).toHaveLength(0);

      expect(git.checkout).not.toHaveBeenCalled();
      expect(git.createBranch).not.toHaveBeenCalled();
      expect(git.stashAndCheckout).not.toHaveBeenCalled();
      expect(git.stashDrop).not.toHaveBeenCalled();
      expect(git.removeIndexLock).not.toHaveBeenCalled();
    } finally {
      await screen.unmount();
    }
  });

  it("lists New worktree as off with the reason", async () => {
    installGitApi();
    useComposerDraftStore
      .getState()
      .setDraftPendingProject(THREAD_ID, { root: REPO_B, createFolder: false });
    const screen = await mountToolbar();
    try {
      await page
        .getByRole("button", { name: /Local|This computer|Work/i })
        .first()
        .click();
      const item = page.getByRole("menuitem", { name: /New worktree/ });
      await expect.element(item).toHaveAttribute("aria-disabled", "true");
      await expect
        .element(item)
        .toHaveAttribute(
          "title",
          "A worktree needs the project, so it opens after your first message.",
        );
    } finally {
      await screen.unmount();
    }
  });

  it("keeps the normal branch picker for a draft without a pending folder", async () => {
    installGitApi();
    const screen = await mountToolbar();
    try {
      await expect.element(page.getByText("main")).toBeVisible();
      expect(page.getByTestId("branch-selector-readonly").elements()).toHaveLength(0);
    } finally {
      await screen.unmount();
    }
  });
});
