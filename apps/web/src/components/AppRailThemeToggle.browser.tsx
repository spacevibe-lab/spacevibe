import "../index.css";

import { page } from "vitest/browser";
import { afterEach, describe, expect, it } from "vitest";
import { render } from "vitest-browser-react";

import { AppRailThemeToggle } from "./AppRailThemeToggle";

afterEach(() => {
  localStorage.removeItem("spacevibe:theme");
  document.documentElement.classList.remove("dark");
});

describe("AppRailThemeToggle", () => {
  it("flips dark and light on click", async () => {
    const screen = await render(<AppRailThemeToggle />);
    try {
      const isDark = () => document.documentElement.classList.contains("dark");
      const first = page.getByRole("button", { name: /Switch to (light|dark) mode/ });
      const startedDark = isDark();
      await first.click();
      await expect.poll(isDark).toBe(!startedDark);
      await page.getByRole("button", { name: /Switch to (light|dark) mode/ }).click();
      await expect.poll(isDark).toBe(startedDark);
    } finally {
      await screen.unmount();
    }
  });
});
