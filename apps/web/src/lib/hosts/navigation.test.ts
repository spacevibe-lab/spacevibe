// FILE: navigation.test.ts
// Purpose: The hosts pane stays reachable — registered as a section, present in
//          the nav, and indexed for search.
// Layer: Web remote-access feature tests.

import { describe, expect, it } from "vitest";

import { normalizeSettingsSection, SETTINGS_SECTION_IDS } from "~/settingsNavigation";
import { SETTINGS_PAGES, settingsPageForSection } from "~/settingsPages";
import { SETTINGS_SEARCH_ENTRIES } from "~/settingsSearchIndex";
import { t } from "~/i18n";

describe("the hosts settings pane", () => {
  it("is a known settings section", () => {
    expect(SETTINGS_SECTION_IDS).toContain("connections");
    expect(normalizeSettingsSection("connections")).toBe("connections");
  });

  // The sidebar lists pages; the pane is reachable only through the page that holds it.
  it("is the Devices page in the settings nav", () => {
    const devices = SETTINGS_PAGES.find(
      (page) => page.id === settingsPageForSection("connections"),
    );

    expect(devices?.id).toBe("devices");
    expect(t(devices!.label)).toBe("Devices");
    expect(devices?.group).toBe("thisComputer");
    expect(devices?.sections).toContain("connections");
  });

  // Panels render null while inactive, so the sidebar cannot discover rows at
  // runtime — the index is the only way this pane is searchable.
  it("is searchable", () => {
    const entries = SETTINGS_SEARCH_ENTRIES.filter((entry) => entry.section === "connections");

    expect(entries.length).toBeGreaterThan(0);
    expect(entries.map((entry) => entry.title)).toEqual(
      expect.arrayContaining(["Control this computer", "Control other devices", "SSH"]),
    );
  });

  it("keeps every search entry on a real section", () => {
    for (const entry of SETTINGS_SEARCH_ENTRIES) {
      expect(SETTINGS_SECTION_IDS).toContain(entry.section);
    }
  });
});
