// FILE: SettingsSidebarNav.tsx
// Purpose: Settings sidebar: Overview and the nine pages under their group labels. Doubles
//          as a settings search surface: typing swaps the page list for ranked row matches
//          (same behavior as the editor file search), each opening the page that holds it.
// Layer: UI component
// Exports: SettingsSidebarNav

import { type KeyboardEvent as ReactKeyboardEvent, type ReactNode, useState } from "react";

import { NamedIcon } from "~/lib/namedIcons";
import { useSettingsNeedsYou } from "./settings/overview/useSettingsNeedsYou";
import { cn } from "~/lib/utils";
import { Badge } from "./ui/badge";
import { SearchInput } from "./ui/search-input";
import { SidebarLeadingIcon } from "./SidebarLeadingIcon";
import { useKeepAwakeState } from "../hooks/useKeepAwakeState";
import { useRecoveryToolsOffered } from "../hooks/useRecoveryToolsOffered";
import { SETTINGS_NAV_ITEMS, type SettingsSectionId } from "../settingsNavigation";
import { SETTINGS_PAGE_GROUPS, SETTINGS_PAGES, type SettingsPageId } from "../settingsPages";
import {
  rankSettingsSearchEntries,
  settingsSearchEntryTarget,
  settingsSearchEntryTitle,
  settingsSectionLabel,
  type SettingsSearchContext,
  type SettingsSearchEntry,
} from "../settingsSearchIndex";
import {
  SIDEBAR_ROW_HOVER_CLASS_NAME,
  SIDEBAR_ROW_IDLE_TEXT_CLASS_NAME,
  SIDEBAR_THREAD_ROW_BASE_CLASS_NAME,
} from "../sidebarRowStyles";
import {
  SETTINGS_SIDEBAR_ICON_CLASS_NAME,
  SETTINGS_SIDEBAR_ITEM_CLASS_NAME,
  SETTINGS_SIDEBAR_ITEM_LABEL_CLASS_NAME,
  SETTINGS_SIDEBAR_LIST_GAP_CLASS_NAME,
  SETTINGS_SIDEBAR_ROW_FILL_ACTIVE_CLASS_NAME,
  SETTINGS_SIDEBAR_ROW_FILL_HOVER_CLASS_NAME,
  SETTINGS_SIDEBAR_SECTION_CLASS_NAME,
  SETTINGS_SIDEBAR_SECTION_LABEL_CLASS_NAME,
} from "../settingsSidebarNavStyles";
import { useTranslation } from "~/i18n";

// Cap the result list so a broad query stays a quick scan rather than a wall of rows.
const SETTINGS_SEARCH_RESULTS_LIMIT = 12;

const SETTINGS_SECTION_ICON_BY_ID = new Map<SettingsSectionId, string>(
  SETTINGS_NAV_ITEMS.map((item) => [item.id, item.icon]),
);

function SettingsSearchResultRow(props: {
  entry: SettingsSearchEntry;
  onSelect: (entry: SettingsSearchEntry) => void;
}) {
  const { entry, onSelect } = props;
  const icon = SETTINGS_SECTION_ICON_BY_ID.get(entry.section) ?? "settings-gear-4";
  // Mirrors the project header + nested thread layout: the section reuses the nav row
  // (muted icon + label) and the matched setting sits below as an indented thread-style row.
  return (
    <li>
      <button
        type="button"
        className={cn(SETTINGS_SIDEBAR_ITEM_CLASS_NAME, SETTINGS_SIDEBAR_ROW_FILL_HOVER_CLASS_NAME)}
        onClick={() => onSelect(entry)}
      >
        <SidebarLeadingIcon size="sm" tone="text-inherit">
          <NamedIcon name={icon} className={SETTINGS_SIDEBAR_ICON_CLASS_NAME} />
        </SidebarLeadingIcon>
        <span className={SETTINGS_SIDEBAR_ITEM_LABEL_CLASS_NAME}>
          {settingsSectionLabel(entry.section)}
        </span>
      </button>
      <button
        type="button"
        className={cn(
          SIDEBAR_THREAD_ROW_BASE_CLASS_NAME,
          SIDEBAR_ROW_IDLE_TEXT_CLASS_NAME,
          SIDEBAR_ROW_HOVER_CLASS_NAME,
          "flex items-center",
        )}
        onClick={() => onSelect(entry)}
      >
        <span className="min-w-0 truncate">{settingsSearchEntryTitle(entry)}</span>
      </button>
    </li>
  );
}

/** One page in the nav. */
function SettingsNavRow(props: {
  isActive: boolean;
  icon: string;
  label: string;
  trailing?: ReactNode;
  onSelect: () => void;
}) {
  return (
    <li>
      <button
        type="button"
        aria-current={props.isActive ? "page" : undefined}
        className={cn(
          SETTINGS_SIDEBAR_ITEM_CLASS_NAME,
          props.isActive
            ? SETTINGS_SIDEBAR_ROW_FILL_ACTIVE_CLASS_NAME
            : SETTINGS_SIDEBAR_ROW_FILL_HOVER_CLASS_NAME,
        )}
        onClick={props.onSelect}
      >
        <SidebarLeadingIcon size="sm" tone="text-inherit">
          <NamedIcon name={props.icon} className={SETTINGS_SIDEBAR_ICON_CLASS_NAME} />
        </SidebarLeadingIcon>
        <span className={SETTINGS_SIDEBAR_ITEM_LABEL_CLASS_NAME}>{props.label}</span>
        {props.trailing}
      </button>
    </li>
  );
}

