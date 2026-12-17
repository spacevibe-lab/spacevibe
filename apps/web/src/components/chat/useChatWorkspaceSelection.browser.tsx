// FILE: useChatWorkspaceSelection.browser.tsx
// Purpose: Browser regressions for picking a folder on the new-thread page: with the
//          nothing is created until the first send.
// Layer: Web browser tests
// Depends on: useChatWorkspaceSelection, the draft store, the pending-project helper and
//             thread promotion, against a recording native API.

import {
  type ClientOrchestrationCommand,
  CommandId,
  ProjectId,
  SpaceId,
  ThreadId,
  type NativeApi,
} from "@spacevibe/contracts";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { renderHook } from "vitest-browser-react";

import type { NewChatDefault } from "../../appSettings";
import { useComposerDraftStore } from "../../composerDraftStore";
import { resolvePendingDraftProject } from "../../lib/pendingDraftProject";
import { promoteThreadCreate } from "../../lib/threadCreatePromotion";
import { useProjectEnvironmentStore } from "../../projectEnvironmentStore";
import { useSpacesUiStore } from "../../spacesUiStore";
import { useStore } from "../../store";
import type { Project, Thread } from "../../types";
import { useChatWorkspaceSelection } from "./useChatWorkspaceSelection";

// A clone running for the draft is simulated by its progress line; null leaves the real reader.
const cloneRun = vi.hoisted(() => ({ progress: null as string | null }));
vi.mock("../../lib/pendingDraftProject", async (original) => {
  const actual = await original<typeof import("../../lib/pendingDraftProject")>();
  return {
    ...actual,
    readPendingCloneProgress: (threadId: ThreadId) =>
      cloneRun.progress ?? actual.readPendingCloneProgress(threadId),
  };
});

const OLD_PROJECT_ID = ProjectId.makeUnsafe("project-old");
const OTHER_PROJECT_ID = ProjectId.makeUnsafe("project-other");
const THREAD_ID = ThreadId.makeUnsafe("thread-new-project-picker");
const NEW_FOLDER = "/work/brand-new";
const NEW_CHAT_DEFAULT = { defaultProvider: "codex" } as unknown as NewChatDefault;

function makeProject(id: ProjectId, cwd: string): Project {
  return {
    id,
    kind: "project",
    name: cwd.split("/").at(-1) ?? cwd,
    remoteName: "",
    folderName: cwd.split("/").at(-1) ?? cwd,
    localName: null,
    cwd,
    defaultModelSelection: null,
    expanded: true,
    scripts: [],
  };
}

interface Recorder {
  readonly commands: ClientOrchestrationCommand[];
  readonly types: () => string[];
  failProjectCreate: boolean;
}

function installRecordingNativeApi(): Recorder {
  const recorder: Recorder = {
    commands: [],
    types: () => recorder.commands.map((command) => command.type),
    failProjectCreate: false,
  };
  const createdProjects: Array<{ id: string; workspaceRoot: string }> = [];
  const api = {
    orchestration: {
      dispatchCommand: vi.fn(async (command: ClientOrchestrationCommand) => {
        recorder.commands.push(command);
        if (command.type === "project.create") {
          if (recorder.failProjectCreate) {
            throw new Error("The server refused this folder.");
          }
          createdProjects.push({ id: command.projectId, workspaceRoot: command.workspaceRoot });
        }
        return { sequence: recorder.commands.length };
      }),
      getShellSnapshot: vi.fn(async () => ({
        snapshotSequence: recorder.commands.length,
        spaces: [],
        threads: [],
        updatedAt: "2026-12-17T00:00:00.000Z",
        projects: createdProjects.map((project) => ({
          id: project.id,
          kind: "project",
          title: "brand-new",
          workspaceRoot: project.workspaceRoot,
          scripts: [],
          defaultModelSelection: null,
          createdAt: "2026-12-17T00:00:00.000Z",
          updatedAt: "2026-12-17T00:00:00.000Z",
        })),
      })),
    },
  } as unknown as NativeApi;
  Object.defineProperty(window, "nativeApi", { configurable: true, value: api });
  return recorder;
}

function draft() {
  return useComposerDraftStore.getState().draftThreadsByThreadId[THREAD_ID];
}

