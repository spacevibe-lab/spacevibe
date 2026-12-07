// FILE: designCanvasAccess.test.ts
// Purpose: Verify Design Canvas is unlocked unconditionally on local hosts.
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";

import {
  SPACEVIBE_BETA_BUNDLE_ID,
  SPACEVIBE_DESKTOP_BUNDLE_ID_ENV,
  SPACEVIBE_PRODUCTION_BUNDLE_ID,
} from "@spacevibe/shared/desktopIdentity";
import { afterEach, describe, expect, it, vi } from "vitest";

import { makeCanvasLibraryStore } from "./canvasLibraryStore";
import {
  designCanvasAccess,
  isDesignCanvasEnabled,
  onDesignCanvasAccessChange,
  requireDesignCanvas,
} from "./designCanvasAccess";

const directories: string[] = [];
afterEach(async () => {
  vi.unstubAllEnvs();
  await Promise.all(
    directories.splice(0).map((directory) => rm(directory, { recursive: true, force: true })),
  );
});

describe("design canvas access", () => {
  it("is unlocked unconditionally on Stable and Beta without an account subscription", () => {
    expect(isDesignCanvasEnabled()).toBe(true);
    expect(designCanvasAccess()).toEqual({ access: "granted" });
    for (const bundleId of [SPACEVIBE_PRODUCTION_BUNDLE_ID, SPACEVIBE_BETA_BUNDLE_ID]) {
      vi.stubEnv(SPACEVIBE_DESKTOP_BUNDLE_ID_ENV, bundleId);
      expect(isDesignCanvasEnabled(), bundleId).toBe(true);
      expect(designCanvasAccess(), bundleId).toEqual({ access: "granted" });
      expect(() => requireDesignCanvas()).not.toThrow();
    }
  });

  it("returns a no-op unsubscribe for access change listeners", () => {
    const listener = vi.fn();
    const unsubscribe = onDesignCanvasAccessChange(listener);
    expect(() => unsubscribe()).not.toThrow();
    expect(listener).not.toHaveBeenCalled();
  });

  it("allows canvas library store writes by default", async () => {
    const directory = await mkdtemp(path.join(tmpdir(), "spacevibe-canvas-local-"));
    directories.push(directory);
    const store = makeCanvasLibraryStore(directory);
    await store.create({ id: "work", title: "Work" });
    await store.update({ id: "work", title: "Renamed" });
    expect((await store.get("work")).title).toBe("Renamed");
  });
});
