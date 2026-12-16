// FILE: ComposerModelMenuPanel.tsx
// Purpose: Open panel of the redesigned composer model menu (dev-only `workspace-model-menu`
//   switch): search, agent rail, a grid of model tiles and the trait footer. State and commits
//   stay in ComposerModelPicker; this file owns layout and keyboard movement between regions.
// Layer: Chat composer presentation
// Depends on: the picker's rail, tile and trait-footer pieces and shared menu primitives.

import type { ProviderInstanceId } from "@spacevibe/contracts";
import {
  type ComponentProps,
  type KeyboardEvent as ReactKeyboardEvent,
  type ReactNode,
  type RefObject,
  useEffect,
  useState,
} from "react";

import { useTranslation } from "~/i18n";
import { SearchIcon, XIcon } from "~/lib/icons";
import { cn, isMacNavigatorPlatform } from "~/lib/utils";
import type { ProviderModelCatalog } from "../../hooks/useProviderModelCatalog";
import { PROVIDER_ICON_COMPONENT_BY_PROVIDER } from "../ProviderIcon";
import { Button } from "../ui/button";
import { Input } from "../ui/input";
import { Skeleton } from "../ui/skeleton";
import {
  type ComposerModelPickerRow as PickerRow,
  type ComposerModelPickerTab,
  type ModelMenuGridKey,
  MODEL_PICKER_POPUP_ATTRIBUTE,
  MODEL_PICKER_SHORTCUT_ROW_LIMIT,
  resolveModelMenuGridStep,
  STARRED_TAB,
} from "./ComposerModelPicker.logic";
import {
  ComposerModelPickerRail,
  type ComposerModelPickerProviderTab,
} from "./ComposerModelPickerTabs";
import { ComposerModelPickerTraitRows } from "./ComposerModelPickerTraitRows";
import { ComposerPickerMenuPopup } from "./ComposerPickerMenuPopup";
import { COMPOSER_PICKER_MODEL_LIST_SCROLL_CLASS_NAME } from "./composerPickerStyles";
import { ModelCatalogRefresh } from "./ModelCatalogRefresh";

const SECONDARY_TEXT_CLASS_NAME = "text-[var(--color-text-foreground-secondary)]";

type TileRenderer = (row: PickerRow, shortcutHint: string | null) => ReactNode;

/** True while the platform's shortcut modifier is down, so tiles can show their ⌘1–9 hints. */
function useShortcutModifierHeld(): boolean {
  const [held, setHeld] = useState(false);
  useEffect(() => {
    const isMac = isMacNavigatorPlatform();
    const sync = (event: KeyboardEvent) => setHeld(isMac ? event.metaKey : event.ctrlKey);
    // A modifier released in another window never sends its keyup here.
    const clear = () => setHeld(false);
    window.addEventListener("keydown", sync, { capture: true });
    window.addEventListener("keyup", sync, { capture: true });
    window.addEventListener("blur", clear);
    return () => {
      window.removeEventListener("keydown", sync, { capture: true });
      window.removeEventListener("keyup", sync, { capture: true });
      window.removeEventListener("blur", clear);
    };
  }, []);
  return held;
}

type Region = "search" | "rail" | "add" | "header" | "grid" | "footer";

// Tab order of the menu; a region with nothing to focus is skipped.
const REGION_ORDER: ReadonlyArray<Region> = ["search", "rail", "add", "header", "grid", "footer"];

const FOCUSABLE_SELECTOR =
  'input, button:not(:disabled), [role="menuitem"]:not([data-disabled]), [data-slot="menu-sub-trigger-base"]:not([data-disabled])';

function focusableIn(region: Element): HTMLElement[] {
  return [...region.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)];
}

function regionTarget(popup: Element, region: Region): HTMLElement | null {
  const element = popup.querySelector(`[data-model-menu-region="${region}"]`);
  if (!element) return null;
  if (region === "rail") {
    return (
      element.querySelector<HTMLElement>('[role="tab"][aria-selected="true"]') ??
      element.querySelector<HTMLElement>('[role="tab"]')
    );
  }
  if (region === "grid") {
    return (
      element.querySelector<HTMLElement>('[data-model-tile][aria-current="true"]') ??
      element.querySelector<HTMLElement>("[data-model-tile]:not([data-disabled])") ??
      focusableIn(element)[0] ??
      null
    );
  }
  return focusableIn(element)[0] ?? null;
}

