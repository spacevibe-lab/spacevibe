// FILE: LayoutSettingsView.browser.tsx
// Purpose: Browser coverage for the Appearance page's Sidebar, Chat header and Environment
//          groups. The Hand off and Project actions switches are gone with the old header (D53).
// Layer: Browser UI test

import "../../../index.css";

import { afterEach, describe, expect, it, vi } from "vitest";
import { render } from "vitest-browser-react";

import { AppSettingsSchema, type AppSettingsBinding } from "~/appSettings";
import { LayoutSettingsView } from "./LayoutSettingsView";

function binding(): AppSettingsBinding {
  const defaults = AppSettingsSchema.makeUnsafe({});
  return { settings: defaults, defaults, updateSettings: vi.fn() };
}

function headings(): string[] {
  return [...document.querySelectorAll("h2")].map((heading) => heading.textContent ?? "");
}

describe("LayoutSettingsView on a page", () => {
  afterEach(() => {
    document.body.innerHTML = "";
  });

  it("draws the Sidebar, Chat header and Environment groups with their anchors", async () => {
    await render(<LayoutSettingsView {...binding()} layout="page" />);

    expect(headings()).toEqual(["Sidebar", "Chat header", "Environment"]);
    expect(document.getElementById("settings-section-layout")).not.toBeNull();
    expect(document.getElementById("environment-panel")).not.toBeNull();
    for (const id of ["setting-chats", "setting-thread-tabs", "setting-notepad"]) {
      expect(document.getElementById(id)).not.toBeNull();
    }
  });

  it("has no Hand off or Project actions switch on either layout", async () => {
    for (const page of [true, false]) {
      const screen = await render(
        page ? (
          <LayoutSettingsView {...binding()} layout="page" />
        ) : (
          <LayoutSettingsView {...binding()} />
        ),
      );
      expect(document.getElementById("setting-thread-tabs")).not.toBeNull();
      expect(document.getElementById("setting-hand-off")).toBeNull();
      expect(document.getElementById("setting-project-actions")).toBeNull();
      await screen.unmount();
    }
  });
});
