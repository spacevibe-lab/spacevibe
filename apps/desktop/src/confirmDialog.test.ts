import type { BrowserWindow } from "electron";
import { EventEmitter } from "node:events";
import { beforeEach, describe, expect, it, vi } from "vitest";

const { showMessageBoxMock } = vi.hoisted(() => ({
  showMessageBoxMock: vi.fn(),
}));

vi.mock("electron", () => ({
  dialog: {
    showMessageBox: showMessageBoxMock,
  },
}));

import type { ConfirmRequest } from "@spacevibe/contracts";
import {
  confirmInDesktop,
  guardDesktopWindowClose,
  showDesktopConfirmDialog,
} from "./confirmDialog";
import { makeRendererConfirmBroker, type RendererConfirmBroker } from "./rendererConfirm";

describe("showDesktopConfirmDialog", () => {
  beforeEach(() => {
    showMessageBoxMock.mockReset();
  });

  it("returns false and does not open a dialog for empty messages", async () => {
    const result = await showDesktopConfirmDialog("   ", null);

    expect(result).toBe(false);
    expect(showMessageBoxMock).not.toHaveBeenCalled();
  });

  it("opens a dialog for the focused window and returns true on confirm", async () => {
    const ownerWindow = { id: 1 } as BrowserWindow;
    showMessageBoxMock.mockResolvedValue({ response: 1 });

    const result = await showDesktopConfirmDialog("Delete worktree?", ownerWindow);

    expect(result).toBe(true);
    expect(showMessageBoxMock).toHaveBeenCalledWith(
      ownerWindow,
      expect.objectContaining({
        buttons: ["No", "Yes"],
        message: "Delete worktree?",
      }),
    );
  });

  it("opens an app-level dialog when there is no focused window", async () => {
    showMessageBoxMock.mockResolvedValue({ response: 0 });

    const result = await showDesktopConfirmDialog("Delete worktree?", null);

    expect(result).toBe(false);
    expect(showMessageBoxMock).toHaveBeenCalledWith(
      expect.objectContaining({
        buttons: ["No", "Yes"],
        message: "Delete worktree?",
      }),
    );
  });
});

describe("guardDesktopWindowClose", () => {
  beforeEach(() => {
    showMessageBoxMock.mockReset();
  });

  function createWindow(shouldConfirm = () => true) {
    const window = Object.assign(new EventEmitter(), {
      isDestroyed: () => false,
      close: vi.fn(() => {
        const event = { preventDefault: vi.fn() };
        window.emit("close", event);
        return event;
      }),
    });
    guardDesktopWindowClose(
      window as unknown as BrowserWindow,
      "Close the SpaceVibe window?",
      shouldConfirm,
    );
    return window;
  }

  it("keeps the window open on cancel and asks again before allowing one close", async () => {
    showMessageBoxMock
      .mockResolvedValueOnce({ response: 0 })
      .mockResolvedValueOnce({ response: 1 });
    const window = createWindow();
    expect(window.close().preventDefault).toHaveBeenCalledOnce();
    await vi.waitFor(() => expect(showMessageBoxMock).toHaveBeenCalledTimes(1));
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(window.close).toHaveBeenCalledTimes(1);
    window.close();
    await vi.waitFor(() => expect(window.close).toHaveBeenCalledTimes(3));
    expect(window.close.mock.results[2]?.value.preventDefault).not.toHaveBeenCalled();
  });

  it("coalesces repeated close attempts while confirmation is open", async () => {
    let confirm: ((result: { response: number }) => void) | undefined;
    showMessageBoxMock.mockImplementation(
      () =>
        new Promise((resolve) => {
          confirm = resolve;
        }),
    );
    const window = createWindow();
    window.close();
    window.close();
    expect(showMessageBoxMock).toHaveBeenCalledOnce();
    confirm?.({ response: 1 });
    await vi.waitFor(() => expect(window.close).toHaveBeenCalledTimes(3));
  });

  it("allows shutdown and updater-owned closes without a prompt", () => {
    const window = createWindow(() => false);
    expect(window.close().preventDefault).not.toHaveBeenCalled();
    expect(showMessageBoxMock).not.toHaveBeenCalled();
  });

  it("asks again when another close handler vetoes the confirmed attempt", async () => {
    showMessageBoxMock
      .mockResolvedValueOnce({ response: 1 })
      .mockResolvedValueOnce({ response: 0 });
    const window = createWindow();
    window.on("close", (event) => event.preventDefault());

    window.close();
    await vi.waitFor(() => expect(window.close).toHaveBeenCalledTimes(2));
    expect(window.close.mock.results[1]?.value.preventDefault).toHaveBeenCalledOnce();

    window.close();
    await vi.waitFor(() => expect(showMessageBoxMock).toHaveBeenCalledTimes(2));
    expect(window.close).toHaveBeenCalledTimes(3);
  });
});

