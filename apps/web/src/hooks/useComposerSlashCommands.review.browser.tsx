// FILE: useComposerSlashCommands.review.browser.tsx
// Purpose: A native /review from a draft whose picked folder is not a project yet must never file
//          the review under the draft's old project when the folder's creation was cancelled.
// Layer: Web browser tests
// Depends on: useComposerSlashCommands, the draft store, a mocked pending-project resolver.

import { ProjectId, ThreadId } from "@spacevibe/contracts";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { renderHook } from "vitest-browser-react";

import { useComposerDraftStore } from "../composerDraftStore";
import { resetComposerDraftStore } from "../composerDraftStoreTestFixtures";
import type { Project, Thread } from "../types";
import { useComposerSlashCommands } from "./useComposerSlashCommands";

const OLD_PROJECT_ID = ProjectId.makeUnsafe("project-old");
const NEW_PROJECT_ID = ProjectId.makeUnsafe("project-new");
const THREAD_ID = ThreadId.makeUnsafe("thread-review-draft");

const mocks = vi.hoisted(() => ({
  resolve: vi.fn(),
  dispatch: vi.fn(),
  toast: vi.fn(),
}));

vi.mock("../lib/pendingDraftProject", async (original) => ({
  ...(await original<typeof import("../lib/pendingDraftProject")>()),
  tryResolvePendingDraftProject: mocks.resolve,
}));
vi.mock("../nativeApi", async (original) => ({
  ...(await original<typeof import("../nativeApi")>()),
  readNativeApi: () => ({
    orchestration: { dispatchCommand: mocks.dispatch, getShellSnapshot: vi.fn() },
  }),
}));
vi.mock("../components/ui/toast", () => ({ toastManager: { add: mocks.toast } }));

async function startReview() {
  const hook = await renderHook(() =>
    useComposerSlashCommands({
      activeProject: { id: OLD_PROJECT_ID, kind: "project", cwd: "/work/old" } as Project,
      activeThread: {
        id: THREAD_ID,
        title: "Draft",
        projectId: OLD_PROJECT_ID,
        branch: null,
        worktreePath: null,
        workingDirectory: "/work/old",
      } as unknown as Thread,
      activeRootBranch: null,
      newChatDefault: {},
      selectedProvider: "codex",
      selectedModelSelection: { provider: "codex", model: "gpt-5" },
      runtimeMode: "full-access",
      threadId: THREAD_ID,
      syncServerShellSnapshot: vi.fn(),
      navigateToThread: vi.fn(),
      editorActions: { scheduleComposerFocus: vi.fn(), setComposerPromptValue: vi.fn() },
      providerNativeCommands: [],
      sidechatTargetProviders: [],
    } as never),
  );
  await hook.result.current.handleReviewTargetSelection("changes");
}

function threadCreates() {
  return mocks.dispatch.mock.calls.filter(([command]) => command.type === "thread.create");
}

beforeEach(() => {
  resetComposerDraftStore();
  useComposerDraftStore
    .getState()
    .setProjectDraftThreadId(OLD_PROJECT_ID, THREAD_ID, { envMode: "local" });
});

afterEach(() => {
  vi.restoreAllMocks();
  mocks.resolve.mockReset();
  mocks.dispatch.mockReset();
  mocks.toast.mockReset();
  resetComposerDraftStore();
});

it("sends nothing when the folder's project creation was cancelled", async () => {
  useComposerDraftStore
    .getState()
    .setDraftPendingProject(THREAD_ID, { root: "/work/new", createFolder: false });
  mocks.resolve.mockResolvedValue({ kind: "cancelled" });
  await startReview();
  expect(mocks.dispatch).not.toHaveBeenCalled();
  // A cancel is the person's own choice: it stops quietly, with no error toast.
  expect(mocks.toast).not.toHaveBeenCalled();
});

it("sends nothing and says so when Cancel lost the race with the clone", async () => {
  mocks.resolve.mockResolvedValue({ kind: "resolvedAfterCancel", projectId: NEW_PROJECT_ID });
  await startReview();
  expect(mocks.dispatch).not.toHaveBeenCalled();
  expect(mocks.toast).toHaveBeenCalledWith(expect.objectContaining({ title: "Project added" }));
});

it("refuses to create the review thread while the draft still has a pending folder", async () => {
  useComposerDraftStore
    .getState()
    .setDraftPendingProject(THREAD_ID, { root: "/work/new", createFolder: false });
  mocks.resolve.mockResolvedValue({ kind: "none" });
  await startReview();
  expect(threadCreates()).toHaveLength(0);
  expect(mocks.toast).toHaveBeenCalledWith(expect.objectContaining({ type: "error" }));
});
