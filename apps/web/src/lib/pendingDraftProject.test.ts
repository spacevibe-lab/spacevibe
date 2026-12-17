import {
  ProjectId,
  SpaceId,
  ThreadId,
  type GitHubProjectProvisionProgressEvent,
  type NativeApi,
} from "@spacevibe/contracts";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { NewChatDefault } from "../appSettings";
import { useComposerDraftStore } from "../composerDraftStore";
import { resetComposerDraftStore } from "../composerDraftStoreTestFixtures";
import { useStore } from "../store";
import {
  addPendingProjectWithoutChat,
  cancelPendingDraftProject,
  PendingProjectAddedNotSentError,
  readPendingCloneProgress,
  resolvePendingDraftProject,
  tryResolvePendingDraftProject,
} from "./pendingDraftProject";

const createOrRecoverProjectFromPath = vi.hoisted(() => vi.fn());
const provisionGitHubProjectLocally = vi.hoisted(() => vi.fn());
const waitForRecoverableProjectInReadModel = vi.hoisted(() => vi.fn());
const githubProvisioning = vi.hoisted(() => ({ available: true }));

vi.mock("./githubProvisioningCapability", () => ({
  readGitHubProvisioningAvailable: () => githubProvisioning.available,
}));

vi.mock("./githubProjectProvisioning", async (importOriginal) => ({
  ...(await importOriginal<typeof import("./githubProjectProvisioning")>()),
  provisionGitHubProjectLocally,
}));

vi.mock("./projectCreateRecovery", async (importOriginal) => ({
  ...(await importOriginal<typeof import("./projectCreateRecovery")>()),
  waitForRecoverableProjectInReadModel,
}));

vi.mock("./projectCreation", async (importOriginal) => ({
  ...(await importOriginal<typeof import("./projectCreation")>()),
  createOrRecoverProjectFromPath,
}));

const oldProjectId = ProjectId.makeUnsafe("project-old");
const newProjectId = ProjectId.makeUnsafe("project-new");
const threadId = ThreadId.makeUnsafe("thread-pending-helper");
const newChatDefault = { defaultProvider: "codex" } as unknown as NewChatDefault;
let progressListener: ((event: GitHubProjectProvisionProgressEvent) => void) | null = null;
const api = {
  orchestration: { getShellSnapshot: vi.fn(() => Promise.resolve(null)) },
  projects: {
    onProvisionProgress: vi.fn((listener: (event: GitHubProjectProvisionProgressEvent) => void) => {
      progressListener = listener;
      return () => {
        progressListener = null;
      };
    }),
  },
} as unknown as NativeApi;
const snapshot = { snapshotSequence: 1, projects: [], threads: [], spaces: [] };

function draft() {
  return useComposerDraftStore.getState().draftThreadsByThreadId[threadId];
}

function createdProjectResult() {
  return { projectId: newProjectId, project: { id: newProjectId }, snapshot, created: true };
}

