import "../index.css";

import { ProjectId, ThreadId } from "@spacevibe/contracts";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { ComponentProps } from "react";
import { page } from "vitest/browser";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { render } from "vitest-browser-react";

import { ProjectPicker } from "./chat/ProjectPicker";
import { useSpacesUiStore } from "../spacesUiStore";
import { useStore } from "../store";
import { initialState } from "../storeState";
import type { Project, SidebarThreadSummary } from "../types";
import { useWorkspacePathsStore } from "../workspacePathsStore";

const PROJECT_ID = ProjectId.makeUnsafe("project-picker-spacevibe");
const PROJECT_ROOT = "/Users/tester/projects/spacevibe";
const SELECTED_WORKTREE = "/Users/tester/worktrees/selected/spacevibe";

const project: Project = {
  id: PROJECT_ID,
  kind: "project",
  name: "spacevibe",
  remoteName: "spacevibe",
  folderName: "spacevibe",
  localName: null,
  cwd: PROJECT_ROOT,
  defaultModelSelection: null,
  expanded: true,
  spaceId: null,
  scripts: [],
};

function worktreeThread(id: string, worktreePath: string): SidebarThreadSummary {
  return {
    id: ThreadId.makeUnsafe(id),
    projectId: PROJECT_ID,
    title: "Work on spacevibe",
    modelSelection: { provider: "codex", model: "gpt-5.4" },
    interactionMode: "default",
    envMode: "worktree",
    branch: `feature/${id}`,
    worktreePath,
    session: null,
    createdAt: "2026-10-02T10:00:00.000Z",
    archivedAt: null,
    latestTurn: null,
    latestUserMessageAt: null,
    hasPendingApprovals: false,
    hasPendingUserInput: false,
    pendingBackgroundWorkCount: 0,
    hasActionableProposedPlan: false,
    hasLiveTailWork: false,
  };
}

function setThreads(threads: SidebarThreadSummary[]) {
  useStore.setState({
    threadIds: threads.map((thread) => thread.id),
    sidebarThreadSummaryById: Object.fromEntries(threads.map((thread) => [thread.id, thread])),
  });
}

const clients: QueryClient[] = [];

beforeEach(() => {
  useStore.setState({ ...initialState, projects: [project], threadsHydrated: true });
  useSpacesUiStore.setState({ activeSpaceId: null });
  // Home-directory discovery is independent of the registered-project list.
  useWorkspacePathsStore.setState({ homeDir: null });
});

afterEach(() => {
  for (const client of clients.splice(0)) client.clear();
  useStore.setState(initialState);
});

async function mountPicker(props: ComponentProps<typeof ProjectPicker> = {}) {
  const client = new QueryClient({
    defaultOptions: { queries: { enabled: false, retry: false } },
  });
  clients.push(client);
  return render(
    <QueryClientProvider client={client}>
      <ProjectPicker {...props} />
    </QueryClientProvider>,
  );
}

