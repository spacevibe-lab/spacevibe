// FILE: AppearanceSettingsView.browser.tsx
// Purpose: Browser coverage for the Appearance page's Theme, Fonts and Layout groups: the
//          Mode row keeps the theme anchor, Edit opens the pack editors in place, and the
//          message trail rows stay on Chats.
// Layer: Browser UI test

import "../../../index.css";

import { page } from "vitest/browser";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { render } from "vitest-browser-react";

import { AppSettingsSchema, type AppSettingsBinding } from "~/appSettings";
import { AppearanceSettingsView } from "./AppearanceSettingsView";

function binding(): AppSettingsBinding {
  const defaults = AppSettingsSchema.makeUnsafe({});
  return { settings: defaults, defaults, updateSettings: vi.fn() };
}

let previousTheme: string | null;

describe("AppearanceSettingsView on a page", () => {
  beforeEach(() => {
    previousTheme = localStorage.getItem("spacevibe:theme");
  });

  afterEach(() => {
    document.body.innerHTML = "";
    if (previousTheme === null) localStorage.removeItem("spacevibe:theme");
    else localStorage.setItem("spacevibe:theme", previousTheme);
    window.dispatchEvent(new StorageEvent("storage", { key: "spacevibe:theme" }));
  });

  it("draws Theme, Fonts and Layout with every row anchor, and no Window outside the app", async () => {
    await render(<AppearanceSettingsView {...binding()} layout="page" />);

    const headings = [...document.querySelectorAll("h2")].map((heading) => heading.textContent);
    expect(headings).toEqual(["Theme", "Fonts", "Layout"]);
    for (const id of [
      "setting-theme",
      "setting-base-font-size",
      "setting-use-system-ui-font",
      "setting-terminal-font",
      "setting-terminal-font-size",
      "setting-ui-density",
      "setting-chat-width",
    ]) {
      expect(document.getElementById(id)).not.toBeNull();
    }
    expect(document.getElementById("setting-message-trail-sound")).toBeNull();
    expect(document.getElementById("setting-app-icon")).toBeNull();
  });

  it("opens the theme pack editors in place from Edit", async () => {
    await render(<AppearanceSettingsView {...binding()} layout="page" />);

    const edit = page.getByRole("button", { name: "Edit", exact: true });
    const regionId = edit.element().getAttribute("aria-controls");
    expect(regionId).toBeTruthy();
    // The disclosure shell is the region's only child; it is inert while closed.
    const shell = () => document.getElementById(regionId!)?.firstElementChild;
    expect(edit.element().getAttribute("aria-expanded")).toBe("false");
    expect(shell()?.hasAttribute("inert")).toBe(true);

    await edit.click();

    const done = page.getByRole("button", { name: "Done", exact: true });
    await vi.waitFor(() => expect(done.element().getAttribute("aria-expanded")).toBe("true"));
    expect(shell()?.hasAttribute("inert")).toBe(false);
    expect(document.body.textContent).toContain("Dark theme");
    expect(document.body.textContent).toContain("Light theme");
  });
});