function cycleRegion(popup: Element, current: Region | null, direction: 1 | -1) {
  const count = REGION_ORDER.length;
  const start = current === null ? (direction === 1 ? -1 : 0) : REGION_ORDER.indexOf(current);
  for (let step = 1; step <= count; step += 1) {
    const region = REGION_ORDER[(start + direction * step + count * 2) % count]!;
    const target = regionTarget(popup, region);
    if (target) {
      target.focus();
      return;
    }
  }
}

const GRID_KEYS = new Set(["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Home", "End"]);

function handleMenuKeyDown(event: ReactKeyboardEvent<HTMLElement>, onEnterSearch: () => void) {
  const popup = event.currentTarget;
  const target = event.target as HTMLElement;
  // Submenus are portalled: their keys bubble here through React but belong to them.
  const inPopup = popup.contains(target);
  if (event.key === "Tab") {
    // Tab walks the menu's regions instead of leaving (and closing) it.
    event.preventDefault();
    event.stopPropagation();
    if (!inPopup) return;
    const region = target.closest<HTMLElement>("[data-model-menu-region]")?.dataset
      .modelMenuRegion as Region | undefined;
    cycleRegion(popup, region ?? null, event.shiftKey ? -1 : 1);
    return;
  }
  if (!inPopup || event.key === "Escape" || event.metaKey || event.ctrlKey || event.altKey) return;
  const region = target.closest<HTMLElement>("[data-model-menu-region]")?.dataset.modelMenuRegion as
    | Region
    | undefined;
  if (region === undefined) return;

  const consume = () => {
    event.preventDefault();
    event.stopPropagation();
  };

  if (region === "search") {
    if (event.key === "Enter") {
      consume();
      onEnterSearch();
      return;
    }
    if (event.key === "ArrowDown") {
      consume();
      regionTarget(popup, "grid")?.focus();
      return;
    }
    // Keep typing and caret movement out of the menu's typeahead and list navigation.
    event.stopPropagation();
    return;
  }

  if (region === "rail") {
    const tab = target.closest<HTMLElement>('[role="tab"]');
    if (tab && ["ArrowUp", "ArrowDown", "Home", "End"].includes(event.key)) {
      consume();
      const tabs = [
        ...popup.querySelectorAll<HTMLElement>(
          '[data-model-menu-region="rail"] [role="tab"]:not([aria-disabled="true"])',
        ),
      ];
      if (tabs.length === 0) return;
      const index = tabs.indexOf(tab);
      const next =
        event.key === "Home"
          ? 0
          : event.key === "End"
            ? tabs.length - 1
            : (index + (event.key === "ArrowDown" ? 1 : -1) + tabs.length) % tabs.length;
      tabs[next]?.focus();
      tabs[next]?.click();
      return;
    }
    if (event.key === "ArrowRight") {
      consume();
      regionTarget(popup, "grid")?.focus();
      return;
    }
    // Enter and Space are the button's own.
    event.stopPropagation();
    return;
  }

  if (region === "add") {
    if (event.key === "ArrowRight") {
      consume();
      regionTarget(popup, "grid")?.focus();
      return;
    }
    // Enter and Space are the button's own.
    event.stopPropagation();
    return;
  }

  if (region === "grid") {
    const tile = target.closest<HTMLElement>("[data-model-tile]");
    // S stars or unstars the focused tile: its star button sits beside the menu item, out of
    // the arrow-key path.
    if (tile && (event.key === "s" || event.key === "S")) {
      consume();
      tile.parentElement?.querySelector<HTMLElement>("button[aria-pressed]")?.click();
      return;
    }
    if (tile && GRID_KEYS.has(event.key)) {
      consume();
      const tiles = [...popup.querySelectorAll<HTMLElement>("[data-model-tile]")];
      const next = resolveModelMenuGridStep(
        tiles.map((element) => {
          const rect = element.getBoundingClientRect();
          return { top: rect.top, left: rect.left };
        }),
        tiles.indexOf(tile),
        event.key as ModelMenuGridKey,
      );
      if (next === null) {
        regionTarget(popup, "search")?.focus();
      } else {
        tiles[next]?.focus();
        tiles[next]?.scrollIntoView({ block: "nearest" });
      }
      return;
    }
    // Enter on a tile picks it through the menu item; other buttons here keep their own keys.
    if (!tile) event.stopPropagation();
    return;
  }

  if (region === "header") {
    event.stopPropagation();
    return;
  }

  // Footer: left and right move inside the effort bar, up and down between controls.
  const bar = target.closest<HTMLElement>("[data-effort-bar]");
  if (bar && (event.key === "ArrowLeft" || event.key === "ArrowRight")) {
    consume();
    const segments = focusableIn(bar);
    const index = segments.indexOf(target);
    segments[
      Math.min(Math.max(index + (event.key === "ArrowRight" ? 1 : -1), 0), segments.length - 1)
    ]?.focus();
    return;
  }
  const footer = target.closest<HTMLElement>('[data-model-menu-region="footer"]');
  if (footer && (event.key === "ArrowUp" || event.key === "ArrowDown")) {
    consume();
    // The bar is one stop: its selected segment stands for it.
    const stops = focusableIn(footer).filter(
      (element) => element.role !== "radio" || element.tabIndex === 0,
    );
    const index = stops.findIndex((element) => element === target);
    const next = index + (event.key === "ArrowDown" ? 1 : -1);
    stops[Math.min(Math.max(next, 0), stops.length - 1)]?.focus();
    return;
  }
  // Submenu triggers open through the menu; plain buttons keep Enter and Space.
  if (target.closest('[data-slot^="menu-sub-trigger"]')) return;
  event.stopPropagation();
}

