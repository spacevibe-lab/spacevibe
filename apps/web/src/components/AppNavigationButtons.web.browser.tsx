import "../index.css";

import { afterEach, describe, expect, it, vi } from "vitest";
import { page } from "vitest/browser";
import { render } from "vitest-browser-react";

import { setFeatureFlagEnabled } from "~/featureFlags";
import { AppNavigationButtons } from "./AppNavigationButtons";

// A plain web build: no Electron and no desktop workspace frame.
vi.mock("~/env", () => ({ isElectron: false }));

afterEach(() => {
  setFeatureFlagEnabled("workspace-top-bar", false);
  window.localStorage.removeItem("spacevibe:feature-flags");
});

describe("app navigation buttons on the web", () => {
  it("stay hidden while the workspace top bar switch is off", async () => {
    const screen = await render(<AppNavigationButtons />);
    try {
      expect(page.getByRole("button", { name: "Back", exact: true }).all()).toHaveLength(0);
      expect(page.getByRole("button", { name: "Forward", exact: true }).all()).toHaveLength(0);
    } finally {
      await screen.unmount();
    }
  });

  it("show in a dev build while the workspace top bar switch is on", async () => {
    setFeatureFlagEnabled("workspace-top-bar", true);
    const screen = await render(<AppNavigationButtons />);
    try {
      await expect.element(page.getByRole("button", { name: "Back", exact: true })).toBeVisible();
      await expect
        .element(page.getByRole("button", { name: "Forward", exact: true }))
        .toBeVisible();
    } finally {
      await screen.unmount();
    }
  });
});
