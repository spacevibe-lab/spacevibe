import { ProjectId, ThreadId } from "@spacevibe/contracts";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

import type { NewChatDefault } from "../appSettings";
import { useComposerDraftStore } from "../composerDraftStore";
import { resetComposerDraftStore } from "../composerDraftStoreTestFixtures";
import { dispatchDraftThread } from "./draftThreadDispatch";

const OLD_PROJECT_ID = ProjectId.makeUnsafe("project-old");
const NEW_PROJECT_ID = ProjectId.makeUnsafe("project-new");
const THREAD_ID = ThreadId.makeUnsafe("thread-dispatch-pending");

const mocks = vi.hoisted(() => ({ resolve: vi.fn(), dispatch: vi.fn() }));

vi.mock("./pendingDraftProject", async (original) => ({
  ...(await original<typeof import("./pendingDraftProject")>()),
  tryResolvePendingDraftProject: mocks.resolve,
}));
vi.mock("./composerTurnSettlement", async (original) => ({
  ...(await original<typeof import("./composerTurnSettlement")>()),
  settlePendingComposerTurn: async () => ({ status: "none" }),
}));
vi.mock("../nativeApi", async (original) => ({
  ...(await original<typeof import("../nativeApi")>()),
  readNativeApi: () => ({ orchestration: { dispatchCommand: mocks.dispatch } }),
}));

function dispatch() {
  return dispatchDraftThread({
    threadId: THREAD_ID,
    projectId: OLD_PROJECT_ID,
    thread: null,
    newChatDefault: {} as unknown as NewChatDefault,
    assistantDeliveryMode: "streaming",
  });
}

beforeEach(() => {
  resetComposerDraftStore();
  useComposerDraftStore
    .getState()
    .setProjectDraftThreadId(OLD_PROJECT_ID, THREAD_ID, { envMode: "local" });
  useComposerDraftStore.getState().setPrompt(THREAD_ID, "Build me a thing");
});

afterEach(() => {
  vi.restoreAllMocks();
  mocks.resolve.mockReset();
  mocks.dispatch.mockReset();
  resetComposerDraftStore();
});

it("stops with a cancelled result, sending nothing, when the folder's creation was cancelled", async () => {
  mocks.resolve.mockResolvedValue({ kind: "cancelled" });
  await expect(dispatch()).resolves.toEqual({ kind: "cancelled", projectAdded: false });
  expect(mocks.dispatch).not.toHaveBeenCalled();
  expect(useComposerDraftStore.getState().draftsByThreadId[THREAD_ID]?.prompt).toBe(
    "Build me a thing",
  );
});

it("stops and says the project exists when Cancel lost the race", async () => {
  mocks.resolve.mockResolvedValue({ kind: "resolvedAfterCancel", projectId: NEW_PROJECT_ID });
  await expect(dispatch()).resolves.toEqual({ kind: "cancelled", projectAdded: true });
  expect(mocks.dispatch).not.toHaveBeenCalled();
});
