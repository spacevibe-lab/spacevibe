import { ProjectId, SpaceId, ThreadId } from "@spacevibe/contracts";
import { beforeEach, describe, expect, it } from "vitest";
import { partializeComposerDraftStoreState, useComposerDraftStore } from "./composerDraftStore";
import { normalizeCurrentPersistedComposerDraftStoreState } from "./composerDraftPersistence";
import { resetComposerDraftStore } from "./composerDraftStoreTestFixtures";

const oldProjectId = ProjectId.makeUnsafe("project-old");
const newProjectId = ProjectId.makeUnsafe("project-new");
const threadId = ThreadId.makeUnsafe("thread-pending");
const pending = { root: "/work/new-folder", createFolder: false };

function draft() {
  return useComposerDraftStore.getState().draftThreadsByThreadId[threadId];
}

function roundTrip() {
  const serialized = JSON.stringify(
    partializeComposerDraftStoreState(useComposerDraftStore.getState()),
  );
  return normalizeCurrentPersistedComposerDraftStoreState(JSON.parse(serialized));
}

describe("composerDraftStore pending project", () => {
  beforeEach(() => {
    resetComposerDraftStore();
    useComposerDraftStore.getState().setProjectDraftThreadId(oldProjectId, threadId, {
      envMode: "worktree",
      worktreePath: "/work/old/.worktrees/a",
      branch: "feature/a",
    });
  });

  it("stages the folder on the draft without changing its project", () => {
    useComposerDraftStore.getState().setDraftPendingProject(threadId, pending);

    expect(draft()).toMatchObject({
      projectId: oldProjectId,
      pendingProject: pending,
      workingDirectory: pending.root,
      envMode: "local",
      worktreePath: null,
      branch: null,
    });
  });

  it("drops the folder and its working directory when cleared", () => {
    const store = useComposerDraftStore.getState();
    store.setDraftPendingProject(threadId, pending);
    store.setDraftPendingProject(threadId, null);

    expect(draft()?.pendingProject).toBeUndefined();
    expect(draft()?.workingDirectory).toBeNull();
    expect(draft()?.projectId).toBe(oldProjectId);
  });

  it("leaves a draft without a pending folder untouched when cleared", () => {
    const before = draft();
    useComposerDraftStore.getState().setDraftPendingProject(threadId, null);

    expect(draft()).toBe(before);
  });

  it("clears the folder when the draft moves to a project", () => {
    const store = useComposerDraftStore.getState();
    store.setDraftPendingProject(threadId, pending);
    store.moveDraftThreadToProject(threadId, newProjectId, { envMode: "local" });

    expect(draft()?.projectId).toBe(newProjectId);
    expect(draft()?.pendingProject).toBeUndefined();
    expect(draft()?.workingDirectory).toBeNull();
  });

  it("keeps a working directory of a draft that was not waiting on a folder when it moves", () => {
    const store = useComposerDraftStore.getState();
    store.setDraftThreadContext(threadId, { workingDirectory: "/work/group-folder" });
    store.moveDraftThreadToProject(threadId, newProjectId);

    expect(draft()?.workingDirectory).toBe("/work/group-folder");
  });

  it("persists the folder and restores it", () => {
    useComposerDraftStore.getState().setDraftPendingProject(threadId, {
      root: "/work/missing",
      createFolder: true,
    });

    expect(roundTrip().draftThreadsByThreadId[threadId]?.pendingProject).toMatchObject({
      root: "/work/missing",
      createFolder: true,
    });
  });

  it("puts back what the pick overwrote when the pick is cleared", () => {
    const store = useComposerDraftStore.getState();
    store.setDraftThreadContext(threadId, { workingDirectory: "/work/chosen-root" });
    store.setDraftPendingProject(threadId, pending);
    // Picking again must not record the already-overwritten values as the ones to restore.
    store.setDraftPendingProject(threadId, { root: "/work/other-folder", createFolder: false });
    store.setDraftPendingProject(threadId, null);

    expect(draft()).toMatchObject({
      projectId: oldProjectId,
      envMode: "worktree",
      worktreePath: "/work/old/.worktrees/a",
      branch: "feature/a",
      workingDirectory: "/work/chosen-root",
    });
    expect(draft()?.pendingProject).toBeUndefined();
  });

  it("keeps the restore values and the Space across a reload", () => {
    useComposerDraftStore
      .getState()
      .setDraftPendingProject(threadId, { ...pending, spaceId: SpaceId.makeUnsafe("space-a") });

    const restored = roundTrip().draftThreadsByThreadId[threadId]?.pendingProject;

    expect(restored).toMatchObject({
      spaceId: "space-a",
      restore: { envMode: "worktree", worktreePath: "/work/old/.worktrees/a", branch: "feature/a" },
    });
  });

  it("keeps a recorded Void Space across a reload", () => {
    useComposerDraftStore
      .getState()
      .setDraftPendingProject(threadId, { ...pending, spaceId: null });

    expect(roundTrip().draftThreadsByThreadId[threadId]?.pendingProject?.spaceId).toBeNull();
  });

  it("drops another draft with text only when the move did not ask to keep it", () => {
    const store = useComposerDraftStore.getState();
    const otherThreadId = ThreadId.makeUnsafe("thread-other-with-text");
    store.setProjectDraftThreadId(newProjectId, otherThreadId);
    store.setPrompt(otherThreadId, "keep me");
    store.moveDraftThreadToProject(threadId, newProjectId, { keepReplacedDraftWithContent: true });

    expect(useComposerDraftStore.getState().draftsByThreadId[otherThreadId]?.prompt).toBe(
      "keep me",
    );
    expect(useComposerDraftStore.getState().getDraftThread(otherThreadId)).not.toBeNull();
  });

  it("persists a pending clone and restores it", () => {
    const pending = {
      root: "/Users/tester/billing-worker",
      createFolder: false,
      clone: {
        repository: "acme/billing-worker",
        destinationParent: "/Users/tester",
        directoryName: "billing-worker",
      },
    };
    useComposerDraftStore.getState().setDraftPendingProject(threadId, pending);

    expect(roundTrip().draftThreadsByThreadId[threadId]?.pendingProject).toMatchObject(pending);
  });

  it("drops a malformed clone but keeps the folder", () => {
    const restored = normalizeCurrentPersistedComposerDraftStoreState({
      draftThreadsByThreadId: {
        [threadId]: {
          projectId: oldProjectId,
          createdAt: "2026-01-01T00:00:00.000Z",
          pendingProject: { root: "/work/x", createFolder: false, clone: { repository: "a/b" } },
        },
      },
      projectDraftThreadIdByProjectId: {},
    });

    expect(restored.draftThreadsByThreadId[threadId]?.pendingProject).toEqual({
      root: "/work/x",
      createFolder: false,
    });
  });

  it("persists a draft without the key when nothing is pending", () => {
    const serialized = JSON.parse(
      JSON.stringify(partializeComposerDraftStoreState(useComposerDraftStore.getState())),
    ) as { draftThreadsByThreadId: Record<string, Record<string, unknown>> };

    expect("pendingProject" in serialized.draftThreadsByThreadId[threadId]!).toBe(false);
    expect(roundTrip().draftThreadsByThreadId[threadId]?.pendingProject).toBeUndefined();
  });

  it("ignores a malformed pending folder from storage", () => {
    const restored = normalizeCurrentPersistedComposerDraftStoreState({
      draftThreadsByThreadId: {
        [threadId]: {
          projectId: oldProjectId,
          createdAt: "2026-01-01T00:00:00.000Z",
          pendingProject: { root: "" },
        },
      },
      projectDraftThreadIdByProjectId: {},
    });

    expect(restored.draftThreadsByThreadId[threadId]?.pendingProject).toBeUndefined();
  });
});