type TraitFooterProps = Omit<ComponentProps<typeof ComposerModelPickerTraitRows>, "effortControl">;

export function ComposerModelMenuPanel(props: {
  /** Rail entry whose tiles are shown. */
  tab: ComposerModelPickerTab;
  /** The shown account; null on Starred. */
  account: ComposerModelPickerProviderTab | null;
  providerTabs: ReadonlyArray<ComposerModelPickerProviderTab>;
  onTabChange: (tab: ComposerModelPickerTab) => void;
  onAddProviders?: (() => void) | undefined;
  query: string;
  onQueryChange: (query: string) => void;
  searchInputRef: RefObject<HTMLInputElement | null>;
  /** Matches per rail entry while a search is running; null outside a search. */
  matchCountFor: ((tab: ComposerModelPickerTab) => number) | null;
  totalMatches: number;
  rows: ReadonlyArray<PickerRow>;
  renderTile: TileRenderer;
  onSelectFirst: () => void;
  loading: boolean;
  setupMessage: string | null;
  discoveryError: string | undefined;
  selectionIssue: string | null;
  onSignIn: (account: ComposerModelPickerProviderTab) => void;
  onOpenProviderSetup: () => void;
  onRefreshModels: ProviderModelCatalog["refreshModels"] | undefined;
  /** Accounts whose catalogs load in the background: starred ones, and all while searching. */
  backgroundAccounts: ReadonlyArray<{
    provider: ComposerModelPickerProviderTab["provider"];
    instanceId: ProviderInstanceId;
  }>;
  footer: TraitFooterProps;
}) {
  const { t } = useTranslation();
  const modifierHeld = useShortcutModifierHeld();
  const modifierLabel = isMacNavigatorPlatform() ? "⌘" : "Ctrl ";

  const searching = props.matchCountFor !== null;
  const { account, rows } = props;
  const headerLabel = account === null ? t("chat:starred") : account.label;
  const headerDetail = searching
    ? t("chat:modelMenuMatchCount", { count: rows.length })
    : (account?.identity ??
      (rows.length > 0 ? t("chat:modelMenuModelCount", { count: rows.length }) : null));
  const headerFallback = headerDetail ? (
    <span className={cn("min-w-0 truncate text-ui-sm", SECONDARY_TEXT_CLASS_NAME)}>
      {headerDetail}
    </span>
  ) : null;

  const shortcutHintFor = (row: PickerRow) => {
    const index = rows.indexOf(row);
    return modifierHeld && row.selectableModel !== null && index < MODEL_PICKER_SHORTCUT_ROW_LIMIT
      ? `${modifierLabel}${index + 1}`
      : null;
  };

  const emptyMessage = (message: string) => (
    <p
      className={cn(
        "flex min-h-24 items-center justify-center px-4 text-center text-ui leading-snug",
        SECONDARY_TEXT_CLASS_NAME,
      )}
    >
      {message}
    </p>
  );

  let content: ReactNode;
  if (searching && props.totalMatches === 0) {
    content = emptyMessage(t("chat:modelMenuNoMatches", { query: props.query.trim() }));
  } else if (props.setupMessage !== null && account) {
    const AgentIcon = PROVIDER_ICON_COMPONENT_BY_PROVIDER[account.provider];
    content = (
      <div className="flex min-h-40 flex-1 flex-col items-center justify-center gap-3 px-4 text-center">
        <AgentIcon aria-hidden="true" className="size-7 text-foreground" />
        {account.needsSignIn ? (
          <p className={cn("text-ui leading-snug", SECONDARY_TEXT_CLASS_NAME)}>
            {t("chat:modelMenuSignInToUse", { value0: account.label })}
          </p>
        ) : (
          <div className="flex flex-col gap-1">
            <p className="text-ui font-medium text-foreground">
              {account.label} {t("chat:needsSetup")}
            </p>
            <p className={cn("text-ui-sm leading-snug", SECONDARY_TEXT_CLASS_NAME)}>
              {props.setupMessage}
            </p>
          </div>
        )}
        {account.needsSignIn ? (
          <Button type="button" size="sm" onClick={() => props.onSignIn(account)}>
            {t("chat:providerModelPicker_signIn")}
          </Button>
        ) : (
          <Button type="button" size="sm" variant="outline" onClick={props.onOpenProviderSetup}>
            {t("chat:openProviderSetup")}
          </Button>
        )}
      </div>
    );
  } else if (props.loading) {
    content = (
      <div
        role="status"
        aria-label={t("chat:providerModelPicker_loadingModels")}
        className="grid grid-cols-1 gap-1 @min-[25rem]/model-menu:grid-cols-2"
      >
        {Array.from({ length: 6 }, (_, index) => (
          <Skeleton key={index} data-model-tile-skeleton="" className="h-12 rounded-md" />
        ))}
      </div>
    );
  } else if (rows.length > 0) {
    content = (
      <div className="grid grid-cols-1 gap-1 @min-[25rem]/model-menu:grid-cols-2">
        {rows.map((row, index) => [
          row.groupLabel !== null && row.groupLabel !== rows[index - 1]?.groupLabel ? (
            <div
              key={`group:${row.key}`}
              className={cn(
                "col-span-full truncate px-2 pt-1 text-ui-sm leading-snug",
                SECONDARY_TEXT_CLASS_NAME,
              )}
            >
              {row.groupLabel}
            </div>
          ) : null,
          props.renderTile(row, shortcutHintFor(row)),
        ])}
      </div>
    );
  } else {
    content = emptyMessage(
      props.tab === STARRED_TAB
        ? t("chat:starAModelToPinItHereTogetherWith")
        : t("chat:noModelsFound"),
    );
  }

  const showsHeader = props.setupMessage === null && !(searching && props.totalMatches === 0);

  return (
    <ComposerPickerMenuPopup
      align="start"
      side="top"
      className="w-[min(30rem,92vw)] rounded-[var(--radius-menu)] bg-popover"
      {...{ [MODEL_PICKER_POPUP_ATTRIBUTE]: "" }}
      onKeyDownCapture={(event) => handleMenuKeyDown(event, props.onSelectFirst)}
    >
      {/* -m-1 takes the popup body's own padding, so the panel owns one 8px inset. */}
      <div className="@container/model-menu -m-1" data-model-menu="">
        <div className="flex flex-col gap-2 p-2">
          <div
            data-model-menu-region="search"
            className="flex min-h-7 items-center gap-2 rounded-md bg-[var(--color-background-button-secondary)] ps-2 pointer-coarse:min-h-11"
          >
            <SearchIcon
              aria-hidden="true"
              className={cn("size-3.5 shrink-0", SECONDARY_TEXT_CLASS_NAME)}
            />
            <Input
              className="flex min-h-7 min-w-0 flex-1 items-center bg-transparent shadow-none [&>[data-slot=input]]:px-0 [&>[data-slot=input]]:text-ui [&>[data-slot=input]]:placeholder:text-[var(--color-text-foreground-secondary)] [&>[data-slot=input]::-webkit-search-cancel-button]:hidden"
              nativeInput
              unstyled
              ref={props.searchInputRef}
              size="sm"
              type="search"
              aria-label={t("chat:modelMenuSearchLabel")}
              placeholder={t("chat:modelMenuSearch")}
              value={props.query}
              onChange={(event) => props.onQueryChange(event.target.value)}
            />
            {props.query ? (
              <button
                type="button"
                aria-label={t("chat:modelMenuClearSearch")}
                className={cn(
                  "flex size-7 shrink-0 cursor-pointer items-center justify-center rounded-md outline-none transition-colors hover:bg-row-hover hover:text-foreground focus-visible:ring-2 focus-visible:ring-[color:var(--color-border-focus)] focus-visible:ring-inset pointer-coarse:size-11",
                  SECONDARY_TEXT_CLASS_NAME,
                )}
                onClick={() => {
                  props.onQueryChange("");
                  props.searchInputRef.current?.focus();
                }}
              >
                <XIcon aria-hidden="true" className="size-3.5" />
              </button>
            ) : null}
          </div>
          <div className="flex min-w-0 items-stretch gap-2">
            <ComposerModelPickerRail
              tab={props.tab}
              providerTabs={props.providerTabs}
              matchCountFor={props.matchCountFor}
              onTabChange={props.onTabChange}
              onAddProviders={props.onAddProviders}
            />
            <div role="tabpanel" className="flex min-w-0 flex-1 flex-col gap-1">
              {showsHeader ? (
                <div
                  data-model-menu-region="header"
                  className="flex min-h-7 min-w-0 items-center justify-between gap-2 ps-2"
                >
                  <span className="min-w-0 truncate text-ui font-medium text-foreground">
                    {headerLabel}
                  </span>
                  {account && !props.setupMessage && props.onRefreshModels ? (
                    <ModelCatalogRefresh
                      key={account.instanceId}
                      provider={account.provider}
                      instanceId={account.instanceId}
                      onRefresh={props.onRefreshModels}
                      header={{ fallback: headerFallback }}
                    />
                  ) : (
                    headerFallback
                  )}
                </div>
              ) : null}
              {props.selectionIssue ? (
                <p role="status" className="px-2 text-ui-sm leading-snug text-destructive">
                  {props.selectionIssue}
                </p>
              ) : null}
              {props.discoveryError && props.setupMessage === null ? (
                <p className="px-2 text-ui-sm leading-snug text-destructive">
                  {props.discoveryError}
                </p>
              ) : null}
              {/* Only the tile column scrolls; search, rail and footer stay put. */}
              <div
                data-model-menu-region="grid"
                className={cn(
                  "flex max-h-[min(15rem,34vh)] min-h-12 flex-col overflow-y-auto overscroll-contain",
                  COMPOSER_PICKER_MODEL_LIST_SCROLL_CLASS_NAME,
                )}
              >
                {content}
              </div>
            </div>
          </div>
          <ComposerModelPickerTraitRows {...props.footer} effortControl="bar" />
        </div>
      </div>
      {props.onRefreshModels
        ? props.backgroundAccounts.map((background) => (
            <ModelCatalogRefresh
              key={background.instanceId}
              provider={background.provider}
              instanceId={background.instanceId}
              onRefresh={props.onRefreshModels!}
              silent
            />
          ))
        : null}
    </ComposerPickerMenuPopup>
  );
}
