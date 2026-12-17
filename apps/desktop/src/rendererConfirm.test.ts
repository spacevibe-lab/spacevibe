import { describe, expect, it, vi } from "vitest";
import type {
  ConfirmRequest,
  DesktopConfirmCancel,
  DesktopConfirmRequest,
} from "@spacevibe/contracts";

import { clipConfirmRequest } from "@spacevibe/shared/confirmRequest";
import {
  confirmRequestToNativeMessage,
  makeRendererConfirmBroker,
  parseConfirmRequest,
  parseDesktopConfirmCancel,
  parseDesktopConfirmRequest,
  parseDesktopConfirmResponse,
} from "./rendererConfirm";

const request: ConfirmRequest = {
  title: "Delete thread?",
  item: { kind: "thread", title: "Fix reconnect", provider: "codex", branch: "feat/a" },
  body: "This permanently clears conversation history for this thread.",
  confirmLabel: "Delete thread",
  destructive: true,
};

function brokerWith(id = "r1") {
  const broker = makeRendererConfirmBroker(() => id);
  const sent: (DesktopConfirmRequest | DesktopConfirmCancel)[] = [];
  return {
    broker,
    sent,
    ask: (
      options: {
        readyTimeoutMs?: number;
        available?: boolean;
        watchGone?: () => void;
        targetId?: number;
      } = {},
    ) =>
      broker.ask({
        request,
        send: (message) => sent.push(message),
        isRendererAvailable: () => options.available ?? true,
        readyTimeoutMs: options.readyTimeoutMs ?? 50,
        ...(options.targetId !== undefined ? { targetId: options.targetId } : {}),
        ...(options.watchGone ? { watchGone: options.watchGone as never } : {}),
      }),
  };
}

describe("renderer confirm payloads", () => {
  it("round-trips a request and rejects malformed ones", () => {
    expect(parseConfirmRequest(request)).toEqual(request);
    expect(parseConfirmRequest({ title: "x" })).toBeNull();
    expect(parseConfirmRequest(null)).toBeNull();
    expect(parseDesktopConfirmRequest({ requestId: "a", request })).toEqual({
      requestId: "a",
      request,
    });
    expect(parseDesktopConfirmRequest({ requestId: " ", request })).toBeNull();
  });

  it("decodes with the contract schema", () => {
    expect(parseConfirmRequest({ ...request, confirmLabel: "" })).toBeNull();
    expect(
      parseConfirmRequest({ ...request, item: { kind: "thread", title: "x", provider: "nope" } }),
    ).toBeNull();
    expect(parseConfirmRequest({ ...request, title: "x".repeat(1_001) })).toBeNull();
    expect(parseConfirmRequest({ ...request, destructive: "yes" })).toBeNull();
    expect(parseConfirmRequest({ ...request, extra: 1 })).toEqual(request);
  });

  it("accepts only the two response phases", () => {
    expect(parseDesktopConfirmResponse({ requestId: "a", phase: "ready" })).toEqual({
      requestId: "a",
      phase: "ready",
    });
    // Nothing sends "unsupported" any more; a stale renderer's message is refused, not honoured.
    expect(parseDesktopConfirmResponse({ requestId: "a", phase: "unsupported" })).toBeNull();
    expect(
      parseDesktopConfirmResponse({ requestId: "a", phase: "decision", confirmed: true }),
    ).toEqual({ requestId: "a", phase: "decision", confirmed: true });
    expect(parseDesktopConfirmResponse({ requestId: "a", phase: "decision" })).toBeNull();
    expect(parseDesktopConfirmResponse({ requestId: "a", phase: "other" })).toBeNull();
  });

  it("clips a 5,000-character thread title so the request still validates", () => {
    const long: ConfirmRequest = {
      ...request,
      title: "T".repeat(5_000),
      item: { kind: "thread", title: "x".repeat(5_000), branch: "b".repeat(1_000) },
      body: "y".repeat(20_000),
    };
    expect(parseConfirmRequest(long)).toBeNull();
    const clipped = clipConfirmRequest(long);
    expect(parseConfirmRequest(clipped)).toEqual(clipped);
    expect(clipped.title.length).toBe(1_000);
  });

  it("flattens a request for the native box and splits a plain message", () => {
    expect(confirmRequestToNativeMessage(request)).toBe(
      "Delete thread?\nFix reconnect\nThis permanently clears conversation history for this thread.",
    );
  });
});

