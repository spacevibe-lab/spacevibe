// FILE: NewProjectPicker.remote.browser.tsx
// Purpose: Browser tests for adding a project on another computer from the New project picker: the
//          computer menu, browsing that computer's folders, creating and cloning there at once,
//          with the strip's progress and Cancel, then the Space and the navigation into it.
// Layer: Web browser tests

import "../../index.css";

import {
  type FilesystemBrowseResult,
  ProjectId,
  SpaceId,
  type NativeApi,
} from "@spacevibe/contracts";
import { page, userEvent } from "vitest/browser";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { render } from "vitest-browser-react";

vi.mock("../../appNavigation", async (importOriginal) => {
  const [original, { createMemoryHistory }] = await Promise.all([
    importOriginal<typeof import("../../appNavigation")>(),
    import("@tanstack/react-router"),
  ]);
  return { ...original, appHistory: createMemoryHistory({ initialEntries: ["/"] }) };
});

vi.mock("../../lib/hosts/executionContext", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../../lib/hosts/executionContext")>()),
  readExecutionContext: () => ({
    controller: { environmentId: "local", capabilities: { remoteConnections: true } },
    execution: { environmentId: "local", capabilities: { remoteConnections: true } },
    remote: null,
  }),
}));

import { appHistory } from "../../appNavigation";
import type { WorkspaceNavigation } from "../../lib/hosts/workspaceFrame";
import {
  addWorkspaceSession,
  removeWorkspaceSession,
  updateWorkspaceSession,
} from "../../lib/hosts/workspaceSessions";
import { cancelRemoteClone, isRemoteCloneRunning } from "../../lib/remoteProjectClone";
import { toastManager } from "../ui/toast";
import { useRemoteProjectSpacesStore } from "../../remoteProjectSpacesStore";
import { useStore } from "../../store";
import { initialState } from "../../storeState";
import { useWorkspacePathsStore } from "../../workspacePathsStore";
import { ProjectPicker } from "./ProjectPicker";

const HOME = "/Users/tester";
const SPACE_ID = SpaceId.makeUnsafe("space-remote-tests");
const PROJECT_ID = ProjectId.makeUnsafe("remote-created-project");
const COMPUTER_ID = "build-computer";

function addComputer(navigation: Partial<WorkspaceNavigation> | null) {
  addWorkspaceSession({
    hostId: "build-host",
    hostName: "Build computer",
    wsPath: "/ws/remote/build-host",
    executionScope: {
      environmentId: COMPUTER_ID,
      accountAuthority: "https://account.example",
      userId: "alice",
      organizationId: "org",
      channel: "dev",
    },
  });
  updateWorkspaceSession(COMPUTER_ID, {
    navigation: navigation
      ? ({
          browseFolders: async () => ({ parentPath: "/remote", entries: [] }),
          createProject: vi.fn(),
          navigate: vi.fn(),
          newChat: vi.fn(),
          createChat: vi.fn(),
          openTerminal: vi.fn(),
          openProject: vi.fn(),
          recover: vi.fn(),
          ...navigation,
        } as WorkspaceNavigation)
      : undefined,
    summary: { state: navigation ? "open" : "connecting", path: "/", projects: [], threads: [] },
  });
}

function flow(overrides: Record<string, unknown> = {}) {
  return {
    pendingProject: null,
    onPickPendingProject: vi.fn(),
    onClearPendingProject: vi.fn(),
    onAddPendingWithoutChat: vi.fn(async () => undefined),
    suggestions: [],
    resolveSpaceId: () => SPACE_ID,
    requestedComputer: { id: 1, computerId: COMPUTER_ID },
    ...overrides,
  };
}

function remoteBrowse(entries: FilesystemBrowseResult["entries"]) {
  return vi.fn(async (): Promise<FilesystemBrowseResult> => ({ parentPath: "/remote", entries }));
}

beforeEach(async () => {
  await page.viewport(1100, 800);
  useStore.setState({ ...initialState, projects: [], threadsHydrated: true });
  useWorkspacePathsStore.setState({ homeDir: HOME });
  Object.defineProperty(window, "nativeApi", {
    configurable: true,
    value: {
      projects: { provisionFromGitHub: vi.fn(async () => ({})) },
      filesystem: { browse: vi.fn(async () => ({ parentPath: HOME, entries: [] })) },
      dialogs: { pickFolder: vi.fn(async () => null) },
    } as unknown as NativeApi,
  });
});