function SettingsNavGroup(props: {
  id: string;
  /** Null for entries above the groups (Overview), which need no heading. */
  label: string | null;
  children: ReactNode;
}) {
  return (
    <section
      aria-labelledby={props.label === null ? undefined : `settings-nav-${props.id}`}
      className={SETTINGS_SIDEBAR_SECTION_CLASS_NAME}
    >
      {props.label === null ? null : (
        <h2 id={`settings-nav-${props.id}`} className={SETTINGS_SIDEBAR_SECTION_LABEL_CLASS_NAME}>
          {props.label}
        </h2>
      )}
      <ul className={cn("flex flex-col", SETTINGS_SIDEBAR_LIST_GAP_CLASS_NAME)}>
        {props.children}
      </ul>
    </section>
  );
}

function SignInCountBadge(props: { count: number; title: string }) {
  return (
    <Badge
      variant="warning"
      size="sm"
      className="ml-auto rounded-full px-1.5 font-normal tabular-nums"
      title={props.title}
      aria-label={props.title}
    >
      {props.count}
    </Badge>
  );
}

/** How many things Settings › Overview lists under "Needs you". */
function NeedsYouCountBadge() {
  const { t } = useTranslation();
  const count = useSettingsNeedsYou().length;
  if (count === 0) return null;
  return <SignInCountBadge count={count} title={t("settings:overview_needsYouCount", { count })} />;
}

export function SettingsSidebarNav(props: {
  activePage: SettingsPageId;
  onSelectPage: (page: SettingsPageId) => void;
  /** A search result opens the section that holds its row (the page follows the section). */
  onSelectSection: (section: SettingsSectionId, options?: { target?: string }) => void;
  searchContext?: SettingsSearchContext | undefined;
}) {
  const { t } = useTranslation();
  const keepAwakeAvailable = useKeepAwakeState()?.available === true;
  const recoveryToolsOffered = useRecoveryToolsOffered();

  const { onSelectSection } = props;
  const [query, setQuery] = useState("");
  const trimmedQuery = query.trim();
  const isSearching = trimmedQuery.length > 0;
  const results = rankSettingsSearchEntries(trimmedQuery, SETTINGS_SEARCH_RESULTS_LIMIT, {
    ...props.searchContext,
    keepAwakeAvailable,
    recoveryToolsOffered,
  });

  const handleSelectResult = (entry: SettingsSearchEntry) => {
    const target = settingsSearchEntryTarget(entry);
    onSelectSection(entry.section, target ? { target } : undefined);
    setQuery("");
  };

  const handleSearchKeyDown = (event: ReactKeyboardEvent<HTMLInputElement>) => {
    if (event.key === "Enter") {
      event.preventDefault();
      const topMatch = results[0];
      if (topMatch) {
        handleSelectResult(topMatch);
      }
      return;
    }
    if (event.key === "Escape" && query.length > 0) {
      event.stopPropagation();
      setQuery("");
    }
  };

  return (
    <div className="px-1.5 py-1.5">
      <div className="mb-3 px-1">
        <SearchInput
          shape="capsule"
          value={query}
          spellCheck={false}
          autoCorrect="off"
          autoCapitalize="off"
          placeholder={t("settings:settings_searchPlaceholder")}
          aria-label={t("settings:searchSettings")}
          onChange={(event) => setQuery(event.target.value)}
          onKeyDown={handleSearchKeyDown}
        />
      </div>

      {isSearching ? (
        results.length === 0 ? (
          <p className={SETTINGS_SIDEBAR_SECTION_LABEL_CLASS_NAME}>
            {t("settings:noMatchingSettings")}
          </p>
        ) : (
          <ul
            aria-label={t("settings:settings_searchResults")}
            className={cn("flex flex-col", SETTINGS_SIDEBAR_LIST_GAP_CLASS_NAME)}
          >
            {results.map((entry) => (
              <SettingsSearchResultRow key={entry.id} entry={entry} onSelect={handleSelectResult} />
            ))}
          </ul>
        )
      ) : (
        <nav aria-label={t("settings:settings_sections")} className="flex flex-col">
          {[{ id: "top", label: null }, ...SETTINGS_PAGE_GROUPS].map((group) => {
            const pages = SETTINGS_PAGES.filter((page) => (page.group ?? "top") === group.id);
            if (pages.length === 0) return null;
            return (
              <SettingsNavGroup
                key={group.id}
                id={group.id}
                label={group.label === null ? null : t(group.label)}
              >
                {pages.map((page) => (
                  <SettingsNavRow
                    key={page.id}
                    isActive={page.id === props.activePage}
                    icon={page.icon}
                    label={t(page.label)}
                    trailing={page.id === "overview" ? <NeedsYouCountBadge /> : null}
                    onSelect={() => props.onSelectPage(page.id)}
                  />
                ))}
              </SettingsNavGroup>
            );
          })}
        </nav>
      )}
    </div>
  );
}
