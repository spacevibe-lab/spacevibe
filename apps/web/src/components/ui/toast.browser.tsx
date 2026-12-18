import { ThreadId } from "@spacevibe/contracts";
import { flushSync } from "react-dom";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { page, userEvent } from "vitest/browser";

import "../../index.css";

const route = vi.hoisted(() => ({ threadId: "toast-thread" }));
vi.mock("@tanstack/react-router", () => ({ useParams: () => route.threadId }));
vi.mock("../../hooks/useDiffRouteSearch", () => ({ useDiffRouteSearch: () => ({}) }));

import { Dialog, DialogHeader, DialogPopup, DialogTitle } from "./dialog";
import { ToastProvider, toastManager } from "./toast";
import {
  registerComposerElement,
  registerMainColumnElement,
  startMainColumnStage,
} from "~/lib/mainColumnStage";
import { buildGitActionFailureToast } from "../GitActionsControl.logic";

let root: Root;
let host: HTMLDivElement;

function renderToasts() {
  flushSync(() =>
    root.render(
      <ToastProvider>
        <button data-testid="outside">Outside the toast</button>
      </ToastProvider>,
    ),
  );
}

function dismissButton(): HTMLButtonElement {
  return document.querySelector<HTMLButtonElement>('[data-slot="toast-close"]')!;
}

function addTimedToast(onClose: () => void) {
  flushSync(() =>
    toastManager.add({
      title: "Thread notice",
      timeout: 0,
      onClose,
      data: { threadId: ThreadId.makeUnsafe("toast-thread"), dismissAfterVisibleMs: 1_000 },
    }),
  );
}

it("shows the failed Git step and copyable error until dismissed", async () => {
  const message = "Codex authentication failed (401 Unauthorized). Check credentials in Settings.";
  flushSync(() =>
    toastManager.add(
      buildGitActionFailureToast({
        message,
        phase: "pr",
        threadId: ThreadId.makeUnsafe("toast-thread"),
      }),
    ),
  );
  expect(document.querySelector('[data-slot="toast-description"]')?.textContent).toBe(message);
  expect(document.querySelector('[data-slot="toast-title"]')?.textContent).toBe(
    "PR creation failed",
  );
  expect(document.querySelector('button[aria-label="Copy error message"]')).not.toBeNull();
  await vi.advanceTimersByTimeAsync(20_000);
  expect(document.querySelector('[data-slot="toast-description"]')?.textContent).toBe(message);
});

beforeEach(() => {
  route.threadId = "toast-thread";
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout", "Date"] });
  vi.spyOn(document, "hasFocus").mockReturnValue(true);
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
  renderToasts();
});