afterEach(async () => {
  // The clone run is owned outside the component, so a test must end it.
  cancelRemoteClone();
  await vi.waitFor(() => expect(isRemoteCloneRunning()).toBe(false));
  removeWorkspaceSession("build-host");
  sessionStorage.clear();
  useRemoteProjectSpacesStore.setState({ spaceByCheckout: {} });
  appHistory.replace("/");
  Reflect.deleteProperty(window, "nativeApi");
  vi.restoreAllMocks();
  useStore.setState(initialState);
});

describe("adding a project on another computer", () => {
  it("lists that computer's folders; picking one creates the project there, files the Space and opens it", async () => {
    const createProject = vi.fn<WorkspaceNavigation["createProject"]>(async () => ({
      projectId: PROJECT_ID,
      path: "/remote-chat",
    }));
    const browseFolders = remoteBrowse([{ name: "ledger", fullPath: "/remote/ledger" }]);
    addComputer({ createProject, browseFolders });
    const onCreateProjectFromPath = vi.fn();
    const screen = await render(
      <ProjectPicker newProjectFlow={flow()} onCreateProjectFromPath={onCreateProjectFromPath} />,
    );
    try {
      await page.getByTestId("workspace-picker-trigger").click();
      await expect
        .element(page.getByTestId("new-project-computer"))
        .toHaveTextContent("Build computer");
      // Its own folders, never this computer's projects or history.
      await expect.element(page.getByText("ledger")).toBeVisible();
      expect(page.getByText("Your projects").elements()).toHaveLength(0);
      expect(page.getByTestId("new-project-add-without-chat").elements()).toHaveLength(0);

      await page.getByRole("option", { name: /ledger/ }).click();
      await expect.poll(() => createProject.mock.calls.length).toBe(1);
      expect(createProject).toHaveBeenCalledExactlyOnceWith({
        name: "ledger",
        workspaceRoot: "/remote/ledger",
        additionalFolders: [],
        createIfMissing: false,
      });
      expect(Object.values(useRemoteProjectSpacesStore.getState().spaceByCheckout)).toContain(
        SPACE_ID,
      );
      await expect
        .poll(() => appHistory.location.href)
        .toBe(`/remote?environment=${COMPUTER_ID}&path=%2Fremote-chat`);
      expect(onCreateProjectFromPath).not.toHaveBeenCalled();
    } finally {
      await screen.unmount();
    }
  });

  it("the computer menu switches the field to that computer", async () => {
    const browseFolders = remoteBrowse([{ name: "ledger", fullPath: "/remote/ledger" }]);
    addComputer({ browseFolders });
    const screen = await render(
      <ProjectPicker newProjectFlow={flow({ requestedComputer: null })} />,
    );
    try {
      await page.getByTestId("workspace-picker-trigger").click();
      await expect
        .element(page.getByTestId("new-project-computer"))
        .toHaveTextContent("This computer");
      await page.getByTestId("new-project-computer").getByRole("button").click();
      await page.getByRole("menuitem", { name: /Build computer/ }).click();
      await expect
        .element(page.getByTestId("new-project-computer"))
        .toHaveTextContent("Build computer");
      await expect.element(page.getByText("ledger")).toBeVisible();
      expect(browseFolders).toHaveBeenCalled();
    } finally {
      await screen.unmount();
    }
  });

  it("a typed path that does not exist is created there, from the create row", async () => {
    const createProject = vi.fn<WorkspaceNavigation["createProject"]>(async () => ({
      projectId: PROJECT_ID,
      path: "/remote-chat",
    }));
    addComputer({ createProject, browseFolders: remoteBrowse([]) });
    const screen = await render(<ProjectPicker newProjectFlow={flow()} />);
    try {
      await page.getByTestId("workspace-picker-trigger").click();
      await page.getByTestId("new-project-search").fill("/remote/brand-new");
      await page.getByTestId("new-project-create-folder").click();
      await expect.poll(() => createProject.mock.calls.length).toBe(1);
      expect(createProject.mock.calls[0]?.[0]).toMatchObject({
        workspaceRoot: "/remote/brand-new",
        createIfMissing: true,
      });
    } finally {
      await screen.unmount();
    }
  });

  it("a refused create keeps the picker open with the reason", async () => {
    const createProject = vi.fn<WorkspaceNavigation["createProject"]>(async () => {
      throw new Error("That folder is not allowed on Build computer");
    });
    addComputer({
      createProject,
      browseFolders: remoteBrowse([{ name: "ledger", fullPath: "/remote/ledger" }]),
    });
    const screen = await render(<ProjectPicker newProjectFlow={flow()} />);
    try {
      await page.getByTestId("workspace-picker-trigger").click();
      await page.getByRole("option", { name: /ledger/ }).click();
      await expect
        .element(page.getByRole("alert"))
        .toHaveTextContent("That folder is not allowed on Build computer");
      expect(appHistory.location.href).toBe("/");
    } finally {
      await screen.unmount();
    }
  });
});

