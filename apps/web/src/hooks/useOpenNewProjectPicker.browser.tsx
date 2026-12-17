// FILE: useOpenNewProjectPicker.browser.tsx
// Purpose: Every add-project entry opens a new-thread page with the picker open; on a remote
//          workspace route the picker starts on that computer, and inside a remote workspace frame
//          the host takes over.
// Layer: Web browser tests

import { ThreadId } from "@spacevibe/contracts";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { renderHook } from "vitest-browser-react";

vi.mock("../appNavigation", async (importOriginal) => {
  const [original, { createMemoryHistory }] = await Promise.all([
    importOriginal<typeof import("../appNavigation")>(),
    import("@tanstack/react-router"),
  ]);
  return { ...original, appHistory: createMemoryHistory({ initialEntries: ["/"] }) };
});

const handleNewChat = vi.hoisted(() => vi.fn());
vi.mock("./useHandleNewChat", () => ({ useHandleNewChat: () => ({ handleNewChat }) }));

import { appHistory } from "../appNavigation";
import { useNewProjectPickerRequestStore } from "../newProjectPickerRequestStore";
import { useOpenNewProjectPicker } from "./useOpenNewProjectPicker";

const THREAD_ID = ThreadId.makeUnsafe("thread-home-draft");

beforeEach(() => {
  // The new page replaces the route, so the hook must read the computer before it navigates.
  handleNewChat.mockImplementation(async () => {
    appHistory.replace(`/${THREAD_ID}`);
    return { ok: true, threadId: THREAD_ID };
  });
  useNewProjectPickerRequestStore.setState({ request: null });
});

afterEach(() => {
  Reflect.deleteProperty(window.frameElement as object, "spacevibeWorkspace");
  handleNewChat.mockReset();
  appHistory.replace("/");
  useNewProjectPickerRequestStore.setState({ request: null });
});

describe("useOpenNewProjectPicker", () => {
  it("starts the picker on the computer of the remote workspace on screen", async () => {
    appHistory.replace("/remote?environment=build-computer&path=%2Fabc");
    const { result } = await renderHook(() => useOpenNewProjectPicker());
    await result.current();
    expect(useNewProjectPickerRequestStore.getState().request).toMatchObject({
      threadId: THREAD_ID,
      computerId: "build-computer",
    });
  });

  it("an entry's own computer wins over the route", async () => {
    appHistory.replace("/remote?environment=build-computer&path=%2Fabc");
    const { result } = await renderHook(() => useOpenNewProjectPicker());
    await result.current({ computerId: "other-computer" });
    expect(useNewProjectPickerRequestStore.getState().request?.computerId).toBe("other-computer");
  });

  it("asks for no computer anywhere else, and carries the Space", async () => {
    appHistory.replace("/some-thread");
    const { result } = await renderHook(() => useOpenNewProjectPicker());
    await result.current({ spaceId: null });
    const request = useNewProjectPickerRequestStore.getState().request;
    expect(request).toMatchObject({ threadId: THREAD_ID, spaceId: null });
    expect(request).not.toHaveProperty("computerId");
  });

  it("inside a remote workspace frame the host opens the picker, not this page", async () => {
    const createProject = vi.fn();
    // The test page itself runs in a frame; a workspace frame is the one carrying a binding.
    Object.defineProperty(window.frameElement, "spacevibeWorkspace", {
      configurable: true,
      value: { controller: { createProject } },
    });
    const { result } = await renderHook(() => useOpenNewProjectPicker());
    await result.current();
    expect(createProject).toHaveBeenCalledOnce();
    expect(handleNewChat).not.toHaveBeenCalled();
    expect(useNewProjectPickerRequestStore.getState().request).toBeNull();
  });
});
