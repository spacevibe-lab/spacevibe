import "../index.css";

import { describe, expect, it, vi } from "vitest";
import { page } from "vitest/browser";
import { render } from "vitest-browser-react";

import { AppNavigationButtons } from "./AppNavigationButtons";

// A plain web build: no Electron and no desktop workspace frame.
vi.mock("~/env", () => ({ isElectron: false }));

describe("app navigation buttons on the web", () => {
  it("show without an Electron shell", async () => {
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
