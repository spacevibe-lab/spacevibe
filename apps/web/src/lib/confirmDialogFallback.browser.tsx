import "../index.css";

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { setFeatureFlagEnabled } from "~/featureFlags";

// A chunk that fails to load: importing the in-app dialog throws, as a dropped network would.
vi.mock("~/components/InAppConfirmDialog", () => ({
  get InAppConfirmDialog(): never {
    throw new Error("Failed to fetch dynamically imported module");
  },
}));

import { showConfirmDialogFallback } from "~/confirmDialogFallback";

const FLAG_STORAGE_KEY = "spacevibe:feature-flags";

beforeEach(() => {
  setFeatureFlagEnabled("in-app-confirm", true);
  vi.spyOn(console, "error").mockImplementation(() => undefined);
});

afterEach(() => {
  setFeatureFlagEnabled("in-app-confirm", false);
  window.localStorage.removeItem(FLAG_STORAGE_KEY);
  for (const node of document.querySelectorAll("[data-slot^='alert-dialog']")) node.remove();
  vi.restoreAllMocks();
});

describe("confirm when the in-app dialog cannot load", () => {
  it("answers through the basic dialog instead of rejecting the caller", async () => {
    const answer = showConfirmDialogFallback({
      title: "Delete thread?",
      body: "This cannot be undone.",
      confirmLabel: "Delete thread",
      destructive: true,
    });

    const popup = await vi.waitUntil(() =>
      document.querySelector<HTMLElement>("[data-slot='alert-dialog-popup']"),
    );
    expect(popup.textContent).toContain("Delete thread?");
    const buttons = popup.querySelectorAll("button");
    buttons[buttons.length - 1]?.click();

    await expect(answer).resolves.toBe(true);
  });
});