describe("cloning on another computer", () => {
  it("clones at once with the strip's progress and opens the project there", async () => {
    let complete!: (value: { projectId: ProjectId; path: string; created: boolean }) => void;
    const clone = vi.fn<NonNullable<WorkspaceNavigation["cloneGitHubProject"]>>(
      (input, options) => {
        options.onProgress({
          operationId: input.operationId,
          kind: "phase",
          phase: "cloning",
          message: "Cloning on Build computer",
        });
        return new Promise((resolve) => {
          complete = resolve;
        });
      },
    );
    addComputer({ cloneGitHubProject: clone });
    const newFlow = flow();
    const screen = await render(<ProjectPicker newProjectFlow={newFlow} />);
    try {
      await page.getByTestId("workspace-picker-trigger").click();
      await page.getByTestId("new-project-search").fill("openai/codex");
      const row = page.getByTestId("new-project-github-row");
      await expect.element(row).toHaveTextContent("Clone into ~/codex");
      await row.click();

      await expect
        .element(page.getByTestId("new-project-clone-progress"))
        .toHaveTextContent("Cloning on Build computer");
      await expect.element(page.getByTestId("new-project-clear")).toBeDisabled();
      expect(clone.mock.calls[0]?.[0]).toMatchObject({
        repository: "openai/codex",
        destinationParent: "~/",
        directoryName: "codex",
      });
      // Nothing waits on the draft: the clone is on the other computer.
      expect(newFlow.onPickPendingProject).not.toHaveBeenCalled();

      complete({ projectId: PROJECT_ID, path: "/remote-chat", created: true });
      await expect
        .poll(() => appHistory.location.href)
        .toBe(`/remote?environment=${COMPUTER_ID}&path=%2Fremote-chat`);
      expect(Object.values(useRemoteProjectSpacesStore.getState().spaceByCheckout)).toContain(
        SPACE_ID,
      );
      await vi.waitFor(() =>
        expect(page.getByTestId("new-project-clone-progress").elements()).toHaveLength(0),
      );
    } finally {
      await screen.unmount();
    }
  });

  it("Cancel stops the clone and says to check the projects", async () => {
    const clone = vi.fn<NonNullable<WorkspaceNavigation["cloneGitHubProject"]>>(
      (_input, options) =>
        new Promise((_resolve, reject) => {
          options.signal.addEventListener("abort", () => reject(new Error("cancelled")), {
            once: true,
          });
        }),
    );
    addComputer({ cloneGitHubProject: clone });
    const screen = await render(<ProjectPicker newProjectFlow={flow()} />);
    try {
      await page.getByTestId("workspace-picker-trigger").click();
      await page.getByTestId("new-project-search").fill("owner/repo");
      await page.getByTestId("new-project-github-row").click();
      await expect.poll(() => clone.mock.calls.length).toBe(1);

      // The computer dropping out must not take the Cancel button away.
      updateWorkspaceSession(COMPUTER_ID, {
        navigation: undefined,
        summary: { state: "connecting", path: "/", projects: [], threads: [] },
      });
      await expect.element(page.getByTestId("new-project-cancel-clone")).toBeEnabled();
      await page.getByTestId("new-project-cancel-clone").click();
      expect(clone.mock.calls[0]?.[1].signal.aborted).toBe(true);
      await expect.element(page.getByRole("alert")).toHaveTextContent(/Clone cancelled/i);
      expect(appHistory.location.href).toBe("/");
    } finally {
      await screen.unmount();
    }
  });

  it("reports a clone error and lets the user retry", async () => {
    const clone = vi.fn<NonNullable<WorkspaceNavigation["cloneGitHubProject"]>>(async () => {
      throw "GitHub access is not configured on Build computer";
    });
    addComputer({ cloneGitHubProject: clone });
    const screen = await render(<ProjectPicker newProjectFlow={flow()} />);
    try {
      await page.getByTestId("workspace-picker-trigger").click();
      await page.getByTestId("new-project-search").fill("owner/private-repo");
      await page.getByTestId("new-project-github-row").click();
      await expect
        .element(page.getByRole("alert"))
        .toHaveTextContent("GitHub access is not configured on Build computer");

      clone.mockResolvedValue({ projectId: PROJECT_ID, path: "/retried-clone", created: true });
      await page.getByTestId("new-project-github-row").click();
      await expect
        .poll(() => appHistory.location.href)
        .toBe(`/remote?environment=${COMPUTER_ID}&path=%2Fretried-clone`);
    } finally {
      await screen.unmount();
    }
  });

  it("keeps the clone's folder name change for that computer too", async () => {
    const clone = vi.fn<NonNullable<WorkspaceNavigation["cloneGitHubProject"]>>(
      (_input, options) =>
        new Promise((_resolve, reject) => {
          options.signal.addEventListener("abort", () => reject(new Error("cancelled")), {
            once: true,
          });
        }),
    );
    addComputer({ cloneGitHubProject: clone });
    const screen = await render(<ProjectPicker newProjectFlow={flow()} />);
    try {
      await page.getByTestId("workspace-picker-trigger").click();
      await page.getByTestId("new-project-search").fill("openai/codex");
      await page.getByTestId("new-project-clone-name").click();
      await page.getByTestId("new-project-clone-name-input").fill("codex-cli");
      await userEvent.keyboard("{Enter}");
      await page.getByTestId("new-project-github-row").click();
      await expect.poll(() => clone.mock.calls.length).toBe(1);
      expect(clone.mock.calls[0]?.[0]).toMatchObject({ directoryName: "codex-cli" });
    } finally {
      await screen.unmount();
    }
  });

  it("explains an older computer's missing clone support and cannot pick the row", async () => {
    addComputer({});
    const screen = await render(<ProjectPicker newProjectFlow={flow()} />);
    try {
      await page.getByTestId("workspace-picker-trigger").click();
      await page.getByTestId("new-project-search").fill("owner/repo");
      const row = page.getByTestId("new-project-github-row");
      await expect.element(row).toBeDisabled();
      await expect
        .element(row)
        .toHaveTextContent("Update SpaceVibe on the selected computer to enable GitHub cloning.");
    } finally {
      await screen.unmount();
    }
  });
});

