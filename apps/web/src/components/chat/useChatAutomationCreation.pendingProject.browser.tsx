// FILE: useChatAutomationCreation.pendingProject.browser.tsx
// Purpose: A Cancel on a draft's pending project must stop saving a chat-bound automation quietly,
//          not fall through to the thread promotion guard and show an error.
// Layer: Web browser tests

import { ProjectId, ThreadId } from "@spacevibe/contracts";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { renderHook } from "vitest-browser-react";

import { useComposerDraftStore } from "../../composerDraftStore";
import { resetComposerDraftStore } from "../../composerDraftStoreTestFixtures";
import type { Project, Thread } from "../../types";
import { useChatAutomationCreation } from "./useChatAutomationCreation";

const OLD_PROJECT_ID = ProjectId.makeUnsafe("project-old");
const NEW_PROJECT_ID = ProjectId.makeUnsafe("project-new");
const THREAD_ID = ThreadId.makeUnsafe("thread-automation-draft");

const mocks = vi.hoisted(() => ({ resolve: vi.fn(), dispatch: vi.fn(), toast: vi.fn() }));

vi.mock("~/lib/pendingDraftProject", async (original) => ({
  ...(await original<typeof import("~/lib/pendingDraftProject")>()),
  tryResolvePendingDraftProject: mocks.resolve,
}));
vi.mock("~/nativeApi", async (original) => ({
  ...(await original<typeof import("~/nativeApi")>()),
  readNativeApi: () => ({ orchestration: { dispatchCommand: mocks.dispatch } }),
}));
vi.mock("../ui/toast", () => ({ toastManager: { add: mocks.toast } }));

async function prepare() {
  const hook = await renderHook(() =>
    useChatAutomationCreation({
      threadId: THREAD_ID,
      activeProject: { id: OLD_PROJECT_ID, kind: "project", cwd: "/work/old" } as Project,
      newChatDefault: {},
      isServerThread: false,
      activeThread: { id: THREAD_ID, projectId: OLD_PROJECT_ID, title: "Draft" } as Thread,
      activeThreadAssociatedWorktree: {},
      threadNotes: "",
      selectedModelSelection: { provider: "codex", model: "gpt-5" },
      runtimeMode: "full-access",
      interactionMode: "default",
    } as never),
  );
  return hook.result.current.prepareAutomationFormForCreate({
    mode: "heartbeat",
    name: "Nightly",
    prompt: "Check the build",
    targetThreadId: THREAD_ID,
  } as never);
}

beforeEach(() => {
  resetComposerDraftStore();
  useComposerDraftStore
    .getState()
    .setProjectDraftThreadId(OLD_PROJECT_ID, THREAD_ID, { envMode: "local" });
  useComposerDraftStore
    .getState()
    .setDraftPendingProject(THREAD_ID, { root: "/work/new", createFolder: false });
});

afterEach(() => {
  vi.restoreAllMocks();
  mocks.resolve.mockReset();
  mocks.dispatch.mockReset();
  mocks.toast.mockReset();
  resetComposerDraftStore();
});

it("stops quietly when the folder's project creation was cancelled", async () => {
  mocks.resolve.mockResolvedValue({ kind: "cancelled" });
  await expect(prepare()).resolves.toBeNull();
  expect(mocks.dispatch).not.toHaveBeenCalled();
  expect(mocks.toast).not.toHaveBeenCalled();
});

it("stops and says the project was added when Cancel lost the race", async () => {
  mocks.resolve.mockResolvedValue({ kind: "resolvedAfterCancel", projectId: NEW_PROJECT_ID });
  await expect(prepare()).resolves.toBeNull();
  expect(mocks.dispatch).not.toHaveBeenCalled();
  expect(mocks.toast).toHaveBeenCalledOnce();
  expect(mocks.toast).toHaveBeenCalledWith(expect.objectContaining({ title: "Project added" }));
});
