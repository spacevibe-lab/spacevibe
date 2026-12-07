import { describe, expect, it, vi } from "vitest";

import {
  DEFAULT_SERVER_STATUS_URL,
  fetchSpaceVibeServerStatus,
  formatSpaceVibeServerStatus,
} from "./serverStatusCli.ts";

describe("server status CLI probe", () => {
  it("reports a ready server from the unauthenticated health endpoint", async () => {
    const fetch = vi.fn(async (input: string | URL | Request) => {
      expect(String(input)).toBe("http://127.0.0.1:3773/health");
      return Response.json({
        status: "ok",
        startupReady: true,
        projection: { state: "healthy", inFlight: false },
      });
    });

    const result = await fetchSpaceVibeServerStatus({ fetch });

    expect(result).toMatchObject({
      reachable: true,
      ready: true,
      url: DEFAULT_SERVER_STATUS_URL,
      health: {
        startupReady: true,
        projection: { state: "healthy" },
      },
    });
    expect(formatSpaceVibeServerStatus(result)).toBe(
      "SpaceVibe server: ready\nURL: http://127.0.0.1:3773\nProjection: healthy",
    );
  });

  it("reports a reachable server that is still starting", async () => {
    const result = await fetchSpaceVibeServerStatus({
      fetch: async () =>
        Response.json({
          status: "ok",
          startupReady: false,
          projection: { state: "degraded" },
        }),
    });

    expect(result).toMatchObject({ reachable: true, ready: false });
    expect(formatSpaceVibeServerStatus(result)).toContain("SpaceVibe server: starting");
  });

  it("distinguishes an unhealthy projection from a server that is still starting", async () => {
    const result = await fetchSpaceVibeServerStatus({
      fetch: async () =>
        Response.json({
          status: "ok",
          startupReady: true,
          projection: { state: "degraded" },
        }),
    });

    expect(result).toMatchObject({ reachable: true, ready: false });
    expect(formatSpaceVibeServerStatus(result)).toContain("SpaceVibe server: not ready");
  });

  it("treats an unknown or missing projection health state as not ready", async () => {
    for (const projection of [{ state: "unknown" }, undefined]) {
      const result = await fetchSpaceVibeServerStatus({
        fetch: async () =>
          Response.json({
            status: "ok",
            startupReady: true,
            ...(projection ? { projection } : {}),
          }),
      });

      expect(result).toMatchObject({ reachable: true, ready: false });
    }
  });

  it("normalizes an explicit server base URL to /health", async () => {
    const fetch = vi.fn(async () =>
      Response.json({ status: "ok", startupReady: true, projection: { state: "healthy" } }),
    );

    await fetchSpaceVibeServerStatus({
      url: "https://spacevibe.example.com/some/path?ignored=1#hash",
      fetch,
    });

    expect(fetch).toHaveBeenCalledWith(
      "https://spacevibe.example.com/health",
      expect.objectContaining({ headers: { Accept: "application/json" } }),
    );
  });

  it("rejects credentials and never reports URL secrets", async () => {
    const result = await fetchSpaceVibeServerStatus({
      url: "https://user:password@spacevibe.example.com/path?token=secret#fragment",
    });

    expect(result).toEqual({
      reachable: false,
      ready: false,
      url: "https://spacevibe.example.com",
      error: "Server URL must not contain credentials.",
    });
    expect(JSON.stringify(result)).not.toContain("password");
    expect(JSON.stringify(result)).not.toContain("secret");
  });

  it("fails closed for invalid URLs and malformed health responses", async () => {
    await expect(
      fetchSpaceVibeServerStatus({ url: "file:///tmp/spacevibe" }),
    ).resolves.toMatchObject({
      reachable: false,
      ready: false,
      error: "Server URL must use http:// or https://.",
    });

    await expect(
      fetchSpaceVibeServerStatus({ fetch: async () => Response.json({ status: "ok" }) }),
    ).resolves.toMatchObject({
      reachable: false,
      ready: false,
      error: "Health response did not match the SpaceVibe health shape.",
    });
  });

  it("reports HTTP and transport failures without throwing", async () => {
    await expect(
      fetchSpaceVibeServerStatus({
        fetch: async () => new Response("offline", { status: 503 }),
      }),
    ).resolves.toMatchObject({
      reachable: false,
      ready: false,
      error: "Health request returned HTTP 503.",
    });

    const result = await fetchSpaceVibeServerStatus({
      fetch: async () => {
        throw new Error("connection refused");
      },
    });
    expect(result).toMatchObject({
      reachable: false,
      ready: false,
      error: "connection refused",
    });
    expect(formatSpaceVibeServerStatus(result)).toContain("SpaceVibe server: unreachable");
  });
});

it("prints aggregate loop metrics and rejects malformed optional metrics", async () => {
  const eventLoop = {
    available: true,
    sampleWindowMs: 30000,
    sampleCount: 1500,
    delayP50Ms: 20,
    delayP99Ms: 35,
    delayMaxMs: 5200,
    utilization: 0.9,
    stallWindowCount: 2,
    maxStallMs: 5200,
    discardedIdleGapCount: 1,
    discardedIdleGapMs: 60_000,
    lastStall: { durationMs: 5200, ageMs: 1000 },
  };
  const result = await fetchSpaceVibeServerStatus({
    fetch: async () =>
      Response.json({
        status: "ok",
        startupReady: true,
        projection: { state: "healthy" },
        eventLoop,
      }),
  });
  expect(formatSpaceVibeServerStatus(result)).toContain(
    "Event loop: p50 20ms / p99 35ms / max 5200ms; ELU 90.0%; stall windows 2",
  );
  expect(formatSpaceVibeServerStatus(result)).toContain("Last stall: 5200ms (1000ms ago)");
  expect(formatSpaceVibeServerStatus(result)).toContain("Ambiguous idle gaps: 1 (60000ms total");
  const malformed = await fetchSpaceVibeServerStatus({
    fetch: async () =>
      Response.json({
        status: "ok",
        startupReady: true,
        eventLoop: { ...eventLoop, delayMaxMs: "private text" },
      }),
  });
  expect(formatSpaceVibeServerStatus(malformed)).not.toContain("private text");
});
