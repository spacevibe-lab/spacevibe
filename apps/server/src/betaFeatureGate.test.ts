// FILE: betaFeatureGate.test.ts
// Purpose: Verify the server host's shared feature policy: saved Inbox recaps and Design Canvas
//          ship and attach canvas context on every flavor by default.
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, expect, it, vi } from "vitest";
import { ThreadId } from "@spacevibe/contracts";
import {
  SPACEVIBE_BETA_BUNDLE_ID,
  SPACEVIBE_DESKTOP_BUNDLE_ID_ENV,
  SPACEVIBE_PRODUCTION_BUNDLE_ID,
} from "@spacevibe/shared/desktopIdentity";
import {
  ACCOUNT_INBOX_BETA_FEATURE,
  DESIGN_CANVAS_BETA_FEATURE,
} from "@spacevibe/shared/betaFeatures";

const directories: string[] = [];
afterEach(async () => {
  vi.unstubAllEnvs();
  vi.resetModules();
  await Promise.all(
    directories.splice(0).map((directory) => rm(directory, { recursive: true, force: true })),
  );
});

it.each([
  [SPACEVIBE_PRODUCTION_BUNDLE_ID, true],
  [SPACEVIBE_BETA_BUNDLE_ID, true],
] as const)("allows saved Inbox recaps on the host bundle (%s)", async (bundleId, enabled) => {
  vi.stubEnv(SPACEVIBE_DESKTOP_BUNDLE_ID_ENV, bundleId);
  vi.resetModules();
  const { isServerBetaFeatureEnabled } = await import("./betaFeatureGate");
  expect(isServerBetaFeatureEnabled(ACCOUNT_INBOX_BETA_FEATURE)).toBe(enabled);
});

it.each([SPACEVIBE_PRODUCTION_BUNDLE_ID, SPACEVIBE_BETA_BUNDLE_ID] as const)(
  "ships Canvas on every flavor and adds canvas context to a linked chat by default (%s)",
  async (bundleId) => {
    vi.stubEnv(SPACEVIBE_DESKTOP_BUNDLE_ID_ENV, bundleId);
    vi.resetModules();
    const { isServerBetaFeatureEnabled } = await import("./betaFeatureGate");
    expect(isServerBetaFeatureEnabled(DESIGN_CANVAS_BETA_FEATURE)).toBe(true);
    const directory = await mkdtemp(path.join(tmpdir(), "spacevibe-canvas-gate-"));
    directories.push(directory);
    const threadId = ThreadId.makeUnsafe("linked-chat");
    const { makeCanvasLibraryStore } = await import("./canvasLibraryStore");
    await makeCanvasLibraryStore(directory).create(
      { id: "work", title: "Work" },
      undefined,
      threadId,
    );
    const { canvasTurnContext } = await import("./canvasTurnContext");
    const context = await canvasTurnContext(directory, threadId);
    expect(context).toContain('workId="work"');
  },
);
