// FILE: settingsPages.ts
// Purpose: Group the settings sections into the redesign's pages, shown behind the
//          `settings-pages` dev switch (docs/specs/2026-12-12-settings-redesign.md).
// Layer: Route/UI support
// Exports: page ids, nav groups, section-to-page mapping, and the page search helpers

import { KEYBINDINGS_ICON_NAME } from "~/lib/icons";

import {
  isHostSettingsSection,
  isSettingsSectionAvailable,
  normalizeSettingsSection,
  type SettingsSectionId,
} from "./settingsNavigation";

export const SETTINGS_PAGE_IDS = [
  "overview",
  "agents",
  "usage",
  "tools",
  "chats",
  "appearance",
  "shortcuts",
  "devices",
  "storage",
  "system",
] as const;

export type SettingsPageId = (typeof SETTINGS_PAGE_IDS)[number];
export type SettingsPageGroupId = "agentsAndTools" | "workspace" | "thisComputer";

/** The page a settings route opens on when the URL names neither a page nor a section. */
export const DEFAULT_SETTINGS_PAGE: SettingsPageId = "overview";

export const SETTINGS_PAGE_GROUPS: ReadonlyArray<{ id: SettingsPageGroupId; label: string }> = [
  { id: "agentsAndTools", label: "settings:pageGroup_agentsAndTools" },
  { id: "workspace", label: "settings:navGroup_workspace" },
  { id: "thisComputer", label: "settings:pageGroup_thisComputer" },
];

export type SettingsPage = {
  id: SettingsPageId;
  /** Null for a page listed above the groups (Overview). */
  group: SettingsPageGroupId | null;
  /** English source key, translated at render time. */
  label: string;
  /** Stored icon name, drawn by lib/namedIcons.tsx. */
  icon: string;
  /**
   * The sections the page shows, top to bottom. Every section belongs to exactly one page;
   * a page with none (Overview) draws its own content.
   */
  sections: readonly SettingsSectionId[];
};

const ALL_SETTINGS_PAGES: readonly SettingsPage[] = [
  {
    id: "overview",
    group: null,
    label: "settings:page_overview",
    icon: "layout-grid",
    sections: [],
  },
  {
    id: "agents",
    group: "agentsAndTools",
    label: "settings:page_agents",
    icon: "robot-3",
    sections: ["accounts", "providers", "models", "skills"],
  },
  {
    id: "usage",
    group: "agentsAndTools",
    label: "settings:nav_usage",
    icon: "gauge",
    sections: ["usage"],
  },
  {
    id: "tools",
    group: "agentsAndTools",
    label: "settings:page_tools",
    icon: "plugin-1",
    sections: ["connectors", "integrations", "computer", "appsnap"],
  },
  {
    id: "chats",
    group: "workspace",
    label: "settings:nav_chats",
    icon: "chat-bubbles",
    sections: ["behavior", "notifications"],
  },
  {
    id: "appearance",
    group: "workspace",
    label: "common:nav_appearance",
    icon: "color-palette",
    sections: ["appearance", "layout"],
  },
  {
    id: "shortcuts",
    group: "workspace",
    label: "settings:nav_keyboardShortcuts",
    icon: KEYBINDINGS_ICON_NAME,
    sections: ["shortcuts"],
  },
  {
    id: "devices",
    group: "thisComputer",
    label: "settings:nav_devices",
    icon: "globe",
    sections: ["connections"],
  },
  {
    id: "storage",
    group: "thisComputer",
    label: "settings:page_storage",
    icon: "archive",
    sections: ["worktrees", "archived"],
  },
  {
    id: "system",
    group: "thisComputer",
    label: "settings:page_system",
    icon: "settings-gear-4",
    sections: ["general", "privacy", "advanced", "about"],
  },
];

/** Pages with their unavailable sections (a Beta-only section on Stable) left out. */
export function settingsPages(
  isAvailable: (section: SettingsSectionId) => boolean = isSettingsSectionAvailable,
): SettingsPage[] {
  return ALL_SETTINGS_PAGES.flatMap((page) => {
    const sections = page.sections.filter((section) => isAvailable(section));
    // A page whose sections are all unavailable is dropped; Overview declares none.
    return sections.length > 0 || page.sections.length === 0 ? [{ ...page, sections }] : [];
  });
}

export const SETTINGS_PAGES: readonly SettingsPage[] = settingsPages();

export function settingsPage(id: SettingsPageId): SettingsPage {
  return SETTINGS_PAGES.find((page) => page.id === id) ?? SETTINGS_PAGES[0]!;
}

export function settingsPageForSection(section: SettingsSectionId): SettingsPageId {
  return (
    ALL_SETTINGS_PAGES.find((page) => page.sections.includes(section))?.id ?? DEFAULT_SETTINGS_PAGE
  );
}

function isSettingsPageId(value: unknown): value is SettingsPageId {
  return SETTINGS_PAGE_IDS.some((id) => id === value);
}

/**
 * The page a settings URL shows. A `section` wins over `page`, so every existing deep link
 * (`?section=providers`) keeps working and lands on the page that now holds that section; the
 * nav clears `section` when it opens a page.
 */
export function resolveSettingsPage(search: Record<string, unknown>): SettingsPageId {
  if (typeof search.section === "string") {
    return settingsPageForSection(normalizeSettingsSection(search.section));
  }
  if (isSettingsPageId(search.page) && SETTINGS_PAGES.some((page) => page.id === search.page)) {
    return search.page;
  }
  return DEFAULT_SETTINGS_PAGE;
}

/** Scroll anchor around one section's block on its page. */
export function settingsSectionBlockId(section: SettingsSectionId): string {
  return `settings-section-${section}`;
}

/**
 * Where a deep link scrolls: its own `target`, else the named section's block when that section
 * is not the first on its page (the first one is already at the top).
 */
export function resolveSettingsScrollTarget(search: Record<string, unknown>): string | null {
  if (typeof search.target === "string" && search.target) return search.target;
  if (typeof search.section !== "string") return null;
  const section = normalizeSettingsSection(search.section);
  const page = settingsPage(settingsPageForSection(section));
  return page.sections[0] === section ? null : settingsSectionBlockId(section);
}

/** Route search for opening a page from the nav; section-scoped keys belong to the old page. */
export function settingsPageNavSearch(page: SettingsPageId) {
  return {
    page,
    section: undefined,
    target: undefined,
    account: undefined,
    provider: undefined,
  };
}

/**
 * The section that stands for the route in the computer routing. A link that names a section
 * routes by it, as before pages, so `?section=appsnap` still opens on this computer. A page
 * opened from the nav routes by its first section owned by the computer that runs the agents,
 * else its first section: it opens on the selected computer, which then shows only those
 * sections (Tools: Connectors and External agents; Computer use and AppSnap stay on this
 * computer, reached by picking it).
 */
export function settingsRouteSection(search: Record<string, unknown>): SettingsSectionId {
  if (typeof search.section === "string") return normalizeSettingsSection(search.section);
  const { sections } = settingsPage(resolveSettingsPage(search));
  // Overview reads this computer's agents and storage, so it routes like General.
  return sections.find((section) => isHostSettingsSection(section)) ?? sections[0] ?? "general";
}
