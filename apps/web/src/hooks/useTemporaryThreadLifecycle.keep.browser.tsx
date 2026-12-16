// FILE: useTemporaryThreadLifecycle.keep.browser.tsx
// Purpose: A kept temporary chat survives leaving it, including after a reload dropped the
//   in-memory marker and only the draft still says the chat is temporary.
// Layer: Browser hook test

import { ProjectId, type ThreadId } from "@spacevibe/contracts";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, render } from "vitest-browser-react";

// Without a server the disposal goes straight to the client-side cleanup.
vi.mock(import("../nativeApi"), async (importOriginal) => ({
  ...(await importOriginal()),
  readNativeApi: () => undefined,
}));

import { useComposerDraftStore } from "../composerDraftStore";
import { useTemporaryThreadStore } from "../temporaryThreadStore";
import {
  keepTemporaryThread,
  setDraftThreadTemporary,
  useTemporaryThreadLifecycle,
} from "./useTemporaryThreadLifecycle";

const temporaryId = "thread-temporary" as ThreadId;
const otherId = "thread-other" as ThreadId;

function Probe(props: { activeThreadId: ThreadId }) {
  useTemporaryThreadLifecycle(props.activeThreadId);
  return null;
}

function registerTemporaryDraft() {
  useComposerDraftStore.getState().registerDraftThread(temporaryId, {
    projectId: ProjectId.makeUnsafe("project-1"),
    entryPoint: "chat",
    createdAt: new Date(0).toISOString(),
    envMode: "local",
  });
  useComposerDraftStore.getState().setDraftThreadContext(temporaryId, { isTemporary: true });
}

beforeEach(() => {
  useComposerDraftStore.setState(useComposerDraftStore.getInitialState(), true);
  useTemporaryThreadStore.setState(useTemporaryThreadStore.getInitialState(), true);
});

afterEach(async () => {
  await cleanup();
  useComposerDraftStore.setState(useComposerDraftStore.getInitialState(), true);
  useTemporaryThreadStore.setState(useTemporaryThreadStore.getInitialState(), true);
});

describe("keepTemporaryThread", () => {
  it("deletes a temporary draft on leave when it was not kept", async () => {
    registerTemporaryDraft();
    const screen = await render(<Probe activeThreadId={temporaryId} />);
    await screen.rerender(<Probe activeThreadId={otherId} />);
    await expect
      .poll(() => useComposerDraftStore.getState().getDraftThread(temporaryId))
      .toBeFalsy();
  });

  it.each([
    ["with the in-memory marker", true],
    ["after a reload dropped the marker", false],
  ])("keeps the chat %s", async (_name, marked) => {
    registerTemporaryDraft();
    if (marked) useTemporaryThreadStore.getState().markTemporaryThread(temporaryId);
    const screen = await render(<Probe activeThreadId={temporaryId} />);

    keepTemporaryThread(temporaryId);
    // Let the store change reach the hook before leaving, as a click does.
    await new Promise((resolve) => setTimeout(resolve, 100));
    await screen.rerender(<Probe activeThreadId={otherId} />);
    await new Promise((resolve) => setTimeout(resolve, 300));

    expect(useComposerDraftStore.getState().getDraftThread(temporaryId)).toBeTruthy();
    expect(useTemporaryThreadStore.getState().temporaryThreadIds[temporaryId]).toBeUndefined();
  });
});

describe("setDraftThreadTemporary", () => {
  it.each([
    ["with the in-memory marker", true],
    ["after a reload dropped the marker", false],
  ])("turning Don't save off keeps the chat %s", async (_name, marked) => {
    registerTemporaryDraft();
    if (marked) useTemporaryThreadStore.getState().markTemporaryThread(temporaryId);
    const screen = await render(<Probe activeThreadId={temporaryId} />);

    setDraftThreadTemporary(temporaryId, false);
    // Let the store change reach the hook before leaving, as a click does.
    await new Promise((resolve) => setTimeout(resolve, 100));
    await screen.rerender(<Probe activeThreadId={otherId} />);
    await new Promise((resolve) => setTimeout(resolve, 300));

    expect(useComposerDraftStore.getState().getDraftThread(temporaryId)).toBeTruthy();
    expect(useComposerDraftStore.getState().getDraftThread(temporaryId)?.isTemporary).not.toBe(
      true,
    );
  });

  it("turning Don't save on still deletes the chat on leave", async () => {
    registerTemporaryDraft();
    useComposerDraftStore.getState().setDraftThreadContext(temporaryId, { isTemporary: false });
    const screen = await render(<Probe activeThreadId={temporaryId} />);

    setDraftThreadTemporary(temporaryId, true);
    await new Promise((resolve) => setTimeout(resolve, 100));
    await screen.rerender(<Probe activeThreadId={otherId} />);
    await expect
      .poll(() => useComposerDraftStore.getState().getDraftThread(temporaryId))
      .toBeFalsy();
  });
});
