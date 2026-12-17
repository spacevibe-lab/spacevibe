import "../index.css";

import { describe, expect, it, vi } from "vitest";
import { page } from "vitest/browser";
import { render } from "vitest-browser-react";

import { AppNavigationButtons } from "./AppNavigationButtons";

// A plain web build: no Electron and no desktop workspace frame.
vi.mock("~/env", () => ({ isElectron: false }));

describe("app navigation buttons on the web", () => {
  it("stay hidden without an Electron shell", async () => {
    const screen = await render(<AppNavigationButtons />);
    try {
      expect(page.getByRole("button", { name: "Back", exact: true }).all()).toHaveLength(0);
      expect(page.getByRole("button", { name: "Forward", exact: true }).all()).toHaveLength(0);
    } finally {
      await screen.unmount();
    }
  });
});