describe("a computer that cannot be reached", () => {
  it("shows disabled rows with the reason the old dialog gave", async () => {
    addComputer(null);
    const screen = await render(<ProjectPicker newProjectFlow={flow()} />);
    try {
      await page.getByTestId("workspace-picker-trigger").click();
      const choose = page.getByTestId("new-project-choose-folder");
      await expect.element(choose).toBeDisabled();
      await expect
        .element(choose)
        .toHaveTextContent("This computer is unavailable. Reconnect or choose another computer.");
      await page.getByTestId("new-project-search").fill("owner/repo");
      await expect
        .element(page.getByTestId("new-project-github-row"))
        .toHaveTextContent("This computer is unavailable. Reconnect or choose another computer.");
      await expect.element(page.getByTestId("new-project-github-row")).toBeDisabled();
    } finally {
      await screen.unmount();
    }
  });
});

describe("one project at a time on another computer", () => {
  it("while a clone runs the computer chip and every create row are locked, and Cancel still works", async () => {
    const clone = vi.fn<NonNullable<WorkspaceNavigation["cloneGitHubProject"]>>(
      (_input, options) =>
        new Promise((_resolve, reject) => {
          options.signal.addEventListener("abort", () => reject(new Error("cancelled")), {
            once: true,
          });
        }),
    );
    const createProject = vi.fn<WorkspaceNavigation["createProject"]>();
    addComputer({
      cloneGitHubProject: clone,
      createProject,
      browseFolders: remoteBrowse([{ name: "ledger", fullPath: "/remote/ledger" }]),
    });
    const screen = await render(<ProjectPicker newProjectFlow={flow()} />);
    try {
      await page.getByTestId("workspace-picker-trigger").click();
      await page.getByTestId("new-project-search").fill("owner/repo");
      await page.getByTestId("new-project-github-row").click();
      await expect.poll(() => clone.mock.calls.length).toBe(1);

      // Switching the computer would strand the clone; the chip cannot be used meanwhile.
      await page.getByTestId("workspace-picker-trigger").click();
      await expect
        .element(page.getByTestId("new-project-computer").getByRole("button"))
        .toBeDisabled();
      await expect.element(page.getByTestId("new-project-clone-progress")).toBeVisible();
      await expect.element(page.getByTestId("new-project-clear")).toBeDisabled();
      await expect.element(page.getByTestId("new-project-cancel-clone")).toBeEnabled();

      await page.getByTestId("new-project-cancel-clone").click();
      await expect.element(page.getByRole("alert")).toHaveTextContent(/Clone cancelled/i);
      // Cancel settled the run: progress is gone and the chip is usable again.
      expect(page.getByTestId("new-project-clone-progress").elements()).toHaveLength(0);
      await expect
        .element(page.getByTestId("new-project-computer").getByRole("button"))
        .toBeEnabled();
      expect(createProject).not.toHaveBeenCalled();
    } finally {
      await screen.unmount();
    }
  });

  it("while a create runs, the chip and the other rows are locked", async () => {
    let finishCreate!: () => void;
    const createProject = vi.fn<WorkspaceNavigation["createProject"]>(
      () =>
        new Promise((resolve) => {
          finishCreate = () => resolve({ projectId: PROJECT_ID, path: "/remote-chat" });
        }),
    );
    addComputer({
      createProject,
      browseFolders: remoteBrowse([
        { name: "ledger", fullPath: "/remote/ledger" },
        { name: "other", fullPath: "/remote/other" },
      ]),
    });
    const screen = await render(<ProjectPicker newProjectFlow={flow()} />);
    try {
      await page.getByTestId("workspace-picker-trigger").click();
      await page.getByRole("option", { name: /ledger/ }).click();
      await expect.poll(() => createProject.mock.calls.length).toBe(1);
      await expect
        .element(page.getByTestId("new-project-computer").getByRole("button"))
        .toBeDisabled();
      await expect.element(page.getByRole("option", { name: /other/ })).toBeDisabled();
      await expect.element(page.getByTestId("new-project-choose-folder")).toBeDisabled();
      finishCreate();
      await expect.poll(() => appHistory.location.href).toContain("/remote?environment=");
      expect(createProject).toHaveBeenCalledTimes(1);
    } finally {
      await screen.unmount();
    }
  });

  it("a clone keeps running when its page is left, files the Space and does not open the workspace", async () => {
    let complete!: (value: { projectId: ProjectId; path: string; created: boolean }) => void;
    const clone = vi.fn<NonNullable<WorkspaceNavigation["cloneGitHubProject"]>>(
      () =>
        new Promise((resolve) => {
          complete = resolve;
        }),
    );
    addComputer({ cloneGitHubProject: clone });
    const screen = await render(<ProjectPicker newProjectFlow={flow()} />);
    await page.getByTestId("workspace-picker-trigger").click();
    await page.getByTestId("new-project-search").fill("owner/repo");
    await page.getByTestId("new-project-github-row").click();
    await expect.poll(() => clone.mock.calls.length).toBe(1);

    await screen.unmount();
    expect(clone.mock.calls[0]?.[1].signal.aborted).toBe(false);

    complete({ projectId: PROJECT_ID, path: "/remote-chat", created: true });
    await expect
      .poll(() => Object.values(useRemoteProjectSpacesStore.getState().spaceByCheckout))
      .toContain(SPACE_ID);
    // The user already left: no jump into the workspace.
    expect(appHistory.location.href).toBe("/");
  });

  it("a clone that committed before Cancel took effect is filed in its Space and reported, not called cancelled", async () => {
    const notify = vi.spyOn(toastManager, "add");
    const clone = vi.fn<NonNullable<WorkspaceNavigation["cloneGitHubProject"]>>(
      (_input, options) =>
        new Promise((resolve) => {
          options.signal.addEventListener(
            "abort",
            () => resolve({ projectId: PROJECT_ID, path: "", created: true, afterCancel: true }),
            { once: true },
          );
        }),
    );
    addComputer({ cloneGitHubProject: clone });
    const screen = await render(<ProjectPicker newProjectFlow={flow()} />);
    try {
      await page.getByTestId("workspace-picker-trigger").click();
      await page.getByTestId("new-project-search").fill("owner/repo");
      await page.getByTestId("new-project-github-row").click();
      await expect.poll(() => clone.mock.calls.length).toBe(1);
      await page.getByTestId("new-project-cancel-clone").click();

      await expect
        .poll(() => Object.values(useRemoteProjectSpacesStore.getState().spaceByCheckout))
        .toContain(SPACE_ID);
      expect(notify).toHaveBeenCalledWith(expect.objectContaining({ title: "Project added" }));
      // Nothing opened, and the picker does not claim the clone was cancelled.
      expect(appHistory.location.href).toBe("/");
      expect(page.getByRole("alert").elements()).toHaveLength(0);
    } finally {
      await screen.unmount();
    }
  });
});