async function mountSelection(overrides?: {
  isHomeChatContainer?: boolean;
  spaceId?: SpaceId | null;
}) {
  const scheduleComposerFocus = vi.fn();
  const hook = await renderHook(() =>
    useChatWorkspaceSelection({
      threadId: THREAD_ID,
      activeThread: { id: THREAD_ID } as unknown as Thread,
      activeProject: makeProject(OLD_PROJECT_ID, "/work/old"),
      activeRootBranch: null,
      isServerThread: false,
      isLocalDraftThread: true,
      isHomeChatContainer: overrides?.isHomeChatContainer ?? false,
      isGroupContainer: false,
      hasNativeUserMessages: false,
      composerEditorRef: { current: null },
      scheduleComposerFocus,
      newChatDefault: NEW_CHAT_DEFAULT,
      ...(overrides?.spaceId !== undefined ? { spaceId: overrides.spaceId } : {}),
    }),
  );
  return { hook, scheduleComposerFocus };
}

describe("useChatWorkspaceSelection new project picker", () => {
  let recorder: Recorder;

  beforeEach(() => {
    useStore.setState({
      ...useStore.getInitialState(),
      projects: [
        makeProject(OLD_PROJECT_ID, "/work/old"),
        makeProject(OTHER_PROJECT_ID, "/work/other"),
      ],
    });
    useComposerDraftStore.setState(useComposerDraftStore.getInitialState(), true);
    useComposerDraftStore
      .getState()
      .setProjectDraftThreadId(OLD_PROJECT_ID, THREAD_ID, { envMode: "local" });
    useComposerDraftStore.getState().setPrompt(THREAD_ID, "Build me a thing");
    recorder = installRecordingNativeApi();
  });

  afterEach(() => {
    cloneRun.progress = null;
    useSpacesUiStore.setState({ activeSpaceId: null });
    Reflect.deleteProperty(window, "nativeApi");
    vi.restoreAllMocks();
    useStore.setState(useStore.getInitialState(), true);
    useComposerDraftStore.setState(useComposerDraftStore.getInitialState(), true);
    useProjectEnvironmentStore.setState(useProjectEnvironmentStore.getInitialState(), true);
  });

  it("a new folder creates nothing and waits on the draft", async () => {
    const { hook, scheduleComposerFocus } = await mountSelection();

    await hook.result.current.handleCreateProjectFromPickerPath(NEW_FOLDER);

    expect(recorder.commands).toEqual([]);
    expect(draft()).toMatchObject({
      projectId: OLD_PROJECT_ID,
      pendingProject: { root: NEW_FOLDER, createFolder: false },
      workingDirectory: NEW_FOLDER,
      envMode: "local",
      worktreePath: null,
      branch: null,
    });
    expect(scheduleComposerFocus).toHaveBeenCalled();
  });

  it("a folder that already is a project keeps today's path", async () => {
    const { hook } = await mountSelection();

    await hook.result.current.handleCreateProjectFromPickerPath("/work/other");

    expect(recorder.commands).toEqual([]);
    expect(draft()).toMatchObject({ projectId: OTHER_PROJECT_ID });
    expect(draft()?.pendingProject).toBeUndefined();
  });

  it("choosing the draft's own project drops the waiting folder", async () => {
    const { hook } = await mountSelection();
    await hook.result.current.handleCreateProjectFromPickerPath(NEW_FOLDER);
    expect(draft()?.pendingProject).toBeDefined();

    hook.result.current.handleSelectProjectForEmptyDraft(OLD_PROJECT_ID);

    await vi.waitFor(() => expect(draft()?.pendingProject).toBeUndefined());
    expect(draft()).toMatchObject({ projectId: OLD_PROJECT_ID, workingDirectory: null });
  });

  it("choosing another project clears the waiting folder", async () => {
    const { hook } = await mountSelection();
    await hook.result.current.handleCreateProjectFromPickerPath(NEW_FOLDER);

    hook.result.current.handleSelectProjectForEmptyDraft(OTHER_PROJECT_ID);

    await vi.waitFor(() => expect(draft()?.projectId).toBe(OTHER_PROJECT_ID));
    expect(draft()?.pendingProject).toBeUndefined();
    expect(draft()?.workingDirectory).toBeNull();
  });

  it("resetting to home clears the waiting folder", async () => {
    const { hook } = await mountSelection({ isHomeChatContainer: true });
    await hook.result.current.handleCreateProjectFromPickerPath(NEW_FOLDER);
    expect(draft()?.pendingProject).toBeDefined();

    hook.result.current.handleResetWorkspaceToHome();

    await vi.waitFor(() => expect(draft()?.pendingProject).toBeUndefined());
    expect(draft()?.workingDirectory).toBeNull();
  });

  it("a worktree cannot be chosen while the folder waits", async () => {
    const { hook } = await mountSelection();
    await hook.result.current.handleCreateProjectFromPickerPath(NEW_FOLDER);
    const setProjectEnvMode = vi.spyOn(useProjectEnvironmentStore.getState(), "setProjectEnvMode");

    hook.result.current.onEnvModeChange("worktree");

    expect(draft()?.envMode).toBe("local");
    expect(setProjectEnvMode).not.toHaveBeenCalled();
  });

  it("a created folder and a clone wait on the draft, and clearing drops them", async () => {
    const { hook } = await mountSelection();

    hook.result.current.handlePickPendingProject({ root: "/work/missing", createFolder: true });
    await vi.waitFor(() =>
      expect(draft()?.pendingProject).toMatchObject({ root: "/work/missing", createFolder: true }),
    );
    expect(draft()).toMatchObject({ workingDirectory: "/work/missing", envMode: "local" });

    const clone = {
      repository: "acme/billing-worker",
      destinationParent: "/work",
      directoryName: "billing-worker",
    };
    hook.result.current.handlePickPendingProject({
      root: "/work/billing-worker",
      createFolder: false,
      clone,
    });
    await vi.waitFor(() => expect(draft()?.pendingProject?.clone).toEqual(clone));
    expect(recorder.commands).toEqual([]);

    hook.result.current.handleClearPendingProject();
    await vi.waitFor(() => expect(draft()?.pendingProject).toBeUndefined());
    expect(draft()).toMatchObject({ projectId: OLD_PROJECT_ID, workingDirectory: null });
  });

  it("holds every pick while a clone runs, so a newer pick is never wiped by its end", async () => {
    const { hook } = await mountSelection();
    const clone = {
      repository: "acme/billing-worker",
      destinationParent: "/work",
      directoryName: "billing-worker",
    };
    hook.result.current.handlePickPendingProject({
      root: "/work/billing-worker",
      createFolder: false,
      clone,
    });
    await vi.waitFor(() => expect(draft()?.pendingProject?.clone).toEqual(clone));
    cloneRun.progress = "Cloning";

    hook.result.current.handlePickPendingProject({ root: "/work/missing", createFolder: true });
    await hook.result.current.handleCreateProjectFromPickerPath(NEW_FOLDER);
    hook.result.current.handleSelectProjectForEmptyDraft(OTHER_PROJECT_ID);

    expect(draft()?.pendingProject).toMatchObject({ root: "/work/billing-worker", clone });
    expect(draft()?.projectId).toBe(OLD_PROJECT_ID);

    cloneRun.progress = null;
    hook.result.current.handlePickPendingProject({ root: "/work/missing", createFolder: true });
    await vi.waitFor(() =>
      expect(draft()?.pendingProject).toMatchObject({ root: "/work/missing" }),
    );
  });

  it("adding without a chat creates the project at once and moves the draft", async () => {
    const { hook } = await mountSelection();
    await hook.result.current.handleCreateProjectFromPickerPath(NEW_FOLDER);

    await hook.result.current.handleAddPendingProjectWithoutChat();

    expect(recorder.types()).toEqual(["project.create"]);
    expect(draft()?.projectId).not.toBe(OLD_PROJECT_ID);
    expect(draft()?.pendingProject).toBeUndefined();
  });

  it("leaving the page and discarding the draft create and delete nothing", async () => {
    const { hook } = await mountSelection();
    await hook.result.current.handleCreateProjectFromPickerPath(NEW_FOLDER);

    await hook.unmount();
    useComposerDraftStore.getState().clearDraftThread(THREAD_ID);

    expect(recorder.commands).toEqual([]);
  });

  it("first send creates the project, then the thread in it", async () => {
    const { hook } = await mountSelection();
    await hook.result.current.handleCreateProjectFromPickerPath(NEW_FOLDER);
    expect(recorder.commands).toEqual([]);

    // The two steps the send path runs for a draft, in its order.
    const projectId = await resolvePendingDraftProject({
      threadId: THREAD_ID,
      newChatDefault: NEW_CHAT_DEFAULT,
    });
    expect(projectId).not.toBeNull();
    await promoteThreadCreate({
      type: "thread.create",
      commandId: CommandId.makeUnsafe("cmd-thread-create"),
      threadId: THREAD_ID,
      projectId: projectId!,
      title: "Build me a thing",
      modelSelection: { provider: "codex", model: "gpt-5" },
      runtimeMode: "full-access",
      interactionMode: "default",
      envMode: "local",
      branch: null,
      worktreePath: null,
      workingDirectory: null,
      createdAt: "2026-12-17T00:00:00.000Z",
    });

    expect(recorder.types()).toEqual(["project.create", "thread.create"]);
    const threadCreate = recorder.commands.find((command) => command.type === "thread.create");
    expect(threadCreate).toMatchObject({ projectId });
    expect(projectId).not.toBe(OLD_PROJECT_ID);
    expect(draft()?.pendingProject).toBeUndefined();
  });

  it("a failed project creation sends no thread and keeps the composer text", async () => {
    const { hook } = await mountSelection();
    await hook.result.current.handleCreateProjectFromPickerPath(NEW_FOLDER);
    recorder.failProjectCreate = true;

    await expect(
      resolvePendingDraftProject({ threadId: THREAD_ID, newChatDefault: NEW_CHAT_DEFAULT }),
    ).rejects.toThrow("The server refused this folder.");
    // Promotion without a resolved project is refused, so no thread can land in the old one.
    await expect(
      promoteThreadCreate({
        type: "thread.create",
        commandId: CommandId.makeUnsafe("cmd-thread-create-failed"),
        threadId: THREAD_ID,
        projectId: OLD_PROJECT_ID,
        title: "Build me a thing",
        modelSelection: { provider: "codex", model: "gpt-5" },
        runtimeMode: "full-access",
        interactionMode: "default",
        envMode: "local",
        branch: null,
        worktreePath: null,
        createdAt: "2026-12-17T00:00:00.000Z",
      }),
    ).rejects.toThrow("waiting for its folder");

    expect(recorder.types()).toEqual(["project.create"]);
    expect(useComposerDraftStore.getState().draftsByThreadId[THREAD_ID]?.prompt).toBe(
      "Build me a thing",
    );
    expect(draft()?.pendingProject).toMatchObject({ root: NEW_FOLDER, createFolder: false });
  });

  it("clearing the pick puts back the worktree, branch and workspace root the pick overwrote", async () => {
    useComposerDraftStore.getState().setDraftThreadContext(THREAD_ID, {
      envMode: "worktree",
      worktreePath: "/work/old/.worktrees/a",
      branch: "feature/a",
      workingDirectory: "/work/chosen-root",
    });
    const { hook } = await mountSelection();

    hook.result.current.handlePickPendingProject({ root: NEW_FOLDER, createFolder: false });
    await vi.waitFor(() => expect(draft()?.pendingProject).toBeDefined());
    expect(draft()).toMatchObject({ envMode: "local", worktreePath: null, branch: null });

    hook.result.current.handleClearPendingProject();
    await vi.waitFor(() => expect(draft()?.pendingProject).toBeUndefined());
    expect(draft()).toMatchObject({
      envMode: "worktree",
      worktreePath: "/work/old/.worktrees/a",
      branch: "feature/a",
      workingDirectory: "/work/chosen-root",
    });
  });

  it("a worktree request while a folder is pending changes nothing", async () => {
    const { hook, scheduleComposerFocus } = await mountSelection();
    hook.result.current.handlePickPendingProject({ root: NEW_FOLDER, createFolder: false });
    await vi.waitFor(() => expect(draft()?.pendingProject).toBeDefined());
    scheduleComposerFocus.mockClear();

    hook.result.current.onEnvModeChange("worktree");

    expect(draft()).toMatchObject({ envMode: "local", worktreePath: null });
  });

  it("records the active Space when the folder is picked, not when the message is sent", async () => {
    useSpacesUiStore.setState({ activeSpaceId: SpaceId.makeUnsafe("space-at-pick") });
    const { hook } = await mountSelection();

    await hook.result.current.handleCreateProjectFromPickerPath(NEW_FOLDER);
    useSpacesUiStore.setState({ activeSpaceId: SpaceId.makeUnsafe("space-at-send") });

    expect(draft()?.pendingProject?.spaceId).toBe("space-at-pick");
  });

  it("takes the Space an entry passes in over the active one", async () => {
    useSpacesUiStore.setState({ activeSpaceId: SpaceId.makeUnsafe("space-active") });
    const { hook } = await mountSelection({ spaceId: SpaceId.makeUnsafe("space-header") });

    hook.result.current.handlePickPendingProject({ root: NEW_FOLDER, createFolder: false });
    await vi.waitFor(() => expect(draft()?.pendingProject?.spaceId).toBe("space-header"));
  });
});
