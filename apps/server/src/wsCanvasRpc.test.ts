// FILE: wsCanvasRpc.test.ts
// Purpose: Every `canvas.*` RPC and the canvas event stream serve locally by default.
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";

import { type CanvasStreamEvent, WS_METHODS, WsRpcError } from "@spacevibe/contracts";
import { Effect, Fiber, Schema, Stream } from "effect";
import { afterEach, describe, expect, it, vi } from "vitest";

import { makeCanvasRpcHandlers } from "./wsCanvasRpc";

const directories: string[] = [];
afterEach(async () => {
  vi.unstubAllEnvs();
  await Promise.all(
    directories.splice(0).map((directory) => rm(directory, { recursive: true, force: true })),
  );
});

async function setup() {
  const stateDir = await mkdtemp(path.join(tmpdir(), "spacevibe-canvas-rpc-"));
  directories.push(stateDir);
  const handlers = makeCanvasRpcHandlers({
    stateDir,
    projectExists: () => Effect.succeed(true),
    guardEventStream: (_clientId, stream) => stream,
    toRpcError: (cause, fallbackMessage) =>
      Schema.is(WsRpcError)(cause) ? cause : new WsRpcError({ message: fallbackMessage }),
  });
  return { stateDir, handlers };
}

type Handlers = Awaited<ReturnType<typeof setup>>["handlers"];

describe("canvas RPCs", () => {
  it("cover exactly the canvas.* methods", async () => {
    const { handlers } = await setup();
    const canvasMethods = Object.values(WS_METHODS).filter((method) =>
      method.startsWith("canvas."),
    );
    expect(Object.keys(handlers).toSorted()).toEqual(canvasMethods.toSorted());
  });

  it("serve canvas mutations and queries locally without requiring an account subscription", async () => {
    const { handlers } = await setup();
    await Effect.runPromise(handlers[WS_METHODS.canvasCreate]({ id: "work", title: "Work" }));
    const listed = await Effect.runPromise(handlers[WS_METHODS.canvasList]({}));
    expect(listed.works.map((work) => work.id)).toEqual(["work"]);
  });

  it("emits initial and mutation events on the canvas event stream", async () => {
    const { handlers } = await setup();
    const events: CanvasStreamEvent[] = [];
    const fiber = Effect.runFork(
      Stream.runForEach(
        (handlers as Handlers)[WS_METHODS.subscribeCanvasEvents](undefined, { clientId: 1 }),
        (event) => Effect.sync(() => events.push(event)),
      ),
    );
    try {
      await vi.waitFor(() => expect(events).toEqual([{ type: "changed" }]));
      await Effect.runPromise(handlers[WS_METHODS.canvasCreate]({ id: "work", title: "Work" }));
      await vi.waitFor(() => expect(events.length).toBeGreaterThan(1));
    } finally {
      await Effect.runPromise(Fiber.interrupt(fiber));
    }
  });
});