describe("ProjectPicker workspace choices", () => {
  it("lists a registered project once despite its active thread worktrees", async () => {
    setThreads([
      worktreeThread("first", "/Users/tester/worktrees/first/spacevibe"),
      worktreeThread("second", "/Users/tester/worktrees/second/spacevibe"),
      worktreeThread("third", "/Users/tester/worktrees/third/spacevibe"),
    ]);
    const onSelectProject = vi.fn();
    const onSelectWorkspaceRoot = vi.fn();
    const screen = await mountPicker({ onSelectProject, onSelectWorkspaceRoot });

    try {
      await page.getByTestId("workspace-picker-trigger").click();
      await expect.element(page.getByTestId("new-project-search")).toBeVisible();
      expect(page.getByTestId("new-project-row").elements()).toHaveLength(1);

      await page.getByTestId("new-project-row").click();
      expect(onSelectProject).toHaveBeenCalledExactlyOnceWith(PROJECT_ID);
      expect(onSelectWorkspaceRoot).not.toHaveBeenCalled();
    } finally {
      await screen.unmount();
    }
  });

  const dotProjectId = ProjectId.makeUnsafe("project-picker-hermes");
  function addDotProject() {
    useStore.setState({
      projects: [
        project,
        {
          ...project,
          id: dotProjectId,
          name: ".hermes",
          remoteName: ".hermes",
          folderName: ".hermes",
          cwd: "/Users/tester/.hermes",
        },
      ],
    });
  }

  it("lists a registered dot-folder project in the chat workspace picker", async () => {
    addDotProject();
    const onSelectProject = vi.fn();
    const onSelectWorkspaceRoot = vi.fn();
    const screen = await mountPicker({ onSelectProject, onSelectWorkspaceRoot });

    try {
      await page.getByTestId("workspace-picker-trigger").click();
      await page.getByTestId("new-project-row").filter({ hasText: ".hermes" }).click();
      expect(onSelectProject).toHaveBeenCalledExactlyOnceWith(dotProjectId);
      expect(onSelectWorkspaceRoot).not.toHaveBeenCalled();
    } finally {
      await screen.unmount();
    }
  });

  it("lists and selects a registered project whose folder starts with a dot", async () => {
    addDotProject();
    const onSelectProject = vi.fn();
    const screen = await mountPicker({
      selectionMode: "project",
      selectedProjectId: dotProjectId,
      onSelectProject,
    });

    try {
      await expect.element(page.getByTestId("project-picker-trigger")).toHaveTextContent(".hermes");
      await page.getByTestId("project-picker-trigger").click();
      await page.getByTestId("new-project-row").filter({ hasText: ".hermes" }).click();
      expect(onSelectProject).toHaveBeenCalledExactlyOnceWith(dotProjectId);
    } finally {
      await screen.unmount();
    }
  });

  it("does not add a project choice when a thread creates another worktree", async () => {
    const screen = await mountPicker();

    try {
      await page.getByTestId("workspace-picker-trigger").click();
      await expect.element(page.getByTestId("new-project-search")).toBeVisible();
      expect(page.getByTestId("new-project-row").elements()).toHaveLength(1);

      setThreads([worktreeThread("new-worktree", "/Users/tester/worktrees/new/spacevibe")]);
      // Reopen after the store update so the assertion observes the updated choices.
      await page.getByTestId("workspace-picker-trigger").click();
      await expect.element(page.getByTestId("new-project-search")).not.toBeInTheDocument();
      await page.getByTestId("workspace-picker-trigger").click();
      await expect.element(page.getByTestId("new-project-search")).toBeVisible();
      expect(page.getByTestId("new-project-row").elements()).toHaveLength(1);
    } finally {
      await screen.unmount();
    }
  });

  it("shows the selected worktree by its folder name, lists no thread worktrees, and still takes a typed path", async () => {
    setThreads([
      worktreeThread("selected", SELECTED_WORKTREE),
      worktreeThread("other", "/Users/tester/worktrees/other/spacevibe"),
    ]);
    const restoreApi = installBrowseApi({
      parentPath: "/Users/tester/worktrees/selected/",
      entries: [{ name: "spacevibe", fullPath: SELECTED_WORKTREE }],
    });
    const onSelectProject = vi.fn();
    const onSelectWorkspaceRoot = vi.fn();
    const screen = await mountPicker({
      selectedWorkspaceRoot: SELECTED_WORKTREE,
      onSelectProject,
      onSelectWorkspaceRoot,
    });

    try {
      await expect
        .element(page.getByTestId("workspace-picker-trigger"))
        .toHaveTextContent("spacevibe");
      await page.getByTestId("workspace-picker-trigger").click();
      expect(page.getByTestId("new-project-row").elements()).toHaveLength(1);

      // A raw workspace stays selectable by its exact path, as a workspace root, not a project.
      await page.getByTestId("new-project-search").fill(SELECTED_WORKTREE);
      await page.getByTestId("new-project-use-typed").click();
      expect(onSelectWorkspaceRoot).toHaveBeenCalledExactlyOnceWith(SELECTED_WORKTREE);
      expect(onSelectProject).not.toHaveBeenCalled();
    } finally {
      await screen.unmount();
      restoreApi();
    }
  });
});

function installBrowseApi(result: {
  parentPath: string;
  entries: { name: string; fullPath: string }[];
}) {
  const previous = Object.getOwnPropertyDescriptor(window, "nativeApi");
  Object.defineProperty(window, "nativeApi", {
    configurable: true,
    value: {
      filesystem: { browse: async () => result },
      dialogs: { pickFolder: async () => null },
    },
  });
  return () => {
    if (previous) Object.defineProperty(window, "nativeApi", previous);
    else Reflect.deleteProperty(window, "nativeApi");
  };
}
