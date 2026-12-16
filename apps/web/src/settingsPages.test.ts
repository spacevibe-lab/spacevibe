import { describe, expect, it } from "vitest";

import { SETTINGS_SECTION_IDS, settingsPageSearch } from "./settingsNavigation";
import { GENERATED_SETTINGS_SEARCH_ROWS } from "./settingsSearchRows.generated";
import {
  DEFAULT_SETTINGS_PAGE,
  resolveSettingsPage,
  resolveSettingsScrollTarget,
  SETTINGS_PAGE_BLOCKS,
  SETTINGS_ROW_PAGES,
  SETTINGS_SECTION_PAGE_BLOCKS,
  isComposedSettingsPage,
  settingsPageForSection,
  settingsPageNavSearch,
  settingsRouteSection,
  settingsPages,
  settingsSectionBlockId,
  settingsSectionOrder,
} from "./settingsPages";

describe("settings pages", () => {
  it("moves only rows the settings search knows", () => {
    const targets = new Set(GENERATED_SETTINGS_SEARCH_ROWS.map((row) => row.target));
    for (const target of Object.keys(SETTINGS_ROW_PAGES)) expect(targets).toContain(target);
  });

  it("places a whole-section group on its own page's group list", () => {
    for (const [section, block] of Object.entries(SETTINGS_SECTION_PAGE_BLOCKS)) {
      const page = settingsPageForSection(section as keyof typeof SETTINGS_SECTION_PAGE_BLOCKS);
      expect(isComposedSettingsPage(page)).toBe(true);
      if (!isComposedSettingsPage(page)) continue;
      expect(SETTINGS_PAGE_BLOCKS[page]).toContain(block);
    }
    expect(settingsSectionOrder("chats", "notifications", 1)).toBe(2);
    expect(settingsSectionOrder("system", "advanced", 2)).toBe(4);
    expect(settingsSectionOrder("agents", "skills", 3)).toBe(3);
  });

  it("puts every section on exactly one page", () => {
    const pages = settingsPages(() => true);
    for (const section of SETTINGS_SECTION_IDS) {
      const owners = pages.filter((page) => page.sections.includes(section));
      expect(
        owners.map((page) => page.id),
        section,
      ).toHaveLength(1);
    }
  });

  it("leaves out unavailable sections and pages left empty by them", () => {
    const pages = settingsPages((section) => section !== "connectors" && section !== "usage");
    expect(pages.find((page) => page.id === "tools")?.sections).toEqual([
      "integrations",
      "computer",
      "appsnap",
    ]);
    expect(pages.some((page) => page.id === "usage")).toBe(false);
    // Overview declares no sections, so availability never drops it.
    expect(settingsPages(() => false).map((page) => page.id)).toEqual(["overview"]);
  });

  it("lets a section in the URL pick its page, so old deep links keep working", () => {
    expect(resolveSettingsPage({ section: "providers" })).toBe("agents");
    expect(resolveSettingsPage({ section: "layout", page: "agents" })).toBe("appearance");
    expect(resolveSettingsPage({ section: "not-a-section" })).toBe("system");
    // A row drawn on another page than its section's goes by its anchor.
    expect(resolveSettingsPage({ section: "general", target: "setting-new-threads" })).toBe(
      "chats",
    );
    expect(
      resolveSettingsPage({ section: "appearance", target: "setting-message-trail-sound" }),
    ).toBe("chats");
    expect(resolveSettingsPage({ section: "general", target: "setting-time-format" })).toBe(
      "system",
    );
  });

  it("reads the page param, and falls back to the default page", () => {
    expect(resolveSettingsPage({ page: "storage" })).toBe("storage");
    expect(resolveSettingsPage({ page: "nope" })).toBe(DEFAULT_SETTINGS_PAGE);
    expect(resolveSettingsPage({})).toBe(DEFAULT_SETTINGS_PAGE);
  });

  it("scrolls a deep link to its section unless that section opens the page", () => {
    expect(resolveSettingsScrollTarget({ section: "accounts" })).toBeNull();
    expect(resolveSettingsScrollTarget({ section: "models" })).toBe(
      settingsSectionBlockId("models"),
    );
    expect(resolveSettingsScrollTarget({ section: "models", target: "setting-x" })).toBe(
      "setting-x",
    );
    expect(resolveSettingsScrollTarget({ page: "agents" })).toBeNull();
  });

  it("routes a page by its first section owned by the computer that runs the agents", () => {
    expect(settingsRouteSection({ page: "agents" })).toBe("accounts");
    expect(settingsRouteSection({ page: "tools" })).toBe("connectors");
    expect(settingsRouteSection({ page: "chats" })).toBe("behavior");
    expect(settingsRouteSection({ page: "overview" })).toBe("general");
    expect(settingsRouteSection({})).toBe("general");
  });

  it("routes a link by the section it names, so this computer's tools open locally", () => {
    expect(settingsPageForSection("appsnap")).toBe("tools");
    expect(settingsRouteSection({ section: "appsnap" })).toBe("appsnap");
    expect(settingsRouteSection({ section: "computer", page: "tools" })).toBe("computer");
    expect(settingsRouteSection({ section: "models" })).toBe("models");
  });

  it("clears section-scoped keys when the nav opens a page, and the page when a link names a section", () => {
    expect(settingsPageNavSearch("usage")).toEqual({
      page: "usage",
      section: undefined,
      target: undefined,
      account: undefined,
      provider: undefined,
    });
    expect(settingsPageSearch("models").page).toBeUndefined();
    expect(settingsPageSearch("models").section).toBe("models");
  });
});