describe("confirmInDesktop", () => {
  const request: ConfirmRequest = {
    title: "Quit SpaceVibe?",
    body: "Chats keep running.",
    confirmLabel: "Quit",
  };

  function createWindow(destroyed = false) {
    return Object.assign(new EventEmitter(), {
      isDestroyed: () => destroyed,
      webContents: Object.assign(new EventEmitter(), {
        isDestroyed: () => destroyed,
        send: vi.fn(),
      }),
    });
  }

  function createBroker(answer: boolean | null) {
    const ask = vi.fn<RendererConfirmBroker["ask"]>(async () => answer);
    return { ask, receiveResponse: vi.fn() } satisfies RendererConfirmBroker;
  }

  beforeEach(() => {
    showMessageBoxMock.mockReset();
  });

  it("asks the window's renderer and uses its answer without a native box", async () => {
    const window = createWindow();
    const broker = createBroker(true);

    await expect(
      confirmInDesktop(request, window as unknown as BrowserWindow, broker),
    ).resolves.toBe(true);

    expect(broker.ask).toHaveBeenCalledOnce();
    const input = broker.ask.mock.calls[0]![0];
    expect(input.request).toEqual(request);
    input.send({ requestId: "r1", request });
    expect(window.webContents.send).toHaveBeenCalledWith("desktop:confirm-request", {
      requestId: "r1",
      request,
    });
    expect(showMessageBoxMock).not.toHaveBeenCalled();
  });

  it("keeps a renderer's no", async () => {
    await expect(
      confirmInDesktop(request, createWindow() as unknown as BrowserWindow, createBroker(false)),
    ).resolves.toBe(false);
    expect(showMessageBoxMock).not.toHaveBeenCalled();
  });

  it("falls back to the native No/Yes box when the renderer cannot show it", async () => {
    showMessageBoxMock.mockResolvedValue({ response: 1 });
    const window = createWindow();

    await expect(
      confirmInDesktop(request, window as unknown as BrowserWindow, createBroker(null)),
    ).resolves.toBe(true);

    expect(showMessageBoxMock).toHaveBeenCalledWith(
      window,
      expect.objectContaining({
        buttons: ["No", "Yes"],
        message: "Quit SpaceVibe?\nChats keep running.",
      }),
    );
  });

  it("goes native without asking when there is no window or it is destroyed", async () => {
    showMessageBoxMock.mockResolvedValue({ response: 0 });
    const broker = createBroker(true);

    await expect(confirmInDesktop(request, null, broker)).resolves.toBe(false);
    await expect(
      confirmInDesktop(request, createWindow(true) as unknown as BrowserWindow, broker),
    ).resolves.toBe(false);

    expect(broker.ask).not.toHaveBeenCalled();
    expect(showMessageBoxMock).toHaveBeenCalledTimes(2);
  });

  it("splits a plain message into a title and body for the renderer", async () => {
    const broker = createBroker(true);
    await confirmInDesktop(
      "Quit SpaceVibe?\nChats keep running.",
      createWindow() as unknown as BrowserWindow,
      broker,
    );
    expect(broker.ask.mock.calls[0]![0].request).toEqual({
      title: "Quit SpaceVibe?",
      body: "Chats keep running.",
      confirmLabel: "Confirm",
    });
  });
});

describe("confirmInDesktop after the renderer acked", () => {
  const request: ConfirmRequest = { title: "Close window?", confirmLabel: "Close window" };

  function createWindow() {
    return Object.assign(new EventEmitter(), {
      isDestroyed: () => false,
      webContents: Object.assign(new EventEmitter(), {
        isDestroyed: () => false,
        send: vi.fn(),
      }),
    });
  }

  function askAndAck() {
    const window = createWindow();
    const broker = makeRendererConfirmBroker(() => "r1");
    const answer = confirmInDesktop(request, window as unknown as BrowserWindow, broker);
    broker.receiveResponse({ requestId: "r1", phase: "ready" });
    return { window, answer };
  }

  beforeEach(() => {
    showMessageBoxMock.mockReset();
  });

  it.each([
    ["render-process-gone", []],
    ["destroyed", []],
    ["did-start-navigation", [{ isMainFrame: true, isSameDocument: false }]],
  ] as const)("answers no when the page raises %s", async (eventName, args) => {
    const { window, answer } = askAndAck();
    window.webContents.emit(eventName, ...args);
    await expect(answer).resolves.toBe(false);
    expect(showMessageBoxMock).not.toHaveBeenCalled();
    expect(window.webContents.listenerCount(eventName)).toBe(0);
  });

  it.each([
    ["a subframe load", "did-start-loading", []],
    [
      "a subframe navigation",
      "did-start-navigation",
      [{ isMainFrame: false, isSameDocument: false }],
    ],
    [
      "a same-document navigation",
      "did-start-navigation",
      [{ isMainFrame: true, isSameDocument: true }],
    ],
  ] as const)("keeps the acked confirm open on %s", async (_label, eventName, args) => {
    const { window, answer } = askAndAck();
    let settled = false;
    void answer.then(() => (settled = true));
    window.webContents.emit(eventName, ...args);
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(settled).toBe(false);
    window.emit("closed");
    await expect(answer).resolves.toBe(false);
  });

  it("lets the next window close through after a reload ended the pending confirm", async () => {
    const window = createWindow();
    const broker = makeRendererConfirmBroker(() => "r1");
    guardDesktopWindowClose(
      window as unknown as BrowserWindow,
      "Close the SpaceVibe window?",
      () => true,
      (message, closing) => confirmInDesktop(message, closing as unknown as BrowserWindow, broker),
    );
    const close = () => {
      const event = { preventDefault: vi.fn() };
      window.emit("close", event);
      return event;
    };

    expect(close().preventDefault).toHaveBeenCalledOnce();
    broker.receiveResponse({ requestId: "r1", phase: "ready" });
    window.webContents.emit("did-start-navigation", { isMainFrame: true, isSameDocument: false });
    await new Promise((resolve) => setTimeout(resolve, 0));

    // Pending is cleared: this close asks again instead of being swallowed for good.
    const sent = window.webContents.send.mock.calls.length;
    expect(close().preventDefault).toHaveBeenCalledOnce();
    expect(window.webContents.send.mock.calls.length).toBe(sent + 1);
  });
});
