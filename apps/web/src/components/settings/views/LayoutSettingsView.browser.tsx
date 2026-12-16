// FILE: LayoutSettingsView.browser.tsx
// Purpose: Browser coverage for the Appearance page's Sidebar, Chat header and Environment
//          groups, including the header switches that go while the new top bar is on.
// Layer: Browser UI test

import "../../../index.css";

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { render } from "vitest-browser-react";

const harness = vi.hoisted(() => ({ workspaceTopBar: false }));

vi.mock("~/featureFlags", async (importOriginal) => ({
  ...(await importOriginal<typeof import("~/featureFlags")>()),
  useWorkspaceTopBarEnabled: () => harness.workspaceTopBar,
}));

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
  beforeEach(() => {
    harness.workspaceTopBar = false;
  });

  afterEach(() => {
    document.body.innerHTML = "";
  });

  it("draws the Sidebar, Chat header and Environment groups with their anchors", async () => {
    await render(<LayoutSettingsView {...binding()} layout="page" />);

    expect(headings()).toEqual(["Sidebar", "Chat header", "Environment"]);
    expect(document.getElementById("settings-section-layout")).not.toBeNull();
    expect(document.getElementById("environment-panel")).not.toBeNull();
    for (const id of [
      "setting-chats",
      "setting-thread-tabs",
      "setting-hand-off",
      "setting-notepad",
    ]) {
      expect(document.getElementById(id)).not.toBeNull();
    }
  });

  it("drops Hand off and Project actions while the new top bar is on", async () => {
    harness.workspaceTopBar = true;
    await render(<LayoutSettingsView {...binding()} layout="page" />);

    expect(document.getElementById("setting-thread-tabs")).not.toBeNull();
    expect(document.getElementById("setting-hand-off")).toBeNull();
    expect(document.getElementById("setting-project-actions")).toBeNull();
  });

  it("keeps both switches on the old page", async () => {
    harness.workspaceTopBar = true;
    await render(<LayoutSettingsView {...binding()} />);

    expect(document.getElementById("setting-hand-off")).not.toBeNull();
    expect(document.getElementById("setting-project-actions")).not.toBeNull();
  });
});
