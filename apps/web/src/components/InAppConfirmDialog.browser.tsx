import "../index.css";

import type {
  ConfirmRequest,
  DesktopBridge,
  DesktopConfirmCancel,
  DesktopConfirmRequest,
} from "@spacevibe/contracts";
import { afterEach, describe, expect, it, vi } from "vitest";
import { page, userEvent } from "vitest/browser";
import { render } from "vitest-browser-react";

import { Button } from "~/components/ui/button";
import { Dialog, DialogPopup, DialogTitle } from "~/components/ui/dialog";
import { CONFIRM_EXIT_WAIT_MS, showConfirmDialogFallback } from "~/confirmDialogFallback";
import { useDesktopConfirmRequests } from "~/hooks/useDesktopConfirmRequests";

const threadRequest = (title: string): ConfirmRequest => ({
  title: "Delete thread?",
  item: { kind: "thread", title, provider: "codex", branch: "feat/overlay" },
  body: "This permanently clears conversation history for this thread.",
  confirmLabel: "Delete thread",
  destructive: true,
});

const activeLabel = () => document.activeElement?.textContent?.trim();

async function dialogGone() {
  await expect.poll(() => document.querySelector("[role='alertdialog']")).toBeNull();
}

afterEach(async () => {
  // Answer what a test left open, so the confirm queue is empty for the next test. Removing
  // the host would leave its confirm pending and hold every later confirm back.
  while (document.querySelector("[role='alertdialog']")) {
    await userEvent.keyboard("{Escape}");
    await dialogGone();
    await new Promise((resolve) => setTimeout(resolve, 0));
  }
  for (const host of document.querySelectorAll("[data-slot='in-app-confirm-host']")) host.remove();
  vi.restoreAllMocks();
});