describe("a project created after the picker was left", () => {
  it("is still filed in its Space and reported", async () => {
    const notify = vi.spyOn(toastManager, "add");
    let answer!: (value: { projectId: ProjectId; path: string }) => void;
    const createProject = vi.fn<WorkspaceNavigation["createProject"]>(
      () =>
        new Promise((resolve) => {
          answer = resolve;
        }),
    );
    addComputer({
      createProject,
      browseFolders: remoteBrowse([{ name: "ledger", fullPath: "/remote/ledger" }]),
    });
    const screen = await render(<ProjectPicker newProjectFlow={flow()} />);
    await page.getByTestId("workspace-picker-trigger").click();
    await page.getByRole("option", { name: /ledger/ }).click();
    await expect.poll(() => createProject.mock.calls.length).toBe(1);

    await screen.unmount();
    answer({ projectId: PROJECT_ID, path: "/remote-chat" });

    await expect
      .poll(() => Object.values(useRemoteProjectSpacesStore.getState().spaceByCheckout))
      .toContain(SPACE_ID);
    expect(notify).toHaveBeenCalledWith(expect.objectContaining({ title: "Project added" }));
    // The user already left: no jump into the workspace.
    expect(appHistory.location.href).toBe("/");
  });
});

describe("keys on another computer", () => {
  it("a stray Enter does nothing until an arrow moves to a row", async () => {
    const createProject = vi.fn<WorkspaceNavigation["createProject"]>(async () => ({
      projectId: PROJECT_ID,
      path: "/remote-chat",
    }));
    addComputer({
      createProject,
      browseFolders: remoteBrowse([
        { name: "ledger", fullPath: "/remote/ledger" },
        { name: "other", fullPath: "/remote/other" },
      ]),
    });
    const screen = await render(<ProjectPicker newProjectFlow={flow()} />);
    try {
      await page.getByTestId("workspace-picker-trigger").click();
      await expect.element(page.getByRole("option", { name: /ledger/ })).toBeVisible();
      expect(document.querySelector("[data-lit=true]")).toBeNull();
      await userEvent.keyboard("{Enter}");
      expect(createProject).not.toHaveBeenCalled();

      await userEvent.keyboard("{ArrowDown}{Enter}");
      await expect.poll(() => createProject.mock.calls.length).toBe(1);
      expect(createProject.mock.calls[0]?.[0]).toMatchObject({ workspaceRoot: "/remote/ledger" });
    } finally {
      await screen.unmount();
    }
  });

  it("a typed path is lit at once, as on this computer", async () => {
    const createProject = vi.fn<WorkspaceNavigation["createProject"]>(async () => ({
      projectId: PROJECT_ID,
      path: "/remote-chat",
    }));
    addComputer({
      createProject,
      browseFolders: vi.fn(async () => ({
        parentPath: "/remote",
        entries: [{ name: "ledger", fullPath: "/remote/ledger" }],
      })),
    });
    const screen = await render(<ProjectPicker newProjectFlow={flow()} />);
    try {
      await page.getByTestId("workspace-picker-trigger").click();
      await page.getByTestId("new-project-search").fill("/remote/led");
      await expect.element(page.getByRole("option", { name: /^ledger/ })).toBeVisible();
      await userEvent.keyboard("{Enter}");
      await expect.poll(() => createProject.mock.calls.length).toBe(1);
    } finally {
      await screen.unmount();
    }
  });
});