describe("renderer confirm broker", () => {
  it("resolves with the answer once the renderer acks", async () => {
    const { broker, sent, ask } = brokerWith();
    const answer = ask();
    expect(sent).toEqual([{ requestId: "r1", request }]);
    broker.receiveResponse({ requestId: "r1", phase: "ready" });
    broker.receiveResponse({ requestId: "r1", phase: "decision", confirmed: true });
    await expect(answer).resolves.toBe(true);
  });

  it("does not time out after the renderer acked", async () => {
    vi.useFakeTimers();
    try {
      const { broker, ask } = brokerWith();
      const answer = ask({ readyTimeoutMs: 1000 });
      broker.receiveResponse({ requestId: "r1", phase: "ready" });
      await vi.advanceTimersByTimeAsync(60_000);
      broker.receiveResponse({ requestId: "r1", phase: "decision", confirmed: false });
      await expect(answer).resolves.toBe(false);
    } finally {
      vi.useRealTimers();
    }
  });

  it("tells the renderer to cancel a request it timed out on, and ignores its late answers", async () => {
    const { broker, sent, ask } = brokerWith();
    await expect(ask({ readyTimeoutMs: 10 })).resolves.toBeNull();
    expect(sent).toEqual([
      { requestId: "r1", request },
      { requestId: "r1", cancel: true },
    ]);
    broker.receiveResponse({ requestId: "r1", phase: "ready" });
    broker.receiveResponse({ requestId: "r1", phase: "decision", confirmed: true });
  });

  it("sends no cancel after an ack or an answer", async () => {
    const { broker, sent, ask } = brokerWith();
    const answer = ask({ readyTimeoutMs: 10 });
    broker.receiveResponse({ requestId: "r1", phase: "ready" });
    broker.receiveResponse({ requestId: "r1", phase: "decision", confirmed: true });
    await expect(answer).resolves.toBe(true);
    await new Promise((resolve) => setTimeout(resolve, 30));
    expect(sent).toEqual([{ requestId: "r1", request }]);
  });

  it("parses a cancel message", () => {
    expect(parseDesktopConfirmCancel({ requestId: "a", cancel: true })).toEqual({
      requestId: "a",
      cancel: true,
    });
    expect(parseDesktopConfirmCancel({ requestId: "a", cancel: false })).toBeNull();
    expect(parseDesktopConfirmCancel({ requestId: " ", cancel: true })).toBeNull();
  });

  it("falls back to the native box when the renderer sends a phase main does not know", async () => {
    const { broker, ask } = brokerWith();
    const answer = ask({ readyTimeoutMs: 10 });
    broker.receiveResponse({ requestId: "r1", phase: "unsupported" });
    await expect(answer).resolves.toBeNull();
  });

  it("ignores a response from a window other than the one asked", async () => {
    const { broker, ask } = brokerWith();
    const answer = ask({ targetId: 7 });
    broker.receiveResponse({ requestId: "r1", phase: "ready" }, 8);
    broker.receiveResponse({ requestId: "r1", phase: "decision", confirmed: true }, 8);
    broker.receiveResponse({ requestId: "r1", phase: "decision", confirmed: true });
    broker.receiveResponse({ requestId: "r1", phase: "ready" }, 7);
    broker.receiveResponse({ requestId: "r1", phase: "decision", confirmed: false }, 7);
    await expect(answer).resolves.toBe(false);
  });

  it("does not let another window's ack hold off the native fallback", async () => {
    const { broker, ask } = brokerWith();
    const answer = ask({ targetId: 7, readyTimeoutMs: 10 });
    broker.receiveResponse({ requestId: "r1", phase: "ready" }, 8);
    await expect(answer).resolves.toBeNull();
  });

  it("falls back when no ack arrives in time, nothing is available or send fails", async () => {
    const silent = brokerWith();
    await expect(silent.ask({ readyTimeoutMs: 10 })).resolves.toBeNull();

    const unavailable = brokerWith();
    await expect(unavailable.ask({ available: false })).resolves.toBeNull();
    expect(unavailable.sent).toEqual([]);

    const broken = makeRendererConfirmBroker(() => "r2");
    await expect(
      broken.ask({
        request,
        send: () => {
          throw new Error("destroyed");
        },
        isRendererAvailable: () => true,
      }),
    ).resolves.toBeNull();
  });

  it("answers false when the window goes away after the ack, and falls back before it", async () => {
    let gone: (() => void) | undefined;
    const acked = brokerWith("r3");
    const answer = acked.ask({
      watchGone: ((onGone: () => void) => {
        gone = onGone;
        return () => undefined;
      }) as never,
    });
    acked.broker.receiveResponse({ requestId: "r3", phase: "ready" });
    gone?.();
    await expect(answer).resolves.toBe(false);

    const early = brokerWith("r4");
    const earlyAnswer = early.ask({
      watchGone: ((onGone: () => void) => {
        gone = onGone;
        return () => undefined;
      }) as never,
    });
    gone?.();
    await expect(earlyAnswer).resolves.toBeNull();
  });

  it("ignores answers for unknown requests", async () => {
    const { broker, ask } = brokerWith();
    const answer = ask({ readyTimeoutMs: 10 });
    broker.receiveResponse({ requestId: "other", phase: "decision", confirmed: true });
    await expect(answer).resolves.toBeNull();
  });
});