describe("in-app confirm", () => {
  it("opens a destructive confirm with focus on Cancel, so Enter alone deletes nothing", async () => {
    const deleteThread = vi.fn();
    const answer = showConfirmDialogFallback(threadRequest("Fix the flaky reconnect test"));
    void answer.then((confirmed) => confirmed && deleteThread());

    await expect.element(page.getByRole("alertdialog", { name: "Delete thread?" })).toBeVisible();
    await expect.poll(activeLabel).toBe("Cancel");
    await expect
      .element(page.getByText("This permanently clears conversation history for this thread."))
      .toBeVisible();

    await userEvent.keyboard("{Enter}");

    await expect(answer).resolves.toBe(false);
    expect(deleteThread).not.toHaveBeenCalled();
    await dialogGone();
  });

  it("confirms from the verb button reached with Tab and Enter", async () => {
    const answer = showConfirmDialogFallback(threadRequest("Fix the flaky reconnect test"));
    await expect.poll(activeLabel).toBe("Cancel");

    await userEvent.keyboard("{Tab}");
    await expect.poll(activeLabel).toBe("Delete thread");
    await userEvent.keyboard("{Enter}");

    await expect(answer).resolves.toBe(true);
    await dialogGone();
  });

  it("shows the verb and the Cancel label, and Escape cancels", async () => {
    const answer = showConfirmDialogFallback({
      title: "Delete the worktree too?",
      item: { kind: "path", path: "/Users/me/.spacevibe/worktrees/app/feat-a", branch: "feat-a" },
      body: "No other thread uses it.",
      confirmLabel: "Delete worktree",
      cancelLabel: "Keep worktree",
      destructive: true,
    });

    await expect.element(page.getByRole("button", { name: "Delete worktree" })).toBeVisible();
    await expect.element(page.getByRole("button", { name: "Keep worktree" })).toBeVisible();
    await expect.poll(activeLabel).toBe("Keep worktree");

    await userEvent.keyboard("{Escape}");
    await expect(answer).resolves.toBe(false);
    await dialogGone();
  });

  it("wraps a long thread title in full and never clamps it", async () => {
    const title = `Rewrite the reconnect handshake ${"so a dropped socket resumes the stream ".repeat(8)}end`;
    const answer = showConfirmDialogFallback(threadRequest(title));
    const item = await vi.waitUntil(() =>
      document.querySelector<HTMLElement>("[data-slot='confirm-item']"),
    );
    const titleEl = item.querySelector<HTMLElement>("span")!;

    expect(titleEl.textContent).toBe(title);
    const style = getComputedStyle(titleEl);
    expect(style.webkitLineClamp === "none" || style.webkitLineClamp === "").toBe(true);
    expect(style.textOverflow).not.toBe("ellipsis");
    expect(titleEl.scrollHeight).toBeLessThanOrEqual(titleEl.clientHeight + 1);
    // More than two lines of text: it wrapped instead of being cut.
    expect(titleEl.getBoundingClientRect().height).toBeGreaterThan(
      2 * Number.parseFloat(style.lineHeight),
    );
    // The window fill and an 8px radius.
    expect(getComputedStyle(item).borderRadius).toBe("8px");

    await userEvent.keyboard("{Escape}");
    await answer;
    await dialogGone();
  });

  it("shows a path in mono and in full, breaking only after a slash", async () => {
    const path = "/Users/me/.spacevibe/worktrees/billing-worker/feat-invoice-export";
    const answer = showConfirmDialogFallback({
      title: "Delete the worktree too?",
      item: { kind: "path", path, branch: "feat/invoice-export" },
      confirmLabel: "Delete worktree",
      destructive: true,
    });
    const item = await vi.waitUntil(() =>
      document.querySelector<HTMLElement>("[data-slot='confirm-item']"),
    );
    const pathEl = item.querySelector<HTMLElement>("span")!;

    expect(pathEl.textContent).toBe(path);
    expect(getComputedStyle(pathEl).fontFamily).toMatch(/mono/i);
    // A break opportunity follows each slash and nothing else.
    expect(pathEl.querySelectorAll("wbr").length).toBe(path.split("/").length);
    expect(item.textContent).toContain("feat/invoice-export");

    await userEvent.keyboard("{Escape}");
    await answer;
    await dialogGone();
  });

  it("puts initial focus on the verb button when the confirm is not destructive", async () => {
    const answer = showConfirmDialogFallback({
      title: "Quit SpaceVibe?",
      confirmLabel: "Quit",
    });
    await expect.poll(activeLabel).toBe("Quit");
    await userEvent.keyboard("{Enter}");
    await expect(answer).resolves.toBe(true);
    await dialogGone();
  });

  it("still answers a plain string", async () => {
    const answer = showConfirmDialogFallback("Delete thread “Demo”?\nThis cannot be undone.");

    await expect
      .element(page.getByRole("alertdialog", { name: "Delete thread “Demo”?" }))
      .toBeVisible();
    await expect.element(page.getByText("This cannot be undone.")).toBeVisible();
    await expect.poll(activeLabel).toBe("Confirm");
    await userEvent.keyboard("{Enter}");

    await expect(answer).resolves.toBe(true);
    await dialogGone();
  });

  it("shows two confirms requested together one at a time, in order", async () => {
    const first = showConfirmDialogFallback({ ...threadRequest("First"), title: "First?" });
    const second = showConfirmDialogFallback({ ...threadRequest("Second"), title: "Second?" });

    await expect.element(page.getByRole("alertdialog", { name: "First?" })).toBeVisible();
    expect(document.querySelectorAll("[role='alertdialog']")).toHaveLength(1);
    expect(document.querySelector("[role='alertdialog'][aria-label='Second?']")).toBeNull();

    // Escape answers the dialog on screen, which is the first one.
    await expect.poll(activeLabel).toBe("Cancel");
    await userEvent.keyboard("{Escape}");
    await expect(first).resolves.toBe(false);

    await expect.element(page.getByRole("alertdialog", { name: "Second?" })).toBeVisible();
    expect(document.querySelectorAll("[role='alertdialog']")).toHaveLength(1);
    // Wait for the second dialog's initial focus: a Tab sent before it lands outside the dialog.
    await expect.poll(activeLabel).toBe("Cancel");
    await userEvent.keyboard("{Tab}{Enter}");
    await expect(second).resolves.toBe(true);
    await dialogGone();
  });
});