describe("the picker's computer", () => {
  it("goes back to this computer when the picker closes; the request applied once", async () => {
    addComputer({ browseFolders: remoteBrowse([]) });
    const screen = await render(<ProjectPicker newProjectFlow={flow()} />);
    try {
      await page.getByTestId("workspace-picker-trigger").click();
      await expect
        .element(page.getByTestId("new-project-computer"))
        .toHaveTextContent("Build computer");
      await userEvent.keyboard("{Escape}");
      await expect.poll(() => page.getByTestId("new-project-picker").elements().length).toBe(0);
      await page.getByTestId("workspace-picker-trigger").click();
      await expect
        .element(page.getByTestId("new-project-computer"))
        .toHaveTextContent("This computer");
    } finally {
      await screen.unmount();
    }
  });

  it('"Connect a computer…" leads to Connections, with or without another computer', async () => {
    const screen = await render(
      <ProjectPicker newProjectFlow={flow({ requestedComputer: null })} />,
    );
    try {
      await page.getByTestId("workspace-picker-trigger").click();
      await page.getByTestId("new-project-computer").getByRole("button").click();
      await page.getByRole("menuitem", { name: "Connect a computer…" }).click();
      await expect.poll(() => appHistory.location.href).toBe("/settings?section=connections");
    } finally {
      await screen.unmount();
    }
  });
});

