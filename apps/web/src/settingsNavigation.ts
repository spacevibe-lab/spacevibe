// FILE: settingsNavigation.ts
// Purpose: Share the settings topic taxonomy between the main sidebar and the settings screen.
// Layer: Route/UI support
// Exports: section ids, nav items, and search normalization helper

import { MCP_CONNECTORS_BETA_FEATURE } from "@spacevibe/shared/betaFeatures";

import { isBetaFeatureOn } from "~/betaFeatures";
import { KEYBINDINGS_ICON_NAME } from "~/lib/icons";

export const SETTINGS_SECTION_IDS = [
  "general",
  "accounts",
  "appearance",
  "layout",
  "notifications",
  "behavior",
  "appsnap",
  "computer",
  "shortcuts",
  "worktrees",
  "archived",
  "models",
  "providers",
  "skills",
  "usage",
  "connectors",
  "integrations",
  "connections",
  "privacy",
  "advanced",
  "about",
] as const;

export type SettingsSectionId = (typeof SETTINGS_SECTION_IDS)[number];

/**
 * Deep-link scroll targets inside settings panels. Each id is shared by its DOM owner and callers
 * that navigate with `?target=…`; the settings route resolves every target after the active panel
 * mounts.
 */
export const SETTINGS_TARGETS = {
  providerUpdates: "provider-updates",
  providerInstalls: "provider-installs",
  environmentPanel: "environment-panel",
} as const;

export type SettingsNavItem = {
  id: SettingsSectionId;
  label: string;
  /** Stored icon name, drawn by lib/namedIcons.tsx; search results show it beside the section. */
  icon: string;
  /**
   * Maturity label shown beside the section's first heading on its page
   * (`settingsSectionBadge`). Absent for a settled feature.
   */
  badge?: string;
};

/** Sections that exist only where their Beta-only feature is on. */
const SETTINGS_SECTION_BETA_FEATURES: Partial<Record<SettingsSectionId, string>> = {
  connectors: MCP_CONNECTORS_BETA_FEATURE,
};

/** False for a Beta-only section on Stable: no nav entry, search result, or deep link. */
export function isSettingsSectionAvailable(
  section: SettingsSectionId,
  isOn: (feature: string) => boolean = isBetaFeatureOn,
): boolean {
  const feature = SETTINGS_SECTION_BETA_FEATURES[section];
  return feature === undefined || isOn(feature);
}

const ALL_SETTINGS_NAV_ITEMS: readonly SettingsNavItem[] = [
  {
    id: "accounts",
    label: "settings:nav_accounts",
    icon: "people-id-card",
  },
  {
    id: "general",
    label: "settings:nav_general",
    icon: "settings-gear-4",
  },
  {
    id: "appearance",
    label: "common:nav_appearance",
    icon: "color-palette",
  },
  {
    id: "layout",
    label: "settings:nav_layout",
    icon: "layout-sidebar",
  },
  {
    id: "behavior",
    label: "settings:nav_chats",
    icon: "chat-bubbles",
  },
  {
    id: "notifications",
    label: "settings:nav_notifications",
    icon: "bell",
  },
  {
    id: "shortcuts",
    label: "settings:nav_keyboardShortcuts",
    icon: KEYBINDINGS_ICON_NAME,
  },
  {
    id: "providers",
    label: "settings:nav_providers",
    icon: "puzzle",
  },
  {
    id: "models",
    label: "settings:nav_models",
    icon: "brain",
  },
  {
    id: "skills",
    label: "settings:nav_skills",
    icon: "building-blocks",
  },
  {
    id: "usage",
    label: "settings:nav_usage",
    icon: "gauge",
  },
  {
    id: "connectors",
    label: "settings:connectors",
    icon: "connectors-1",
  },
  {
    id: "integrations",
    label: "settings:nav_externalAgents",
    icon: "plugin-1",
  },
  {
    id: "connections",
    label: "settings:nav_devices",
    icon: "globe",
  },
  {
    id: "computer",
    label: "settings:computerUse",
    icon: "computer-use",
    badge: "workspace:beta",
  },
  {
    id: "appsnap",
    label: "settings:appSnap",
    icon: "screen-capture",
  },
  {
    id: "worktrees",
    label: "settings:nav_worktrees",
    icon: "branch-simple",
  },
  {
    id: "archived",
    label: "settings:nav_archive",
    icon: "archive",
  },
  {
    id: "privacy",
    label: "settings:nav_privacy",
    icon: "shield",
  },
  {
    id: "advanced",
    label: "settings:nav_advanced",
    icon: "toolbox",
  },
  {
    id: "about",
    label: "settings:nav_about",
    icon: "circle-info",
  },
] as const;

export const SETTINGS_NAV_ITEMS: readonly SettingsNavItem[] = ALL_SETTINGS_NAV_ITEMS.filter(
  (item) => isSettingsSectionAvailable(item.id),
);

/** The section's maturity label (`workspace:beta`), or undefined once it is settled. */
export function settingsSectionBadge(section: SettingsSectionId): string | undefined {
  return SETTINGS_NAV_ITEMS.find((item) => item.id === section)?.badge;
}

/**
 * Stable DOM id for a settings row, derived from its (string) title. Shared by the row that
 * renders the anchor and by the search index that deep-links to it via `?target=…`, so the
 * two can't drift. Panels stay mounted and render null while inactive, so the slug only needs
 * to be unique within a section.
 */
export function settingRowAnchorId(title: string): string {
  const slug = title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return `setting-${slug}`;
}

/** Stable scroll target for one account's row on the Accounts page. */
export function providerAccountAnchorId(instanceId: string): string {
  return `setting-account-${instanceId.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`;
}

/**
 * Route search for opening a settings page (optionally scrolled to a row). Page-scoped keys
 * — an open account, a provider filter — belong to the page they were opened on, so moving
 * to any page clears them.
 */
export function settingsPageSearch(section: SettingsSectionId | undefined, target?: string) {
  return {
    // General is not the default page (Overview is), so it has to be named.
    section,
    target,
    // A section names its page (settingsPages.ts), so a page picked earlier must not outlive it.
    page: undefined,
    account: undefined,
    provider: undefined,
  };
}

/** Stable scroll target for one provider's card on the Accounts page. */
export function providerAccountsSectionId(provider: string): string {
  return `accounts-${provider.toLowerCase()}`;
}

export function normalizeSettingsSection(value: unknown): SettingsSectionId {
  if (typeof value !== "string") {
    return "general";
  }
  return (
    SETTINGS_SECTION_IDS.find(
      (candidate) => candidate === value && isSettingsSectionAvailable(candidate),
    ) ?? "general"
  );
}

/** Sections whose state lives on the computer that runs the agents, so Settings can open them on a connected computer. */
const HOST_SETTINGS_SECTIONS: ReadonlySet<SettingsSectionId> = new Set([
  "accounts",
  "worktrees",
  "archived",
  "models",
  "providers",
  "skills",
  "usage",
  "connectors",
  "integrations",
]);

export function isHostSettingsSection(section: SettingsSectionId): boolean {
  return HOST_SETTINGS_SECTIONS.has(section);
}