describe("confirm dismissal and robustness", () => {
  it("ignores a press on the backdrop: only Cancel, the verb or Escape answer", async () => {
    const answer = showConfirmDialogFallback(threadRequest("Keep me"));
    await expect.element(page.getByRole("alertdialog", { name: "Delete thread?" })).toBeVisible();
    let settled = false;
    void answer.then(() => (settled = true));

    const backdrop = document.querySelector<HTMLElement>("[data-slot='alert-dialog-backdrop']")!;
    const viewport = document.querySelector<HTMLElement>("[data-slot='alert-dialog-viewport']")!;
    for (const target of [backdrop, viewport]) {
      target.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true }));
      target.dispatchEvent(new MouseEvent("mousedown", { bubbles: true }));
      target.dispatchEvent(new MouseEvent("click", { bubbles: true }));
    }
    await userEvent.click(page.getByRole("alertdialog").element(), {
      position: { x: -20, y: -20 },
    } as never);
    await new Promise((resolve) => setTimeout(resolve, 400));

    expect(settled).toBe(false);
    expect(document.querySelector("[role='alertdialog']")).not.toBeNull();
    await userEvent.keyboard("{Escape}");
    await expect(answer).resolves.toBe(false);
    await dialogGone();
  });

  it("answers the confirm, not the modal under it, on Escape, and keeps that modal open", async () => {
    function Under() {
      return (
        <Dialog open>
          <DialogPopup>
            <DialogTitle>Edit project</DialogTitle>
            <input aria-label="Project name" autoFocus />
          </DialogPopup>
        </Dialog>
      );
    }
    const screen = await render(<Under />);
    await expect.element(page.getByRole("dialog", { name: "Edit project" })).toBeVisible();
    await expect
      .poll(() => document.activeElement?.getAttribute("aria-label"))
      .toBe("Project name");

    const answer = showConfirmDialogFallback(threadRequest("Over the modal"));
    await expect.element(page.getByRole("alertdialog", { name: "Delete thread?" })).toBeVisible();
    await expect.poll(activeLabel).toBe("Cancel");
    expect(document.activeElement?.closest("[role='alertdialog']")).not.toBeNull();

    await userEvent.keyboard("{Escape}");
    await expect(answer).resolves.toBe(false);
    await dialogGone();
    await expect.element(page.getByRole("dialog", { name: "Edit project" })).toBeVisible();
    await screen.unmount();
  });

  it("moves on to the next confirm when the exit transition never completes", async () => {
    vi.useFakeTimers({ toFake: ["setTimeout"] });
    try {
      const first = showConfirmDialogFallback({ ...threadRequest("A"), title: "First?" });
      const second = showConfirmDialogFallback({ ...threadRequest("B"), title: "Second?" });
      await vi.waitFor(() => expect(document.querySelector("[role='alertdialog']")).not.toBeNull());
      // Hold the exit transition forever by pausing every animation it creates.
      document.getAnimations().forEach((animation) => animation.pause());
      await userEvent.keyboard("{Escape}");
      await expect(first).resolves.toBe(false);
      await vi.advanceTimersByTimeAsync(CONFIRM_EXIT_WAIT_MS + 50);
      vi.useRealTimers();
      await expect.element(page.getByRole("alertdialog", { name: "Second?" })).toBeVisible();
      await userEvent.keyboard("{Escape}");
      await expect(second).resolves.toBe(false);
    } finally {
      vi.useRealTimers();
    }
    await dialogGone();
  });

  it("answers false and frees the queue when the host is removed without an answer", async () => {
    const first = showConfirmDialogFallback({ ...threadRequest("A"), title: "First?" });
    const second = showConfirmDialogFallback({ ...threadRequest("B"), title: "Second?" });
    await expect.element(page.getByRole("alertdialog", { name: "First?" })).toBeVisible();

    document.querySelector("[data-slot='in-app-confirm-host']")!.remove();

    await expect(first).resolves.toBe(false);
    await expect.element(page.getByRole("alertdialog", { name: "Second?" })).toBeVisible();
    await userEvent.keyboard("{Tab}{Enter}");
    await expect(second).resolves.toBe(true);
    await dialogGone();
  });

  it("answers false and frees the queue when the dialog throws while rendering", async () => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    // A request the dialog cannot render: React refuses an object as a title.
    const broken = showConfirmDialogFallback({
      title: { boom: true } as never,
      confirmLabel: "Go",
    });
    const next = showConfirmDialogFallback({ title: "After?", confirmLabel: "Go" });

    await expect(broken).resolves.toBe(false);
    await expect.element(page.getByRole("alertdialog", { name: "After?" })).toBeVisible();
    await userEvent.keyboard("{Enter}");
    await expect(next).resolves.toBe(true);
    await dialogGone();
  });

  it("closes a shown confirm, and skips a queued one, when its signal aborts", async () => {
    const shownController = new AbortController();
    const queuedController = new AbortController();
    const shown = showConfirmDialogFallback(
      { title: "Shown?", confirmLabel: "Go" },
      { signal: shownController.signal },
    );
    const queued = showConfirmDialogFallback(
      { title: "Queued?", confirmLabel: "Go" },
      { signal: queuedController.signal },
    );
    await expect.element(page.getByRole("alertdialog", { name: "Shown?" })).toBeVisible();

    queuedController.abort();
    shownController.abort();

    await expect(shown).resolves.toBe(false);
    await expect(queued).resolves.toBe(false);
    await dialogGone();
    expect(document.querySelector("[role='alertdialog']")).toBeNull();
  });
});