describe("what a failed add on another computer says", () => {
  it("adds the meaning of a duplicate-folder error and reads an error from another realm", async () => {
    const createProject = vi
      .fn<WorkspaceNavigation["createProject"]>()
      .mockRejectedValueOnce({
        message:
          "Orchestration command invariant failed (project.create): Project 'p' already uses workspace root '/remote/ledger'",
      })
      .mockRejectedValueOnce({ message: "Frame refused the folder" });
    addComputer({
      createProject,
      browseFolders: remoteBrowse([{ name: "ledger", fullPath: "/remote/ledger" }]),
    });
    const screen = await render(<ProjectPicker newProjectFlow={flow()} />);
    try {
      await page.getByTestId("workspace-picker-trigger").click();
      await page.getByRole("option", { name: /ledger/ }).click();
      await expect.element(page.getByRole("alert")).toHaveTextContent(/already linked/);
      await page.getByRole("option", { name: /ledger/ }).click();
      await expect.element(page.getByRole("alert")).toHaveTextContent("Frame refused the folder");
    } finally {
      await screen.unmount();
    }
  });

  it("a clone's failure carries the same meaning", async () => {
    const clone = vi.fn<NonNullable<WorkspaceNavigation["cloneGitHubProject"]>>(async () => {
      throw { message: "Project directory does not exist: /nope" };
    });
    addComputer({ cloneGitHubProject: clone });
    const screen = await render(<ProjectPicker newProjectFlow={flow()} />);
    try {
      await page.getByTestId("workspace-picker-trigger").click();
      await page.getByTestId("new-project-search").fill("owner/repo");
      await page.getByTestId("new-project-github-row").click();
      await expect.element(page.getByRole("alert")).toHaveTextContent(/absolute path/);
    } finally {
      await screen.unmount();
    }
  });
});

describe("typed paths on another computer", () => {
  it("offers the typed path when that computer's listing fails, and its refusal is shown", async () => {
    const createProject = vi.fn<WorkspaceNavigation["createProject"]>(async () => {
      throw new Error("No such folder on Build computer");
    });
    addComputer({
      createProject,
      browseFolders: vi.fn(async () => {
        throw new Error("listing failed");
      }),
    });
    const screen = await render(<ProjectPicker newProjectFlow={flow()} />);
    try {
      await page.getByTestId("workspace-picker-trigger").click();
      await page.getByTestId("new-project-search").fill("/remote/somewhere");
      await expect
        .element(page.getByTestId("new-project-use-typed"))
        .toHaveTextContent("/remote/somewhere");
      await page.getByTestId("new-project-use-typed").click();
      await expect
        .element(page.getByRole("alert"))
        .toHaveTextContent("No such folder on Build computer");
    } finally {
      await screen.unmount();
    }
  });

  it("refuses a folder whose path ends in whitespace instead of creating its trimmed sibling", async () => {
    const createProject = vi.fn<WorkspaceNavigation["createProject"]>();
    addComputer({
      createProject,
      browseFolders: remoteBrowse([{ name: "ledger ", fullPath: "/remote/ledger " }]),
    });
    const screen = await render(<ProjectPicker newProjectFlow={flow()} />);
    try {
      await page.getByTestId("workspace-picker-trigger").click();
      await page.getByRole("option", { name: /ledger/ }).click();
      await expect
        .element(page.getByRole("alert"))
        .toHaveTextContent(/starts or ends with whitespace/);
      expect(createProject).not.toHaveBeenCalled();
    } finally {
      await screen.unmount();
    }
  });
});
