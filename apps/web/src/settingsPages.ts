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
 * Rows a page draws outside the page that holds their section, by their anchor. A search
 * result or link to one names the old section, so the target decides the page instead.
 */
export const SETTINGS_ROW_PAGES: Readonly<Record<string, SettingsPageId>> = {
  "setting-default-provider": "chats",
  "setting-new-threads": "chats",
  "setting-message-trail-microphone": "chats",
  "setting-message-trail-sound": "chats",
  "setting-stay-awake-for-remote-access": "devices",
};

/**
 * Pages whose groups mix rows from several sections, with their groups in the approved
 * screens' order. Each group is its own block in the page body, ordered by this list.
 */
export const SETTINGS_PAGE_BLOCKS = {
  chats: ["newChats", "conversation", "notifications", "voice", "codeReview", "confirmations"],
  appearance: ["theme", "fonts", "layout", "sidebar", "chatHeader", "environment", "window"],
  system: ["general", "privacy", "gettingStarted", "about", "repair", "reset"],
} as const satisfies Partial<Record<SettingsPageId, readonly string[]>>;

export type ComposedSettingsPageId = keyof typeof SETTINGS_PAGE_BLOCKS;
export type SettingsPageBlockId<P extends ComposedSettingsPageId> =
  (typeof SETTINGS_PAGE_BLOCKS)[P][number];

export function isComposedSettingsPage(page: SettingsPageId): page is ComposedSettingsPageId {
  return page in SETTINGS_PAGE_BLOCKS;
}

/** Where a group sits on its page (the CSS `order` of its block). */
export function settingsPageBlockOrder<P extends ComposedSettingsPageId>(
  page: P,
  block: SettingsPageBlockId<P>,
): number {
  return (SETTINGS_PAGE_BLOCKS[page] as readonly string[]).indexOf(block);
}

/**
 * Sections whose panel is one whole group of a composed page. The other sections of those
 * pages draw their groups themselves (`SettingsPageBlock`).
 */
export const SETTINGS_SECTION_PAGE_BLOCKS = {
  notifications: "notifications",
  advanced: "repair",
} as const satisfies Partial<Record<SettingsSectionId, string>>;

/** Where a section's block sits on its page: its group on a composed page, else its place. */
export function settingsSectionOrder(
  page: SettingsPageId,
  section: SettingsSectionId,
  index: number,
): number {
  const block = (SETTINGS_SECTION_PAGE_BLOCKS as Partial<Record<SettingsSectionId, string>>)[
    section
  ];
  if (!block || !isComposedSettingsPage(page)) return index;
  const order = (SETTINGS_PAGE_BLOCKS[page] as readonly string[]).indexOf(block);
  return order === -1 ? index : order;
}

/**
 * The page a settings URL shows. A row that moved to another page wins, then a `section`
 * over `page`, so every existing deep link (`?section=providers`) keeps working and lands on
 * the page that now holds that section; the nav clears `section` when it opens a page.
 */
export function resolveSettingsPage(search: Record<string, unknown>): SettingsPageId {
  const rowPage = typeof search.target === "string" ? SETTINGS_ROW_PAGES[search.target] : undefined;
  if (rowPage && SETTINGS_PAGES.some((page) => page.id === rowPage)) return rowPage;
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
