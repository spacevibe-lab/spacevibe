import { ProjectId, ThreadId, type NativeApi } from "@spacevibe/contracts";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { NewChatDefault } from "../appSettings";
import { useComposerDraftStore } from "../composerDraftStore";
import { resetComposerDraftStore } from "../composerDraftStoreTestFixtures";
import { useStore } from "../store";
import {
  addPendingProjectWithoutChat,
  resolvePendingDraftProject,
  tryResolvePendingDraftProject,
} from "./pendingDraftProject";

const createOrRecoverProjectFromPath = vi.hoisted(() => vi.fn());
const provisionGitHubProjectLocally = vi.hoisted(() => vi.fn());
const waitForRecoverableProjectInReadModel = vi.hoisted(() => vi.fn());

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
const api = {
  orchestration: { getShellSnapshot: vi.fn(() => Promise.resolve(null)) },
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
  });
});