afterEach(() => {
  flushSync(() => root.unmount());
  host.remove();
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe("toast focus and visible lifetime", () => {
  it("shows the failure reason on an error toast without actions", () => {
    flushSync(() =>
      toastManager.add({
        type: "error",
        title: "Could not send the pull request to an agent",
        description: "This PR branch is already checked out in another worktree.",
        timeout: 0,
      }),
    );
    const description = document.querySelector<HTMLElement>('[data-slot="toast-description"]');
    expect(description).not.toBeNull();
    expect(description?.textContent).toBe(
      "This PR branch is already checked out in another worktree.",
    );
  });

  it("pauses while a toast control has focus and resumes the remaining visible time", async () => {
    const onClose = vi.fn();
    addTimedToast(onClose);
    await vi.advanceTimersByTimeAsync(400);
    dismissButton().focus();
    await vi.advanceTimersByTimeAsync(2_000);
    expect(onClose).not.toHaveBeenCalled();

    host.querySelector<HTMLButtonElement>("button")!.focus();
    await vi.advanceTimersByTimeAsync(599);
    expect(onClose).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(1);
    expect(onClose).toHaveBeenCalledOnce();
  });

  it("does not restart a hidden thread's timer from a queued focus event", async () => {
    const onClose = vi.fn();
    addTimedToast(onClose);
    dismissButton().focus();
    await Promise.resolve();

    // Focusing navigation and changing route can happen in the same event.
    host.querySelector<HTMLButtonElement>("button")!.focus();
    route.threadId = "another-thread";
    renderToasts();
    await vi.advanceTimersByTimeAsync(2_000);
    expect(onClose).not.toHaveBeenCalled();

    route.threadId = "toast-thread";
    renderToasts();
    await vi.advanceTimersByTimeAsync(1_000);
    expect(onClose).toHaveBeenCalledOnce();
  });

  it("keeps the dismiss control accessible while focused and runs its callback once", async () => {
    const onClose = vi.fn();
    flushSync(() => toastManager.add({ title: "Notice", timeout: 0, data: { onClose } }));
    const button = dismissButton();
    flushSync(() => button.focus());
    expect(button.getAttribute("aria-hidden")).not.toBe("true");
    flushSync(() => button.click());
    await Promise.resolve();
    expect(onClose).toHaveBeenCalledOnce();
  });

  it("waits for archive undo, then clears focus before closing", async () => {
    let finishUndo!: (restored: boolean) => void;
    const onClose = vi.fn();
    const onNoUndo = vi.fn();
    flushSync(() =>
      toastManager.add({
        timeout: 0,
        onClose,
        data: {
          dismissAfterVisibleMs: 1_000,
          archiveUndo: {
            onUndo: () =>
              new Promise<boolean>((resolve) => {
                finishUndo = resolve;
              }),
            onViewArchived: () => {},
            onNoUndo,
          },
        },
      }),
    );
    const undo = Array.from(document.querySelectorAll("button")).find(
      (button) => button.textContent === "Undo",
    )!;
    flushSync(() => {
      undo.focus();
      undo.click();
    });
    expect(dismissButton().disabled).toBe(true);
    dismissButton().click();
    expect(onNoUndo).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(2_000);
    expect(onClose).not.toHaveBeenCalled();
    finishUndo(true);
    await vi.advanceTimersByTimeAsync(0);
    expect(onClose).toHaveBeenCalledOnce();
    expect(onNoUndo).not.toHaveBeenCalled();
    expect(document.activeElement).not.toBe(undo);
  });

  it("shows the dismiss control as disabled while archive undo is pending", () => {
    flushSync(() =>
      toastManager.add({
        timeout: 0,
        data: {
          archiveUndo: {
            onUndo: () => new Promise<boolean>(() => {}),
            onViewArchived: () => {},
            onNoUndo: () => {},
          },
        },
      }),
    );
    const undo = Array.from(document.querySelectorAll("button")).find(
      (button) => button.textContent === "Undo",
    )!;
    flushSync(() => undo.click());
    const button = dismissButton();
    expect(button.disabled).toBe(true);
  });

  it("starts archive cleanup only after the Undo toast's visible lifetime", async () => {
    const onNoUndo = vi.fn();
    flushSync(() =>
      toastManager.add({
        timeout: 0,
        data: {
          dismissAfterVisibleMs: 1_000,
          archiveUndo: { onUndo: () => true, onViewArchived: () => {}, onNoUndo },
        },
      }),
    );
    dismissButton().focus();
    await vi.advanceTimersByTimeAsync(2_000);
    expect(onNoUndo).not.toHaveBeenCalled();
    host.querySelector<HTMLButtonElement>('button[data-testid="outside"]')!.focus();
    await vi.advanceTimersByTimeAsync(1_000);
    expect(onNoUndo).toHaveBeenCalledOnce();
  });
});

// Real time, not fake: CSS transitions and Base UI's exit wait on the animation clock.
const settle = async (ms = 450) => {
  const start = performance.now();
  while (performance.now() - start < ms) {
    await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
  }
};

const nextFrames = async () => {
  for (let index = 0; index < 3; index += 1) {
    await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
  }
};

const islandViewport = () => document.querySelector<HTMLElement>('[data-slot="toast-viewport"]')!;

const islandToggle = () =>
  document.querySelector<HTMLButtonElement>('[data-slot="toast-island-toggle"]');

// Shown messages; collapsed ones stay mounted with display none.
const shownMessages = () =>
  Array.from(
    document.querySelectorAll<HTMLElement>(
      '[data-slot="toast-island-list"] > [data-island-hidden]',
    ),
  ).length === 0
    ? Array.from(document.querySelectorAll<HTMLElement>('[data-slot="toast-island-list"] > *'))
    : Array.from(
        document.querySelectorAll<HTMLElement>('[data-slot="toast-island-list"] > *'),
      ).filter((element) => !element.hasAttribute("data-island-hidden"));

function addMessages(...titles: string[]) {
  for (const title of titles) {
    flushSync(() => toastManager.add({ title, timeout: 0 }));
  }
}

describe("messages island", () => {
  let stopStage: (() => void) | null = null;
  let composer: HTMLElement;
  let unregisterComposer: (() => void) | null = null;

  const mountComposer = () => {
    composer = document.createElement("div");
    composer.style.cssText = "position:fixed;left:120px;width:520px;top:480px;height:140px";
    document.body.append(composer);
    unregisterComposer = registerComposerElement(composer);
  };

  beforeEach(async () => {
    await page.viewport(1000, 700);
    // The real pointer stays wherever an earlier test file clicked. Over the island it counts as
    // hover and pauses every countdown, so park it in the top-left corner, away from the island.
    const corner = document.createElement("div");
    corner.style.cssText = "position:fixed;left:0;top:0;width:4px;height:4px";
    document.body.append(corner);
    await userEvent.hover(corner);
    corner.remove();
    stopStage = startMainColumnStage();
  });

  afterEach(() => {
    unregisterComposer?.();
    unregisterComposer = null;
    composer?.remove();
    stopStage?.();
    stopStage = null;
  });

  it("docks 8px above the composer and matches its width", async () => {
    mountComposer();
    addMessages("Saved");
    await nextFrames();
    const rect = islandViewport().getBoundingClientRect();
    expect(rect.bottom).toBeCloseTo(480 - 8, 0);
    expect(rect.left).toBeCloseTo(120, 0);
    expect(rect.width).toBeCloseTo(520, 0);
    const card = shownMessages()[0]!.getBoundingClientRect();
    expect(card.width).toBeCloseTo(520, 0);
  });

  it("follows the focused composer in split view, else the widest", async () => {
    mountComposer();
    const narrow = document.createElement("div");
    narrow.style.cssText = "position:fixed;left:700px;width:240px;top:520px;height:100px";
    const input = document.createElement("input");
    narrow.append(input);
    document.body.append(narrow);
    const unregisterNarrow = registerComposerElement(narrow);
    try {
      addMessages("Saved");
      await nextFrames();
      expect(islandViewport().getBoundingClientRect().left).toBeCloseTo(120, 0);
      input.focus();
      await nextFrames();
      expect(islandViewport().getBoundingClientRect().left).toBeCloseTo(700, 0);
      expect(islandViewport().getBoundingClientRect().bottom).toBeCloseTo(520 - 8, 0);
    } finally {
      unregisterNarrow();
      narrow.remove();
    }
  });

  it("sits 16px above the column bottom when the page has no composer", async () => {
    const column = document.createElement("div");
    column.style.cssText = "position:fixed;left:200px;width:600px;top:0;height:500px";
    document.body.append(column);
    const unregisterColumn = registerMainColumnElement(column);
    try {
      addMessages("Saved");
      await nextFrames();
      const rect = islandViewport().getBoundingClientRect();
      expect(rect.bottom).toBeCloseTo(500 - 16, 0);
      const card = shownMessages()[0]!.getBoundingClientRect();
      expect(card.left + card.width / 2).toBeCloseTo(500, 0);
    } finally {
      unregisterColumn();
      column.remove();
    }
  });

  it("centres at the chat width in a wide column and never exceeds the column minus 32px", async () => {
    document.documentElement.style.setProperty("--app-chat-max-width", "400px");
    const column = document.createElement("div");
    column.style.cssText = "position:fixed;left:200px;width:700px;top:0;height:500px";
    document.body.append(column);
    const unregisterColumn = registerMainColumnElement(column);
    try {
      addMessages("Saved");
      await nextFrames();
      const rect = islandViewport().getBoundingClientRect();
      expect(rect.width).toBeCloseTo(400, 0);
      expect(rect.left + rect.width / 2).toBeCloseTo(550, 0);
      expect(rect.bottom).toBeCloseTo(500 - 16, 0);
      document.documentElement.style.setProperty("--app-chat-max-width", "100%");
      await nextFrames();
      const full = islandViewport().getBoundingClientRect();
      expect(full.width).toBeCloseTo(700 - 32, 0);
      expect(full.left).toBeCloseTo(216, 0);
    } finally {
      document.documentElement.style.removeProperty("--app-chat-max-width");
      unregisterColumn();
      column.remove();
    }
  });

  it("centres in the window at the chat width when no column is published", async () => {
    document.documentElement.style.setProperty("--app-chat-max-width", "400px");
    try {
      addMessages("Saved");
      await nextFrames();
      const rect = islandViewport().getBoundingClientRect();
      expect(rect.width).toBeCloseTo(400, 0);
      expect(rect.left + rect.width / 2).toBeCloseTo(500, 0);
      expect(rect.bottom).toBeCloseTo(700 - 16, 0);
      expect(rect.left).toBeGreaterThanOrEqual(0);
      expect(rect.right).toBeLessThanOrEqual(1000);
    } finally {
      document.documentElement.style.removeProperty("--app-chat-max-width");
    }
  });

  it("shows two messages in full and a third behind +1, newest nearest the composer", async () => {
    mountComposer();
    addMessages("First", "Second", "Third");
    await nextFrames();
    const toggle = islandToggle()!;
    expect(toggle.getAttribute("aria-label")).toBe("Show 1 more message");
    expect(toggle.textContent).toBe("+1");
    const shown = shownMessages();
    expect(shown.map((element) => element.textContent)).toEqual([
      expect.stringContaining("Second"),
      expect.stringContaining("Third"),
    ]);
    await settle();
    expect(shown[1]!.getBoundingClientRect().bottom).toBeCloseTo(480 - 8, 0);

    flushSync(() => toggle.click());
    await nextFrames();
    expect(shownMessages()).toHaveLength(3);
    expect(islandToggle()!.getAttribute("aria-expanded")).toBe("true");

    flushSync(() => islandToggle()!.click());
    await nextFrames();
    expect(shownMessages()).toHaveLength(2);
    expect(islandToggle()!.textContent).toBe("+1");
  });

  it("re-evaluates the count when a message is dismissed", async () => {
    mountComposer();
    addMessages("First", "Second", "Third", "Fourth");
    await nextFrames();
    expect(islandToggle()!.textContent).toBe("+2");
    const newest = shownMessages()[1]!;
    flushSync(() => newest.querySelector<HTMLButtonElement>('[data-slot="toast-close"]')!.click());
    await vi.advanceTimersByTimeAsync(1_000);
    await settle();
    expect(islandToggle()!.textContent).toBe("+1");
  });

  it("keeps an error until dismissed and closes an info message at 8 seconds", async () => {
    mountComposer();
    flushSync(() => toastManager.add({ type: "error", title: "Broke" }));
    flushSync(() => toastManager.add({ type: "info", title: "Heads up" }));
    await vi.advanceTimersByTimeAsync(7_900);
    expect(document.body.textContent).toContain("Heads up");
    await vi.advanceTimersByTimeAsync(200);
    await settle();
    expect(document.body.textContent).not.toContain("Heads up");
    await vi.advanceTimersByTimeAsync(60_000);
    expect(document.body.textContent).toContain("Broke");
  });

  it("keeps a timeout the caller set on an error message", async () => {
    mountComposer();
    flushSync(() => toastManager.add({ type: "error", title: "Short lived", timeout: 2_000 }));
    await vi.advanceTimersByTimeAsync(2_200);
    await settle();
    expect(document.body.textContent).not.toContain("Short lived");
  });

  it("pauses the countdown while the pointer is over the island", async () => {
    mountComposer();
    flushSync(() => toastManager.add({ type: "info", title: "Heads up" }));
    await vi.advanceTimersByTimeAsync(4_000);
    const viewport = islandViewport();
    flushSync(() => {
      viewport.dispatchEvent(new MouseEvent("mouseover", { bubbles: true, relatedTarget: null }));
      viewport.dispatchEvent(new MouseEvent("mousemove", { bubbles: true }));
    });
    await vi.advanceTimersByTimeAsync(30_000);
    expect(document.body.textContent).toContain("Heads up");
    flushSync(() =>
      viewport.dispatchEvent(
        new MouseEvent("mouseout", { bubbles: true, relatedTarget: document.body }),
      ),
    );
    await vi.advanceTimersByTimeAsync(3_900);
    expect(document.body.textContent).toContain("Heads up");
    await vi.advanceTimersByTimeAsync(1_500);
    await settle();
    expect(document.body.textContent).not.toContain("Heads up");
  });

  describe("with a dialog open", () => {
    const renderWithDialog = (popupHeight: number | null) =>
      flushSync(() =>
        root.render(
          <ToastProvider>
            <Dialog open>
              <DialogPopup
                className="max-w-sm"
                style={popupHeight ? { height: popupHeight } : undefined}
              >
                <DialogHeader>
                  <DialogTitle>Stage dialog</DialogTitle>
                </DialogHeader>
              </DialogPopup>
            </Dialog>
          </ToastProvider>,
        ),
      );

    it("ends the stage above the island and leaves the stack alone when the dialog fits", async () => {
      mountComposer();
      renderWithDialog(null);
      addMessages("First", "Second", "Third");
      await nextFrames();
      await nextFrames();
      const stage = document.querySelector<HTMLElement>('[data-slot="dialog-viewport"]')!;
      const islandTop = islandViewport().getBoundingClientRect().top;
      expect(stage.getBoundingClientRect().bottom).toBeLessThanOrEqual(islandTop + 1);
      expect(
        Number.parseFloat(document.documentElement.style.getPropertyValue("--message-island-top")),
      ).toBeCloseTo(islandTop, 0);
      expect(shownMessages()).toHaveLength(2);
      expect(
        document.querySelector('[data-slot="dialog-popup"]')!.getBoundingClientRect().bottom,
      ).toBeLessThanOrEqual(islandTop);
    });

    it("collapses to the newest message when the dialog needs the room", async () => {
      mountComposer();
      renderWithDialog(560);
      addMessages("First", "Second", "Third");
      await nextFrames();
      await nextFrames();
      await nextFrames();
      expect(shownMessages()).toHaveLength(1);
      expect(shownMessages()[0]!.textContent).toContain("Third");
      expect(islandToggle()!.disabled).toBe(true);
    });
  });
});

// A realistic composer: capsules (the task list card) share the card's surface class and render
// before it, so only the marked card may set the island's left and width.
describe("island frame with capsules above the composer card", () => {
  let stopStage: (() => void) | null = null;
  const cleanups: Array<() => void> = [];
  const toastIds: Array<ReturnType<typeof toastManager.add>> = [];

  const addIslandMessage = (title: string) => {
    flushSync(() => toastIds.push(toastManager.add({ title, timeout: 0 })));
  };

  const mountComposer = (
    host: HTMLElement,
    { centred, style }: { centred: boolean; style: string },
  ) => {
    const overlay = document.createElement("div");
    overlay.style.cssText = style;
    overlay.innerHTML = `
      <div data-testid="capsule" class="chat-composer-surface" style="width:180px;height:28px"></div>
      <div data-testid="card" data-chat-composer-surface="" class="chat-composer-surface" style="width:520px;height:100px;margin-top:8px"></div>`;
    host.append(overlay);
    cleanups.push(registerComposerElement(overlay, { centred }));
    return overlay;
  };

  beforeEach(async () => {
    await page.viewport(1000, 700);
    stopStage = startMainColumnStage();
  });

  afterEach(() => {
    for (const id of toastIds.splice(0)) toastManager.close(id);
    for (const cleanup of cleanups.splice(0).reverse()) cleanup();
    stopStage?.();
    stopStage = null;
  });

  it("docks to the composer card, not the capsule above it, on a docked composer", async () => {
    const overlay = mountComposer(document.body, {
      centred: false,
      style: "position:fixed;left:120px;width:520px;top:440px",
    });
    cleanups.push(() => overlay.remove());
    addIslandMessage("Br");
    await nextFrames();
    const rect = islandViewport().getBoundingClientRect();
    expect(rect.left).toBeCloseTo(120, 0);
    expect(rect.width).toBeCloseTo(520, 0);
  });

  it("docks to the composer card on a centred landing composer", async () => {
    const overlay = mountComposer(document.body, {
      centred: true,
      style: "position:fixed;left:200px;width:520px;top:200px",
    });
    cleanups.push(() => overlay.remove());
    addIslandMessage("Already up to date");
    await nextFrames();
    const rect = islandViewport().getBoundingClientRect();
    expect(rect.left).toBeCloseTo(200, 0);
    expect(rect.width).toBeCloseTo(520, 0);
  });

  it("keeps the dialog stage full height over a centred composer", async () => {
    const overlay = mountComposer(document.body, {
      centred: true,
      style: "position:fixed;left:200px;width:520px;top:300px",
    });
    cleanups.push(() => overlay.remove());
    flushSync(() =>
      root.render(
        <ToastProvider>
          <Dialog open>
            <DialogPopup>
              <DialogTitle>Stage dialog</DialogTitle>
            </DialogPopup>
          </Dialog>
        </ToastProvider>,
      ),
    );
    addIslandMessage("Already up to date");
    await nextFrames();
    await nextFrames();
    expect(document.documentElement.style.getPropertyValue("--message-island-top")).toBe("");
    const stage = document.querySelector<HTMLElement>('[data-slot="dialog-viewport"]')!;
    expect(stage.getBoundingClientRect().bottom).toBeCloseTo(window.innerHeight, 0);
  });

  it("follows a centred composer that moves without resizing", async () => {
    const column = document.createElement("div");
    column.style.cssText =
      "position:fixed;left:0;top:0;width:800px;height:600px;display:flex;flex-direction:column;justify-content:center";
    const above = document.createElement("div");
    above.style.height = "40px";
    const block = document.createElement("div");
    block.style.cssText = "width:520px;height:100px";
    // Like the landing: a content-sized stack centred in the column, heading above the block.
    const stack = document.createElement("div");
    stack.append(above, block);
    column.append(stack);
    document.body.append(column);
    cleanups.push(() => column.remove());
    cleanups.push(registerMainColumnElement(column));
    block.innerHTML = `<div data-chat-composer-surface="" class="chat-composer-surface" style="width:520px;height:100px"></div>`;
    cleanups.push(registerComposerElement(block, { centred: true }));
    addIslandMessage("Saved");
    await nextFrames();
    const before = islandViewport().getBoundingClientRect().bottom;
    above.style.height = "200px";
    await nextFrames();
    await nextFrames();
    const card = block.getBoundingClientRect();
    expect(islandViewport().getBoundingClientRect().bottom).toBeCloseTo(card.top - 8, 0);
    expect(islandViewport().getBoundingClientRect().bottom).not.toBeCloseTo(before, 0);
  });
});