describe("desktop confirm requests", () => {
  const originalBridge = window.desktopBridge;

  function Listener() {
    useDesktopConfirmRequests();
    return null;
  }

  function stubBridge() {
    let listener: ((message: DesktopConfirmRequest | DesktopConfirmCancel) => void) | undefined;
    const reply = vi.fn();
    window.desktopBridge = {
      onConfirmRequest: (next) => {
        listener = next;
        return () => {
          listener = undefined;
        };
      },
      replyConfirm: reply,
    } as Pick<DesktopBridge, "onConfirmRequest" | "replyConfirm"> as DesktopBridge;
    return {
      reply,
      ask: (message: DesktopConfirmRequest | DesktopConfirmCancel) => listener?.(message),
    };
  }

  afterEach(() => {
    if (originalBridge) window.desktopBridge = originalBridge;
    else delete window.desktopBridge;
  });

  it("shows the in-app confirm for main and replies with the answer", async () => {
    const bridge = stubBridge();
    await render(<Listener />);

    bridge.ask({ requestId: "c2", request: { title: "Quit SpaceVibe?", confirmLabel: "Quit" } });

    expect(bridge.reply).toHaveBeenCalledWith({ requestId: "c2", phase: "ready" });
    await expect.element(page.getByRole("alertdialog", { name: "Quit SpaceVibe?" })).toBeVisible();
    await expect.poll(activeLabel).toBe("Quit");
    await userEvent.keyboard("{Enter}");

    await expect
      .poll(() => bridge.reply.mock.calls.map(([response]) => response))
      .toContainEqual({ requestId: "c2", phase: "decision", confirmed: true });
    await dialogGone();
  });

  it("closes the confirm without replying when main cancels the request", async () => {
    const bridge = stubBridge();
    await render(<Listener />);

    bridge.ask({ requestId: "late", request: { title: "Quit now?", confirmLabel: "Quit" } });
    await expect.element(page.getByRole("alertdialog", { name: "Quit now?" })).toBeVisible();
    bridge.ask({ requestId: "late", cancel: true });

    await dialogGone();
    expect(bridge.reply.mock.calls.map(([response]) => response)).toEqual([
      { requestId: "late", phase: "ready" },
    ]);
  });
});