describe("pendingDraftProject", () => {
  const syncServerShellSnapshot = vi.fn();

  beforeEach(() => {
    resetComposerDraftStore();
    useStore.setState({ ...useStore.getState(), syncServerShellSnapshot });
    useComposerDraftStore.getState().setProjectDraftThreadId(oldProjectId, threadId);
  });

  afterEach(() => {
    vi.restoreAllMocks();
    githubProvisioning.available = true;
    progressListener = null;
    createOrRecoverProjectFromPath.mockReset();
    provisionGitHubProjectLocally.mockReset();
    waitForRecoverableProjectInReadModel.mockReset();
    syncServerShellSnapshot.mockReset();
    useStore.setState(useStore.getInitialState(), true);
    resetComposerDraftStore();
  });

  it("does nothing for a draft without a picked folder", async () => {
    await expect(resolvePendingDraftProject({ threadId, newChatDefault, api })).resolves.toBeNull();
    expect(createOrRecoverProjectFromPath).not.toHaveBeenCalled();
  });

  it("creates the project, syncs the shell, moves the draft and clears the folder", async () => {
    createOrRecoverProjectFromPath.mockResolvedValue(createdProjectResult());
    useComposerDraftStore
      .getState()
      .setDraftPendingProject(threadId, { root: "/work/new-folder", createFolder: false });

    await expect(resolvePendingDraftProject({ threadId, newChatDefault, api })).resolves.toBe(
      newProjectId,
    );

    expect(createOrRecoverProjectFromPath).toHaveBeenCalledWith(
      expect.objectContaining({
        workspaceRoot: "/work/new-folder",
        createIfMissing: false,
        newChatDefault,
      }),
    );
    expect(syncServerShellSnapshot).toHaveBeenCalledWith(snapshot);
    expect(draft()).toMatchObject({ projectId: newProjectId, envMode: "local" });
    expect(draft()?.pendingProject).toBeUndefined();
    expect(draft()?.workingDirectory).toBeNull();
  });

  it("asks the server to create a missing folder when the pick says so", async () => {
    createOrRecoverProjectFromPath.mockResolvedValue(createdProjectResult());
    useComposerDraftStore
      .getState()
      .setDraftPendingProject(threadId, { root: "/work/missing", createFolder: true });

    await resolvePendingDraftProject({ threadId, newChatDefault, api });

    expect(createOrRecoverProjectFromPath).toHaveBeenCalledWith(
      expect.objectContaining({ createIfMissing: true }),
    );
  });

  it("creates the project once when two sends race", async () => {
    createOrRecoverProjectFromPath.mockResolvedValue(createdProjectResult());
    useComposerDraftStore
      .getState()
      .setDraftPendingProject(threadId, { root: "/work/new-folder", createFolder: false });

    const [first, second] = await Promise.all([
      resolvePendingDraftProject({ threadId, newChatDefault, api }),
      resolvePendingDraftProject({ threadId, newChatDefault, api }),
    ]);

    expect(first).toBe(newProjectId);
    expect(second).toBe(newProjectId);
    expect(createOrRecoverProjectFromPath).toHaveBeenCalledTimes(1);
  });

  it("keeps the folder on the draft when creation fails, and allows a retry", async () => {
    createOrRecoverProjectFromPath.mockRejectedValueOnce(new Error("Folder is not readable."));
    useComposerDraftStore
      .getState()
      .setDraftPendingProject(threadId, { root: "/work/new-folder", createFolder: false });

    await expect(resolvePendingDraftProject({ threadId, newChatDefault, api })).rejects.toThrow(
      "Folder is not readable.",
    );
    expect(draft()).toMatchObject({
      projectId: oldProjectId,
      pendingProject: { root: "/work/new-folder", createFolder: false },
    });

    createOrRecoverProjectFromPath.mockResolvedValueOnce(createdProjectResult());
    await expect(resolvePendingDraftProject({ threadId, newChatDefault, api })).resolves.toBe(
      newProjectId,
    );
  });

  it("reports a failure as a value for send paths", async () => {
    createOrRecoverProjectFromPath.mockRejectedValue(new Error("Folder is not readable."));
    useComposerDraftStore
      .getState()
      .setDraftPendingProject(threadId, { root: "/work/new-folder", createFolder: false });

    await expect(tryResolvePendingDraftProject({ threadId, newChatDefault, api })).resolves.toEqual(
      { kind: "failed", message: "Folder is not readable." },
    );
  });

  it("fails clearly when the project is created but has not synced", async () => {
    createOrRecoverProjectFromPath.mockResolvedValue({
      projectId: newProjectId,
      project: null,
      snapshot: null,
      created: true,
    });
    useComposerDraftStore
      .getState()
      .setDraftPendingProject(threadId, { root: "/work/new-folder", createFolder: false });

    await expect(resolvePendingDraftProject({ threadId, newChatDefault, api })).rejects.toThrow(
      "has not synced",
    );
    expect(draft()?.pendingProject).toBeDefined();
  });

  it("adds the folder without a chat and clears the pending state", async () => {
    createOrRecoverProjectFromPath.mockResolvedValue(createdProjectResult());
    useComposerDraftStore
      .getState()
      .setDraftPendingProject(threadId, { root: "/work/new-folder", createFolder: false });

    await expect(addPendingProjectWithoutChat({ threadId, newChatDefault, api })).resolves.toBe(
      newProjectId,
    );
    expect(draft()?.pendingProject).toBeUndefined();
  });

  it("refuses to add a folder when none was picked", async () => {
    await expect(addPendingProjectWithoutChat({ threadId, newChatDefault, api })).rejects.toThrow(
      "no picked folder",
    );
  });

  describe("a pending clone", () => {
    const clone = {
      repository: "acme/billing-worker",
      destinationParent: "/Users/tester",
      directoryName: "billing-worker",
    };

    function pickClone() {
      useComposerDraftStore.getState().setDraftPendingProject(threadId, {
        root: "/Users/tester/billing-worker",
        createFolder: false,
        clone,
      });
    }

    it("clones first, waits for the project, moves the draft and clears the pending state", async () => {
      provisionGitHubProjectLocally.mockResolvedValue({
        status: "provisioned",
        projectId: newProjectId,
      });
      waitForRecoverableProjectInReadModel.mockResolvedValue({
        project: { id: newProjectId },
        snapshot,
      });
      pickClone();

      await expect(resolvePendingDraftProject({ threadId, newChatDefault, api })).resolves.toBe(
        newProjectId,
      );

      expect(provisionGitHubProjectLocally).toHaveBeenCalledWith(
        expect.objectContaining({ source: expect.objectContaining(clone) }),
      );
      expect(createOrRecoverProjectFromPath).not.toHaveBeenCalled();
      expect(syncServerShellSnapshot).toHaveBeenCalledWith(snapshot);
      expect(draft()).toMatchObject({ projectId: newProjectId, envMode: "local" });
      expect(draft()?.pendingProject).toBeUndefined();
    });

    it("keeps the pending clone on the draft when the clone fails", async () => {
      provisionGitHubProjectLocally.mockRejectedValue(new Error("Repository not found."));
      pickClone();

      await expect(
        tryResolvePendingDraftProject({ threadId, newChatDefault, api }),
      ).resolves.toEqual({ kind: "failed", message: "Repository not found." });
      expect(draft()).toMatchObject({
        projectId: oldProjectId,
        pendingProject: { clone },
      });
    });

    it("finds the project by its folder when the clone committed but the request was cut short", async () => {
      provisionGitHubProjectLocally.mockResolvedValue({ status: "recovered" });
      waitForRecoverableProjectInReadModel.mockResolvedValue({
        project: { id: newProjectId },
        snapshot,
      });
      pickClone();

      await expect(resolvePendingDraftProject({ threadId, newChatDefault, api })).resolves.toBe(
        newProjectId,
      );
      expect(waitForRecoverableProjectInReadModel).toHaveBeenCalledWith(
        expect.objectContaining({ workspaceRoot: "/Users/tester/billing-worker" }),
      );
    });

    it("shows the clone's progress while it runs and clears it after", async () => {
      let finish: (value: unknown) => void = () => undefined;
      provisionGitHubProjectLocally.mockImplementation(
        (input: { source: { operationId: string } }) =>
          new Promise((resolve) => {
            progressListener?.({
              kind: "clone-progress",
              phase: "cloning",
              operationId: input.source.operationId,
              message: "Receiving objects: 40%",
            } as GitHubProjectProvisionProgressEvent);
            finish = resolve;
          }),
      );
      waitForRecoverableProjectInReadModel.mockResolvedValue({
        project: { id: newProjectId },
        snapshot,
      });
      pickClone();

      const running = resolvePendingDraftProject({ threadId, newChatDefault, api });
      await vi.waitFor(() =>
        expect(readPendingCloneProgress(threadId)).toBe("Receiving objects: 40%"),
      );
      finish({ status: "provisioned", projectId: newProjectId });
      await running;

      expect(readPendingCloneProgress(threadId)).toBeNull();
    });

    it("cancels the clone, keeps the pick and reports the cancel as a value", async () => {
      provisionGitHubProjectLocally.mockImplementation(
        (input: { signal: AbortSignal }) =>
          new Promise((_resolve, reject) => {
            input.signal.addEventListener("abort", () => reject(new Error("aborted")));
          }),
      );
      pickClone();

      const running = tryResolvePendingDraftProject({ threadId, newChatDefault, api });
      await vi.waitFor(() => expect(readPendingCloneProgress(threadId)).not.toBeNull());
      expect(cancelPendingDraftProject(threadId)).toBe(true);
      expect(readPendingCloneProgress(threadId)).toBe("Cancelling…");

      await expect(running).resolves.toEqual({ kind: "cancelled" });
      expect(draft()).toMatchObject({ projectId: oldProjectId, pendingProject: { clone } });
      expect(readPendingCloneProgress(threadId)).toBeNull();
      expect(cancelPendingDraftProject(threadId)).toBe(false);
    });

    it("cancels through the signal a caller passes", async () => {
      provisionGitHubProjectLocally.mockImplementation(
        (input: { signal: AbortSignal }) =>
          new Promise((_resolve, reject) => {
            input.signal.addEventListener("abort", () => reject(new Error("aborted")));
          }),
      );
      pickClone();
      const controller = new AbortController();

      const running = tryResolvePendingDraftProject({
        threadId,
        newChatDefault,
        api,
        signal: controller.signal,
      });
      await vi.waitFor(() => expect(readPendingCloneProgress(threadId)).not.toBeNull());
      controller.abort();

      await expect(running).resolves.toEqual({ kind: "cancelled" });
    });

    // A server that committed the clone although the request was cut short by Cancel.
    async function runCancelledAfterCommit(
      run: (input: Parameters<typeof tryResolvePendingDraftProject>[0]) => Promise<unknown>,
    ) {
      const actual = await vi.importActual<typeof import("./githubProjectProvisioning")>(
        "./githubProjectProvisioning",
      );
      let requested = false;
      const provisioningApi = {
        ...api,
        orchestration: {
          getShellSnapshot: vi.fn(() => Promise.resolve({ ...snapshot, projects: [{ id: "p" }] })),
        },
        projects: {
          ...api.projects,
          provisionFromGitHub: vi.fn(
            (_request: unknown, options: { signal: AbortSignal }) =>
              new Promise((_resolve, reject) => {
                requested = true;
                options.signal.addEventListener("abort", () => reject(new Error("aborted")));
              }),
          ),
        },
      } as unknown as NativeApi;
      provisionGitHubProjectLocally.mockImplementation(actual.provisionGitHubProjectLocally);
      waitForRecoverableProjectInReadModel.mockResolvedValue({
        project: { id: newProjectId },
        snapshot,
      });
      pickClone();
      const running = run({ threadId, newChatDefault, api: provisioningApi });
      await vi.waitFor(() => expect(requested).toBe(true));
      cancelPendingDraftProject(threadId);
      return running;
    }

    it("moves the draft to a clone that committed before Cancel, but reports the send as stopped", async () => {
      await expect(runCancelledAfterCommit(tryResolvePendingDraftProject)).resolves.toEqual({
        kind: "resolvedAfterCancel",
        projectId: newProjectId,
      });
      expect(draft()).toMatchObject({ projectId: newProjectId });
      expect(draft()?.pendingProject).toBeUndefined();
    });

    it("keeps resolvePendingDraftProject from reporting a cancelled run as sent", async () => {
      await expect(runCancelledAfterCommit(resolvePendingDraftProject)).rejects.toBeInstanceOf(
        PendingProjectAddedNotSentError,
      );
    });

    it("treats the project that landed after Cancel as the answer to add without a chat", async () => {
      await expect(runCancelledAfterCommit(addPendingProjectWithoutChat)).resolves.toBe(
        newProjectId,
      );
    });

    it("keeps a newer pick made while the clone ran and sends nothing", async () => {
      provisionGitHubProjectLocally.mockResolvedValue({
        status: "provisioned",
        projectId: newProjectId,
      });
      waitForRecoverableProjectInReadModel.mockImplementation(async () => {
        // The person picked another folder while the clone was finishing.
        useComposerDraftStore
          .getState()
          .setDraftPendingProject(threadId, { root: "/work/other", createFolder: false });
        return { project: { id: newProjectId }, snapshot };
      });
      pickClone();

      await expect(
        tryResolvePendingDraftProject({ threadId, newChatDefault, api }),
      ).resolves.toEqual({ kind: "resolvedAfterCancel", projectId: newProjectId });
      expect(draft()?.pendingProject).toMatchObject({ root: "/work/other" });
      expect(draft()).toMatchObject({ projectId: oldProjectId });
    });

    it("recovers the project when the clone was cancelled after the server committed it", async () => {
      const actual = await vi.importActual<typeof import("./githubProjectProvisioning")>(
        "./githubProjectProvisioning",
      );
      let requestedProjectId: string | null = null;
      const provisioningApi = {
        ...api,
        orchestration: {
          getShellSnapshot: vi.fn(() =>
            Promise.resolve({ ...snapshot, projects: [{ id: requestedProjectId }] }),
          ),
        },
        projects: {
          ...api.projects,
          provisionFromGitHub: vi.fn(
            (request: { projectId: string }, options: { signal: AbortSignal }) =>
              new Promise((_resolve, reject) => {
                requestedProjectId = request.projectId;
                options.signal.addEventListener("abort", () => reject(new Error("aborted")));
              }),
          ),
        },
      } as unknown as NativeApi;
      provisionGitHubProjectLocally.mockImplementation(actual.provisionGitHubProjectLocally);
      waitForRecoverableProjectInReadModel.mockResolvedValue({
        project: { id: newProjectId },
        snapshot,
      });
      pickClone();

      const running = resolvePendingDraftProject({
        threadId,
        newChatDefault,
        api: provisioningApi,
      });
      await vi.waitFor(() => expect(requestedProjectId).not.toBeNull());
      cancelPendingDraftProject(threadId);

      await expect(running).rejects.toBeInstanceOf(PendingProjectAddedNotSentError);
      expect(draft()).toMatchObject({ projectId: newProjectId });
      expect(draft()?.pendingProject).toBeUndefined();
    });

    it("refuses to clone when the server cannot provision from GitHub", async () => {
      githubProvisioning.available = false;
      pickClone();

      await expect(
        tryResolvePendingDraftProject({ threadId, newChatDefault, api }),
      ).resolves.toEqual({
        kind: "failed",
        message: "Cloning from GitHub is not available on this computer.",
      });
      expect(provisionGitHubProjectLocally).not.toHaveBeenCalled();
      expect(draft()?.pendingProject).toBeDefined();
    });

    it("adds one project at a time across drafts", async () => {
      const otherThreadId = ThreadId.makeUnsafe("thread-pending-other");
      useComposerDraftStore
        .getState()
        .setProjectDraftThreadId(ProjectId.makeUnsafe("project-other"), otherThreadId);
      provisionGitHubProjectLocally.mockImplementation(
        (input: { signal: AbortSignal }) =>
          new Promise((_resolve, reject) => {
            input.signal.addEventListener("abort", () => reject(new Error("aborted")));
          }),
      );
      pickClone();
      useComposerDraftStore
        .getState()
        .setDraftPendingProject(otherThreadId, { root: "/work/other", createFolder: false });

      const first = tryResolvePendingDraftProject({ threadId, newChatDefault, api });
      await expect(
        tryResolvePendingDraftProject({ threadId: otherThreadId, newChatDefault, api }),
      ).resolves.toEqual({
        kind: "failed",
        message: "Another project is already being added.",
      });
      cancelPendingDraftProject(threadId);
      await expect(first).resolves.toEqual({ kind: "cancelled" });
    });
  });

  it("explains a duplicate-project failure in plain words", async () => {
    createOrRecoverProjectFromPath.mockRejectedValue(
      new Error(
        "Orchestration command invariant failed (project.create): Project 'p' already uses workspace root '/work/new-folder'",
      ),
    );
    useComposerDraftStore
      .getState()
      .setDraftPendingProject(threadId, { root: "/work/new-folder", createFolder: false });

    const outcome = await tryResolvePendingDraftProject({ threadId, newChatDefault, api });

    expect(outcome).toMatchObject({ kind: "failed" });
    expect(outcome.kind === "failed" && outcome.message).toContain("already linked");
  });

  it("files the project in the Space recorded at pick time", async () => {
    createOrRecoverProjectFromPath.mockResolvedValue(createdProjectResult());
    const spaceId = SpaceId.makeUnsafe("space-picked");
    useComposerDraftStore
      .getState()
      .setDraftPendingProject(threadId, { root: "/work/new-folder", createFolder: false, spaceId });

    await resolvePendingDraftProject({ threadId, newChatDefault, api });

    expect(createOrRecoverProjectFromPath).toHaveBeenCalledWith(
      expect.objectContaining({ spaceId }),
    );
  });

  it("falls back to the active Space when the recorded one was deleted since the pick", async () => {
    createOrRecoverProjectFromPath.mockResolvedValue(createdProjectResult());
    const deleted = SpaceId.makeUnsafe("space-deleted");
    const kept = SpaceId.makeUnsafe("space-kept");
    useStore.setState({
      ...useStore.getState(),
      threadsHydrated: true,
      spaces: [{ id: kept }] as never,
    });
    useComposerDraftStore.getState().setDraftPendingProject(threadId, {
      root: "/work/new-folder",
      createFolder: false,
      spaceId: deleted,
    });

    await resolvePendingDraftProject({ threadId, newChatDefault, api });

    const input = createOrRecoverProjectFromPath.mock.calls[0]?.[0] as { spaceId: unknown };
    expect(input.spaceId).not.toBe(deleted);
  });

  it("keeps a recorded Space that still exists, and Void", async () => {
    createOrRecoverProjectFromPath.mockResolvedValue(createdProjectResult());
    const kept = SpaceId.makeUnsafe("space-kept");
    useStore.setState({
      ...useStore.getState(),
      threadsHydrated: true,
      spaces: [{ id: kept }] as never,
    });
    useComposerDraftStore
      .getState()
      .setDraftPendingProject(threadId, { root: "/work/a", createFolder: false, spaceId: kept });
    await resolvePendingDraftProject({ threadId, newChatDefault, api });
    expect(createOrRecoverProjectFromPath).toHaveBeenLastCalledWith(
      expect.objectContaining({ spaceId: kept }),
    );

    useComposerDraftStore.getState().setProjectDraftThreadId(oldProjectId, threadId);
    useComposerDraftStore
      .getState()
      .setDraftPendingProject(threadId, { root: "/work/b", createFolder: false, spaceId: null });
    await resolvePendingDraftProject({ threadId, newChatDefault, api });
    expect(createOrRecoverProjectFromPath).toHaveBeenLastCalledWith(
      expect.objectContaining({ spaceId: null }),
    );
  });

  it("opens the new project in the sidebar, even if its folder was left collapsed before", async () => {
    createOrRecoverProjectFromPath.mockResolvedValue(createdProjectResult());
    useStore.setState({
      ...useStore.getState(),
      projects: [{ id: newProjectId, cwd: "/work/new-folder", expanded: false }] as never,
    });
    useComposerDraftStore
      .getState()
      .setDraftPendingProject(threadId, { root: "/work/new-folder", createFolder: false });

    await resolvePendingDraftProject({ threadId, newChatDefault, api });

    expect(useStore.getState().projects[0]?.expanded).toBe(true);
  });

  it("keeps another draft's text when the resolved project already had a draft", async () => {
    createOrRecoverProjectFromPath.mockResolvedValue(createdProjectResult());
    const otherThreadId = ThreadId.makeUnsafe("thread-with-text");
    const store = useComposerDraftStore.getState();
    store.setProjectDraftThreadId(newProjectId, otherThreadId);
    store.setPrompt(otherThreadId, "do not lose me");
    store.setDraftPendingProject(threadId, { root: "/work/new-folder", createFolder: false });

    await resolvePendingDraftProject({ threadId, newChatDefault, api });

    expect(useComposerDraftStore.getState().draftsByThreadId[otherThreadId]?.prompt).toBe(
      "do not lose me",
    );
    expect(useComposerDraftStore.getState().getDraftThread(otherThreadId)).not.toBeNull();
    expect(draft()).toMatchObject({ projectId: newProjectId });
  });
});
