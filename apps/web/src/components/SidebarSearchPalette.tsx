/**
 * SidebarSearchPalette - Command-style palette for sidebar actions, threads, and projects.
 *
 * Keeps the sidebar search UX aligned with the shared command primitives so
 * keyboard navigation and shortcut labels behave like the rest of the app.
 */
import {
  ArrowLeftIcon,
  CheckIcon,
  ChevronRightIcon,
  DeviceLaptopIcon,
  DownloadIcon,
  FolderAddIcon,
  ImportThreadIcon,
  MoonIcon,
  NewThreadIcon,
  SettingsIcon,
  SidechatIcon,
  SunIcon,
  UsageGaugeIcon,
} from "~/lib/icons";
import {
  ORCHESTRATION_SEARCH_THREADS_MAX_LIMIT,
  ORCHESTRATION_SEARCH_THREADS_MIN_QUERY_LENGTH,
  type ProjectImportProvider,
  PROVIDER_DISPLAY_NAMES,
  type ProviderInstanceId,
  type ThreadId,
} from "@spacevibe/contracts";
import { isGenericChatThreadTitle } from "@spacevibe/shared/chatThreads";
import { Autocomplete as AutocompletePrimitive } from "@base-ui/react/autocomplete";
import { type ComponentType, useEffect, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useDebouncedValue } from "@tanstack/react-pacer";
import { ProjectSidebarIcon } from "./ProjectSidebarIcon";
import { ProviderIcon as SharedProviderIcon } from "./ProviderIcon";
import { readNativeApi } from "~/nativeApi";
import { cn } from "~/lib/utils";
import { ShortcutKbd } from "./ui/kbd";

import {
  type SidebarSearchAction,
  type SidebarSearchHost,
  type SidebarSearchProject,
  type SidebarSearchTheme,
  type SidebarSearchThread,
  buildSidebarSearchServerThreadMatches,
  matchSidebarSearchActions,
  matchSidebarSearchProjects,
  matchSidebarSearchThemes,
  matchSidebarSearchThreads,
} from "./SidebarSearchPalette.logic";
import { useKeepAwakeState } from "../hooks/useKeepAwakeState";
import { useRecoveryToolsOffered } from "../hooks/useRecoveryToolsOffered";
import { useTheme } from "../hooks/useTheme";
import { getAvailableCodeThemes, getCodeThemeSeed } from "../theme/theme.logic";
import {
  Command,
  CommandDialog,
  CommandDialogPopup,
  CommandGroup,
  CommandGroupLabel,
  CommandItem,
  CommandStatus,
} from "./ui/command";
import { Button } from "./ui/button";
import { Input } from "./ui/input";
import type { ThreadImportTarget } from "~/lib/threadImport";
import { ImportChatPanel } from "~/projectImport/ImportChatPanel";
import type { SettingsSectionId } from "~/settingsNavigation";
import {
  rankSettingsSearchEntries,
  settingsSearchEntryDescription,
  settingsSearchEntryTarget,
  settingsSearchEntryTitle,
  settingsSectionLabel,
} from "~/settingsSearchIndex";
import { t, useTranslation } from "~/i18n";
import { swapVerticalArrowsForBottomInput } from "./paletteKeys";
import {
  PALETTE_GROUP_CLASS,
  PALETTE_GROUP_LABEL_CLASS,
  PALETTE_ICON_CLASS,
  PALETTE_INPUT_CLASS,
  PALETTE_ITEM_CLASS,
  PALETTE_KBD_CLASS,
  PALETTE_LIST_CLASS,
  PALETTE_META_CLASS,
  PALETTE_SCROLLER_CLASS,
  PALETTE_STATUS_CLASS,
  PALETTE_STATUS_ORDER_CLASS,
  PALETTE_TEXT_CLASS,
} from "./sidebarSearchPaletteStyles";

// Actions that live under the "Settings" heading when the palette is idle.
const SETTINGS_ACTION_IDS: ReadonlySet<string> = new Set(["settings", "usage-settings"]);

export type SidebarSearchPaletteMode = "search" | "import" | "import-projects";

interface SidebarSearchPaletteProps {
  open: boolean;
  mode: SidebarSearchPaletteMode;
  onModeChange: (mode: SidebarSearchPaletteMode) => void;
  onOpenChange: (open: boolean) => void;
  actions: readonly SidebarSearchAction[];
  projects: readonly SidebarSearchProject[];
  threads: readonly SidebarSearchThread[];
  onCreateChat: () => void;
  onCreateThread: () => void;
  homeDir: string | null;
  onOpenSettings: (section?: SettingsSectionId, options?: { target?: string }) => void;
  onOpenUsageSettings: () => void;
  onOpenProject: (projectId: string, host?: SidebarSearchHost) => void;
  onOpenThread: (threadId: string, host?: SidebarSearchHost) => void;
  importTargets: readonly ThreadImportTarget[];
  onImportThread: (target: ThreadImportTarget, externalId: string) => Promise<void>;
  onImportProjects: (providers: readonly ProjectImportProvider[]) => void;
  /** Opens a conversation that a single-chat import created or found already imported. */
  onOpenImportedThread: (threadId: ThreadId) => void;
}

// Second page of the "Import projects" command: pick which local tool to import from.
const IMPORT_PROJECTS_SOURCES: readonly {
  id: string;
  labelKey: string;
  providers: readonly ProjectImportProvider[];
}[] = [
  { id: "claude-code", labelKey: "workspace:fromClaudeCode", providers: ["claudeAgent"] },
  { id: "codex", labelKey: "workspace:fromCodex", providers: ["codex"] },
  { id: "all", labelKey: "workspace:fromClaudeCodeAndCodex", providers: ["claudeAgent", "codex"] },
];

function actionHandler(
  actionId: string,
  props: Pick<
    SidebarSearchPaletteProps,
    "onCreateChat" | "onCreateThread" | "onOpenSettings" | "onOpenUsageSettings"
  >,
): (() => void) | null {
  switch (actionId) {
    case "new-chat":
      return props.onCreateChat;
    case "new-thread":
      return props.onCreateThread;
    case "settings":
      return props.onOpenSettings;
    case "usage-settings":
      return props.onOpenUsageSettings;
    default:
      return null;
  }
}

type IconComponent = ComponentType<{ className?: string }>;

const ACTION_ICONS: Record<string, IconComponent> = {
  "new-chat": SidechatIcon,
  "new-thread": NewThreadIcon,
  "add-project": FolderAddIcon,
  "import-thread": ImportThreadIcon,
  "import-projects": DownloadIcon,
  settings: SettingsIcon,
  "usage-settings": UsageGaugeIcon,
};

const THREAD_SEARCH_DEBOUNCE_MS = 150;
const THREAD_SEARCH_STALE_TIME_MS = 10_000;

type ThemeCommandItem = {
  description: string;
  id: string;
  isActive: boolean;
  label: string;
  mode: "system" | "light" | "dark";
};

function queryTokens(query: string): string[] {
  return query
    .trim()
    .toLowerCase()
    .split(/\s+/)
    .filter((token) => token.length > 0);
}

function hasTokenEqual(query: string, token: string): boolean {
  return queryTokens(query).includes(token);
}

function createThemeCommandItem(
  mode: ThemeCommandItem["mode"],
  activeMode: ThemeCommandItem["mode"],
): ThemeCommandItem {
  if (mode === "system") {
    return {
      id: "theme-command:system",
      label: t("workspace:searchPalette_themeSwitchToSystem"),
      description: t("workspace:matchYourOSAppearanceSetting"),
      mode,
      isActive: activeMode === mode,
    };
  }

  return {
    id: `theme-command:${mode}`,
    label: t("workspace:switchToTheme", { value0: mode }),
    description:
      mode === "light"
        ? t("workspace:themeOptions_lightDescription")
        : t("workspace:themeOptions_darkDescription"),
    mode,
    isActive: activeMode === mode,
  };
}

// Treat any token of length >= 2 that is a prefix of `keyword` as a match,
// so typing `th` / `the` already starts surfacing theme actions.
function hasTokenPrefixOf(query: string, keyword: string): boolean {
  return queryTokens(query).some((token) => token.length >= 2 && keyword.startsWith(token));
}

// Keep the palette quiet by default, then expose focused appearance actions
// once the user is clearly asking about theme modes.
function buildThemeCommandItems(input: {
  query: string;
  resolvedTheme: "light" | "dark";
  theme: "system" | "light" | "dark";
}): ThemeCommandItem[] {
  const normalizedQuery = input.query.trim().toLowerCase();
  if (!normalizedQuery) {
    return [];
  }

  if (
    hasTokenEqual(normalizedQuery, "system") ||
    hasTokenEqual(normalizedQuery, "auto") ||
    hasTokenEqual(normalizedQuery, "automatic") ||
    hasTokenEqual(normalizedQuery, "os")
  ) {
    return [createThemeCommandItem("system", input.theme)];
  }

  if (hasTokenEqual(normalizedQuery, "light")) {
    return [
      createThemeCommandItem("light", input.theme),
      createThemeCommandItem("system", input.theme),
    ];
  }

  if (hasTokenEqual(normalizedQuery, "dark")) {
    return [
      createThemeCommandItem("dark", input.theme),
      createThemeCommandItem("system", input.theme),
    ];
  }

  if (
    hasTokenPrefixOf(normalizedQuery, "theme") ||
    hasTokenPrefixOf(normalizedQuery, "appearance")
  ) {
    const nextMode = input.resolvedTheme === "dark" ? "light" : "dark";
    return [
      createThemeCommandItem(nextMode, input.theme),
      createThemeCommandItem("system", input.theme),
    ];
  }

  return [];
}

function CodeThemeBadge(props: { accent: string; background: string; foreground: string }) {
  const { t } = useTranslation();

  return (
    <span
      aria-hidden="true"
      className="inline-flex size-6 shrink-0 items-center justify-center rounded-full border font-medium text-ui-xs leading-none tracking-[-0.01em]"
      style={{
        backgroundColor: props.background,
        borderColor: `${props.foreground}26`,
        color: props.accent,
      }}
    >
      {t("workspace:aa")}
    </span>
  );
}

const THEME_MODE_ICONS: Record<"system" | "light" | "dark", IconComponent> = {
  system: DeviceLaptopIcon,
  light: SunIcon,
  dark: MoonIcon,
};

function threadMatchLabel(input: {
  matchKind: "message" | "project" | "title" | "host";
  messageMatchCount: number;
}): string | null {
  if (input.matchKind === "message") {
    return input.messageMatchCount > 1
      ? t("workspace:chatHits", { value0: input.messageMatchCount })
      : t("workspace:chatMatch");
  }
  if (input.matchKind === "project") {
    return t("workspace:projectMatch");
  }
  if (input.matchKind === "host") {
    return "Computer match";
  }
  return null;
}

function tokenizeHighlightQuery(query: string): string[] {
  const tokens = query
    .trim()
    .toLowerCase()
    .split(/\s+/)
    .filter((token) => token.length > 0)
    .filter((token, index, allTokens) => allTokens.indexOf(token) === index);
  return tokens.toSorted((left, right) => right.length - left.length);
}

function escapeRegExp(value: string): string {
  return value.replaceAll(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function HighlightedText(props: { text: string; query: string; className?: string }) {
  const tokens = tokenizeHighlightQuery(props.query);
  let segments: Array<{ key: string; text: string; highlighted: boolean }>;
  if (tokens.length === 0) {
    segments = [{ key: "full", text: props.text, highlighted: false }];
  } else {
    const pattern = new RegExp(`(${tokens.map(escapeRegExp).join("|")})`, "gi");
    const parts = props.text.split(pattern).filter((part) => part.length > 0);
    let offset = 0;
    segments = parts.map((part) => {
      const segment = {
        key: `${offset}-${part.length}`,
        text: part,
        highlighted: tokens.some((token) => token === part.toLowerCase()),
      };
      offset += part.length;
      return segment;
    });
  }

  return (
    <span className={props.className}>
      {segments.map((segment) =>
        segment.highlighted ? (
          <mark
            key={segment.key}
            className="rounded-[3px] bg-amber-200/80 px-[1px] text-current dark:bg-amber-300/25"
          >
            {segment.text}
          </mark>
        ) : (
          <span key={segment.key}>{segment.text}</span>
        ),
      )}
    </span>
  );
}

export function SidebarSearchPalette(props: SidebarSearchPaletteProps) {
  const { t } = useTranslation();
  const keepAwakeAvailable = useKeepAwakeState()?.available === true;
  const recoveryToolsOffered = useRecoveryToolsOffered();

  const { activeTheme, resolvedTheme, setCodeThemeId, setTheme, theme } = useTheme();
  const [query, setQuery] = useState("");
  // Codex and Claude Code chats are found by the project-import lookup; the account +
  // ID form stays for the other agents, behind one row.
  const legacyImportTargets = useMemo(
    () =>
      props.importTargets.filter(
        (target) => target.provider !== "codex" && target.provider !== "claudeAgent",
      ),
    [props.importTargets],
  );
  const [importOtherAgents, setImportOtherAgents] = useState(false);
  const [importTargetId, setImportTargetId] = useState<ProviderInstanceId | null>(
    legacyImportTargets[0]?.instanceId ?? null,
  );
  const [importId, setImportId] = useState("");
  const [importError, setImportError] = useState<string | null>(null);
  const [isImporting, setIsImporting] = useState(false);
  // Derived fallback (no syncing effect): an unavailable provider renders as
  // the first available one, and the user's pick resurfaces if it comes back.
  const importTarget =
    legacyImportTargets.find((target) => target.instanceId === importTargetId) ??
    legacyImportTargets[0] ??
    null;
  const importProvider = importTarget?.provider ?? "cursor";
  useEffect(() => {
    if (props.open) {
      return;
    }
    // Timeout-0 keeps the reset writes asynchronous (the palette is already
    // hidden), which keeps this component eligible for React Compiler.
    const timeoutId = window.setTimeout(() => {
      setQuery("");
      setImportTargetId(legacyImportTargets[0]?.instanceId ?? null);
      setImportOtherAgents(false);
      setImportId("");
      setImportError(null);
      setIsImporting(false);
    }, 0);
    return () => window.clearTimeout(timeoutId);
  }, [legacyImportTargets, props.open]);

  const trimmedQuery = query.trim();
  const matchedActions = matchSidebarSearchActions(props.actions, query);
  // Idle: "Quick actions" then "Settings", like the ⌘P menu. Searching: one flat
  // "Actions" group so a query never has to guess which heading a hit sits under.
  const quickActions = query
    ? matchedActions
    : matchedActions.filter((action) => !SETTINGS_ACTION_IDS.has(action.id));
  const settingsActions = query
    ? []
    : matchedActions.filter((action) => SETTINGS_ACTION_IDS.has(action.id));
  const themeCommandItems = buildThemeCommandItems({
    query,
    resolvedTheme,
    theme,
  });
  const currentCodeThemeItems: SidebarSearchTheme[] = getAvailableCodeThemes(resolvedTheme).map(
    (option) => ({
      id: `theme-code:${resolvedTheme}:${option.id}`,
      type: "code-theme",
      label: option.label,
      description: t("workspace:applyToTheCurrentThemeSlot", { value0: resolvedTheme }),
      keywords: ["appearance", "theme", resolvedTheme, option.id],
      codeThemeId: option.id,
      variant: resolvedTheme,
      isActive: activeTheme.codeThemeId === option.id,
    }),
  );
  const matchedCurrentThemes =
    query.trim().length === 0 ? [] : matchSidebarSearchThemes(currentCodeThemeItems, query);
  const showThemeSection =
    query.trim().length > 0 && (themeCommandItems.length > 0 || matchedCurrentThemes.length > 0);
  const matchedProjects = matchSidebarSearchProjects(props.projects, query);
  // Message bodies are only loaded for recently opened threads, so message
  // matches for the rest come from the server's persisted history.
  const [debouncedThreadQuery] = useDebouncedValue(trimmedQuery, {
    wait: THREAD_SEARCH_DEBOUNCE_MS,
  });
  const { data: serverThreadSearch } = useQuery({
    queryKey: ["sidebar-palette-thread-search", debouncedThreadQuery],
    queryFn: async () => {
      const api = readNativeApi();
      if (!api) return null;
      const result = await api.orchestration.searchThreads({
        query: debouncedThreadQuery,
        limit: ORCHESTRATION_SEARCH_THREADS_MAX_LIMIT,
      });
      return { query: debouncedThreadQuery, matches: result.matches };
    },
    enabled:
      props.open && debouncedThreadQuery.length >= ORCHESTRATION_SEARCH_THREADS_MIN_QUERY_LENGTH,
    staleTime: THREAD_SEARCH_STALE_TIME_MS,
    placeholderData: (previous) => previous,
  });
  const serverThreadMatches = useMemo(
    () =>
      trimmedQuery.length >= ORCHESTRATION_SEARCH_THREADS_MIN_QUERY_LENGTH
        ? buildSidebarSearchServerThreadMatches(serverThreadSearch, trimmedQuery)
        : undefined,
    [serverThreadSearch, trimmedQuery],
  );
  const matchedSettings = rankSettingsSearchEntries(query, 12, {
    keepAwakeAvailable,
    recoveryToolsOffered,
  });
  // Scoring normalizes and scans every message of every thread; keep it keyed
  // on the thread set and query so highlight/keyboard/state re-renders and
  // unrelated store flushes do not rescore the whole workspace.
  const matchedThreads = useMemo(
    () => matchSidebarSearchThreads(props.threads, query, undefined, serverThreadMatches),
    [props.threads, query, serverThreadMatches],
  );
  const hasSearchResults =
    matchedActions.length > 0 ||
    themeCommandItems.length > 0 ||
    matchedCurrentThemes.length > 0 ||
    matchedSettings.length > 0 ||
    matchedProjects.length > 0 ||
    matchedThreads.length > 0;
  const importFieldLabel = t("workspace:searchPalette_sessionId");
  const importPlaceholder =
    importProvider === "cursor"
      ? t("workspace:pasteACursorSessionId")
      : importProvider === "droid"
        ? t("workspace:pasteADroidSessionId")
        : importProvider === "opencode"
          ? t("workspace:pasteAnOpenCodeSessionId")
          : t("workspace:pasteACodexThreadId");

  const submitImport = () => {
    const normalizedImportId = importId.trim();
    if (!normalizedImportId || !importTarget || isImporting) {
      return;
    }
    setImportError(null);
    setIsImporting(true);
    void Promise.resolve(props.onImportThread(importTarget, normalizedImportId))
      .then(() => {
        props.onOpenChange(false);
      })
      .catch((error: unknown) => {
        setImportError(
          error instanceof Error
            ? error.message
            : t("workspace:searchPalette_failedToImportThread"),
        );
      })
      .finally(() => {
        setIsImporting(false);
      });
  };

  const renderActionItem = (action: SidebarSearchAction) => {
    const onSelect = action.run ?? actionHandler(action.id, props);
    const Icon = action.icon ?? ACTION_ICONS[action.id];
    return (
      <CommandItem
        key={action.id}
        value={`action:${action.id}`}
        className={PALETTE_ITEM_CLASS}
        onMouseDown={(event) => {
          event.preventDefault();
        }}
        onClick={() => {
          if (action.id === "import-thread") {
            setImportError(null);
            setImportId("");
            setImportTargetId(legacyImportTargets[0]?.instanceId ?? null);
            setImportOtherAgents(false);
            props.onModeChange("import");
            return;
          }
          if (action.id === "import-projects") {
            setQuery("");
            props.onModeChange("import-projects");
            return;
          }
          if (!onSelect) return;
          props.onOpenChange(false);
          onSelect();
        }}
      >
        {Icon ? (
          <Icon className={PALETTE_ICON_CLASS} />
        ) : (
          <span className="size-3.5 shrink-0" aria-hidden="true" />
        )}
        <span className={PALETTE_TEXT_CLASS}>{action.label}</span>
        {action.metaLabel ? <span className={PALETTE_META_CLASS}>{action.metaLabel}</span> : null}
        {action.shortcutLabel ? (
          <ShortcutKbd shortcutLabel={action.shortcutLabel} className={PALETTE_KBD_CLASS} />
        ) : null}
        {action.id === "import-projects" ? (
          <ChevronRightIcon className={PALETTE_ICON_CLASS} />
        ) : null}
      </CommandItem>
    );
  };

  const normalizedSourceQuery = query.trim().toLowerCase();
  const importProjectsSources = IMPORT_PROJECTS_SOURCES.filter((source) =>
    t(source.labelKey).toLowerCase().includes(normalizedSourceQuery),
  );

  return (
    <CommandDialog open={props.open} onOpenChange={props.onOpenChange}>
      <CommandDialogPopup placement="composer">
        {props.mode === "import" && !importOtherAgents ? (
          <ImportChatPanel
            onBack={() => props.onModeChange("search")}
            onClose={() => props.onOpenChange(false)}
            onOpenThread={props.onOpenImportedThread}
            onImportProjects={() => props.onImportProjects(["claudeAgent", "codex"])}
            otherAgents={
              legacyImportTargets.length > 0
                ? {
                    names: [
                      ...new Set(
                        legacyImportTargets.map(
                          (target) => PROVIDER_DISPLAY_NAMES[target.provider],
                        ),
                      ),
                    ].join(", "),
                    open: () => {
                      setImportError(null);
                      setImportId("");
                      setImportOtherAgents(true);
                    },
                  }
                : null
            }
          />
        ) : props.mode === "import" ? (
          <div className="flex flex-col overflow-hidden">
            <div className="border-b border-border px-4 py-3">
              <div className="flex items-start gap-3">
                <Button
                  size="icon"
                  variant="ghost"
                  className="-ml-1 mt-[-2px] size-8 shrink-0"
                  aria-label={t("common:app_back")}
                  onClick={() => {
                    setImportError(null);
                    setImportOtherAgents(false);
                  }}
                >
                  <ArrowLeftIcon className="size-4" />
                </Button>
                <div>
                  <p className="text-ui-lg leading-snug font-medium text-foreground">
                    {t("workspace:searchPalette_importTitle")}
                  </p>
                  <p className="mt-1 text-ui leading-snug text-muted-foreground">
                    {t("workspace:searchPalette_importDescription")}
                  </p>
                </div>
              </div>
            </div>
            <div className="space-y-4 px-4 py-4">
              <div className="space-y-2">
                <p className="text-ui leading-snug font-medium text-muted-foreground">
                  {t("workspace:models_customModelProvider")}
                </p>
                <div
                  role="radiogroup"
                  aria-label={t("workspace:providerAccount")}
                  className="grid max-h-44 grid-cols-1 gap-2 overflow-y-auto overscroll-contain pe-1 sm:grid-cols-2"
                  data-testid="import-target-options"
                >
                  {legacyImportTargets.map((target) => (
                    <Button
                      key={target.instanceId}
                      role="radio"
                      aria-checked={importTarget?.instanceId === target.instanceId}
                      aria-label={t("workspace:symbol2", {
                        value0: target.label,
                        value1: PROVIDER_DISPLAY_NAMES[target.provider],
                      })}
                      className="h-auto min-h-11 w-full min-w-0 justify-start gap-2 rounded-lg px-3 py-2 text-left aria-checked:bg-muted aria-checked:hover:bg-muted/80 sm:h-auto sm:w-full"
                      variant="outline"
                      onClick={() => setImportTargetId(target.instanceId)}
                    >
                      <SharedProviderIcon provider={target.provider} className="size-[15px]" />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-ui font-medium">{target.label}</span>
                        <span className="block truncate text-ui-xs text-muted-foreground">
                          {PROVIDER_DISPLAY_NAMES[target.provider]}
                        </span>
                      </span>
                    </Button>
                  ))}
                </div>
                {legacyImportTargets.length === 0 ? (
                  <p className="text-ui leading-snug text-muted-foreground">
                    {t("workspace:noConnectedProvidersExposeChatImportInThisBuild")}
                  </p>
                ) : null}
              </div>
              <div className="space-y-2">
                <p className="text-ui leading-snug font-medium text-muted-foreground">
                  {importFieldLabel}
                </p>
                <Input
                  autoFocus
                  nativeInput
                  placeholder={importPlaceholder}
                  value={importId}
                  disabled={legacyImportTargets.length === 0}
                  onChange={(event) => setImportId(event.currentTarget.value)}
                  onKeyDown={(event) => {
                    if (event.key === "Enter") {
                      event.preventDefault();
                      void submitImport();
                    }
                  }}
                />
                <p className="text-ui leading-snug text-muted-foreground">
                  {importProvider === "cursor"
                    ? t("workspace:cursorResumesAPersistedSessionBySessionId")
                    : importProvider === "droid"
                      ? t("workspace:droidResumesAPersistedSessionBySessionId")
                      : importProvider === "opencode"
                        ? t("workspace:openCodeResumesAPersistedSessionBySessionId")
                        : t("workspace:ohMyPiResumesAPersistedSessionBySession")}
                </p>
              </div>
              {importError ? (
                <p className="rounded-md border border-destructive/20 bg-destructive/5 px-3 py-2 text-ui leading-snug text-destructive">
                  {importError}
                </p>
              ) : null}
              <div className="flex justify-end gap-2">
                <Button
                  variant="ghost"
                  onClick={() => {
                    setImportError(null);
                    props.onOpenChange(false);
                  }}
                >
                  {t("common:form_cancel")}
                </Button>
                <Button
                  disabled={
                    legacyImportTargets.length === 0 || importId.trim().length === 0 || isImporting
                  }
                  onClick={submitImport}
                >
                  {isImporting
                    ? t("workspace:searchPalette_importing")
                    : t("workspace:theme_import")}
                </Button>
              </div>
            </div>
          </div>
        ) : props.mode === "import-projects" ? (
          <Command autoHighlight="always" loopFocus={false} mode="none">
            <div className="flex items-center ps-2">
              <Button
                size="icon"
                variant="ghost"
                aria-label={t("workspace:backToCommands")}
                className="size-7 shrink-0"
                onClick={() => {
                  setQuery("");
                  props.onModeChange("search");
                }}
              >
                <ArrowLeftIcon className="size-3.5" />
              </Button>
              <AutocompletePrimitive.Input
                autoFocus
                className={cn(PALETTE_INPUT_CLASS, "ps-2")}
                placeholder={t("workspace:importProjectsFrom")}
                value={query}
                onChange={(event) => setQuery(event.currentTarget.value)}
                onKeyDown={(event) => {
                  swapVerticalArrowsForBottomInput(event);
                  if (event.key === "Backspace" && query.length === 0) {
                    event.preventDefault();
                    props.onModeChange("search");
                  }
                }}
              />
            </div>
            <div className={PALETTE_SCROLLER_CLASS}>
              <AutocompletePrimitive.List className={PALETTE_LIST_CLASS}>
                {importProjectsSources.length > 0 ? (
                  <CommandGroup className={PALETTE_GROUP_CLASS}>
                    <CommandGroupLabel className={PALETTE_GROUP_LABEL_CLASS}>
                      <span>{t("workspace:importProjects")}</span>
                    </CommandGroupLabel>
                    {importProjectsSources.map((source) => (
                      <CommandItem
                        key={source.id}
                        value={`import-projects:${source.id}`}
                        className={PALETTE_ITEM_CLASS}
                        onMouseDown={(event) => {
                          event.preventDefault();
                        }}
                        onClick={() => {
                          props.onOpenChange(false);
                          props.onImportProjects(source.providers);
                        }}
                      >
                        <span className="flex shrink-0 items-center gap-1">
                          {source.providers.map((provider) => (
                            <SharedProviderIcon
                              key={provider}
                              provider={provider}
                              className={PALETTE_ICON_CLASS}
                            />
                          ))}
                        </span>
                        <span className={PALETTE_TEXT_CLASS}>{t(source.labelKey)}</span>
                      </CommandItem>
                    ))}
                  </CommandGroup>
                ) : null}
              </AutocompletePrimitive.List>
            </div>
            <CommandStatus className={cn("p-0", PALETTE_STATUS_ORDER_CLASS)}>
              {importProjectsSources.length === 0 ? (
                <div className={PALETTE_STATUS_CLASS}>{t("workspace:noMatchingImportSource")}</div>
              ) : null}
            </CommandStatus>
          </Command>
        ) : (
          <>
            <Command autoHighlight="always" loopFocus={false} mode="none">
              {/* Bare input, no hairline: the header row IS the input, like ⌘P. */}
              <div className="relative">
                <AutocompletePrimitive.Input
                  autoFocus
                  className={PALETTE_INPUT_CLASS}
                  placeholder={t("workspace:searchChatsOrRunACommand")}
                  value={query}
                  onChange={(event) => setQuery(event.currentTarget.value)}
                  onKeyDown={swapVerticalArrowsForBottomInput}
                />
              </div>
              <div className={PALETTE_SCROLLER_CLASS}>
                <AutocompletePrimitive.List className={PALETTE_LIST_CLASS}>
                  {/* Recent threads lead when idle (mirrors the Ctrl+Tab switcher order);
                    with a query the group turns into the thread matches. */}
                  {matchedThreads.length > 0 ? (
                    <CommandGroup className={PALETTE_GROUP_CLASS}>
                      <CommandGroupLabel className={PALETTE_GROUP_LABEL_CLASS}>
                        <span>{query ? t("chat:views_threads") : t("workspace:recentChats")}</span>
                      </CommandGroupLabel>
                      {matchedThreads.map(
                        ({ id, matchKind, messageMatchCount, snippet, thread }) => {
                          const matchLabel = threadMatchLabel({ matchKind, messageMatchCount });
                          const normalizedQuery = trimmedQuery
                            .replaceAll(/\s+/g, " ")
                            .toLowerCase();
                          const matchContext =
                            snippet ??
                            (matchKind === "host"
                              ? thread.host?.name
                              : matchKind === "project"
                                ? [
                                    ...new Set([
                                      thread.projectName,
                                      thread.projectRemoteName,
                                      thread.spaceName,
                                    ]),
                                  ]
                                    .filter((name) =>
                                      name
                                        .trim()
                                        .replaceAll(/\s+/g, " ")
                                        .toLowerCase()
                                        .includes(normalizedQuery),
                                    )
                                    .join(" · ")
                                : null);
                          return (
                            <CommandItem
                              key={id}
                              value={id}
                              disabled={thread.host?.unavailable}
                              className={cn(PALETTE_ITEM_CLASS, matchContext ? "py-1" : undefined)}
                              onMouseDown={(event) => {
                                event.preventDefault();
                              }}
                              onClick={() => {
                                if (thread.host?.unavailable) return;
                                props.onOpenChange(false);
                                if (thread.host) props.onOpenThread(thread.id, thread.host);
                                else props.onOpenThread(thread.id);
                              }}
                            >
                              <span className="flex size-3.5 shrink-0 items-center justify-center">
                                {isGenericChatThreadTitle(thread.title) ? null : (
                                  <SharedProviderIcon
                                    provider={thread.provider}
                                    className={PALETTE_ICON_CLASS}
                                  />
                                )}
                              </span>
                              <div className="min-w-0 flex-1">
                                <div className="flex items-baseline gap-3">
                                  <div className={PALETTE_TEXT_CLASS}>
                                    <HighlightedText
                                      text={thread.title || "Untitled thread"}
                                      query={query}
                                    />
                                  </div>
                                  {/* Keep the idle row compact; metadata search context appears below. */}
                                  <span className={cn(PALETTE_META_CLASS, "flex min-w-0 gap-2")}>
                                    <span className="min-w-0 truncate">{thread.projectName}</span>
                                    {thread.host ? (
                                      <span className="min-w-0 truncate" title={thread.host.name}>
                                        <HighlightedText text={thread.host.name} query={query} />
                                        {thread.host.unavailable ? " · Unavailable" : null}
                                      </span>
                                    ) : null}
                                  </span>
                                </div>
                                {matchContext ? (
                                  <div className="flex items-start gap-3">
                                    <div className="min-w-0 flex-1 line-clamp-1 text-ui-meta leading-4 text-[var(--color-text-foreground-tertiary)]">
                                      <HighlightedText text={matchContext} query={query} />
                                    </div>
                                    {matchLabel ? (
                                      <span className="shrink-0 text-ui-meta leading-4 text-[var(--color-text-foreground-tertiary)]">
                                        {matchLabel}
                                      </span>
                                    ) : null}
                                  </div>
                                ) : null}
                              </div>
                            </CommandItem>
                          );
                        },
                      )}
                    </CommandGroup>
                  ) : null}

                  {quickActions.length > 0 ? (
                    <CommandGroup className={PALETTE_GROUP_CLASS}>
                      <CommandGroupLabel className={PALETTE_GROUP_LABEL_CLASS}>
                        <span>{query ? t("workspace:actions") : t("workspace:quickActions")}</span>
                      </CommandGroupLabel>
                      {quickActions.map(renderActionItem)}
                    </CommandGroup>
                  ) : null}

                  {settingsActions.length > 0 ? (
                    <CommandGroup className={PALETTE_GROUP_CLASS}>
                      <CommandGroupLabel className={PALETTE_GROUP_LABEL_CLASS}>
                        <span>{t("workspace:toast_settings")}</span>
                      </CommandGroupLabel>
                      {settingsActions.map(renderActionItem)}
                    </CommandGroup>
                  ) : null}

                  {matchedSettings.length > 0 ? (
                    <CommandGroup className={PALETTE_GROUP_CLASS}>
                      <CommandGroupLabel className={PALETTE_GROUP_LABEL_CLASS}>
                        <span>{t("workspace:toast_settings")}</span>
                      </CommandGroupLabel>
                      {matchedSettings.map((entry) =>
                        renderActionItem({
                          id: `setting:${entry.id}`,
                          label: settingsSearchEntryTitle(entry),
                          description: settingsSearchEntryDescription(entry),
                          metaLabel: settingsSectionLabel(entry.section),
                          icon: SettingsIcon,
                          run: () => {
                            const target = settingsSearchEntryTarget(entry);
                            props.onOpenSettings(entry.section, target ? { target } : undefined);
                          },
                        }),
                      )}
                    </CommandGroup>
                  ) : null}

                  {matchedProjects.length > 0 ? (
                    <CommandGroup className={PALETTE_GROUP_CLASS}>
                      <CommandGroupLabel className={PALETTE_GROUP_LABEL_CLASS}>
                        <span>{t("workspace:sections_projects")}</span>
                      </CommandGroupLabel>
                      {matchedProjects.map(({ id, project }) => (
                        <CommandItem
                          key={id}
                          value={id}
                          disabled={project.host?.unavailable}
                          className={PALETTE_ITEM_CLASS}
                          onMouseDown={(event) => {
                            event.preventDefault();
                          }}
                          onClick={() => {
                            if (project.host?.unavailable) return;
                            props.onOpenChange(false);
                            if (project.host) props.onOpenProject(project.id, project.host);
                            else props.onOpenProject(project.id);
                          }}
                        >
                          <span className="relative inline-flex size-3.5 shrink-0 items-center justify-center text-muted-foreground">
                            <ProjectSidebarIcon
                              cwd={project.cwd}
                              expanded
                              appearance={project.appearance}
                              glyphClassName="size-3.5"
                            />
                          </span>
                          <span className={PALETTE_TEXT_CLASS}>
                            {project.name || t("workspace:searchPalette_untitledProject")}
                          </span>
                          {/* Opening a project from here can switch Space, so the destination
                            is worth naming; the path is what identifies the project. */}
                          <span className={cn(PALETTE_META_CLASS, "flex min-w-0 gap-2")}>
                            {project.host ? (
                              <span className="min-w-0 truncate" title={project.host.name}>
                                <HighlightedText text={project.host.name} query={query} />
                                {project.host.unavailable ? " · Unavailable" : null}
                              </span>
                            ) : null}
                            <span className="min-w-0 truncate">
                              {project.spaceName
                                ? t("common:symbol9", {
                                    value0: project.spaceName,
                                    value1: project.cwd,
                                  })
                                : project.cwd}
                            </span>
                          </span>
                        </CommandItem>
                      ))}
                    </CommandGroup>
                  ) : null}

                  {showThemeSection ? (
                    <>
                      {themeCommandItems.length > 0 ? (
                        <CommandGroup className={PALETTE_GROUP_CLASS}>
                          <CommandGroupLabel className={PALETTE_GROUP_LABEL_CLASS}>
                            <span>{t("workspace:searchPalette_sectionConfigure")}</span>
                          </CommandGroupLabel>
                          {themeCommandItems.map((themeCommandItem) => {
                            const ThemeIcon = THEME_MODE_ICONS[themeCommandItem.mode];
                            return (
                              <CommandItem
                                key={themeCommandItem.id}
                                value={themeCommandItem.id}
                                className={PALETTE_ITEM_CLASS}
                                onMouseDown={(event) => {
                                  event.preventDefault();
                                }}
                                onClick={() => {
                                  if (themeCommandItem.isActive) return;
                                  props.onOpenChange(false);
                                  setTheme(themeCommandItem.mode);
                                }}
                              >
                                <ThemeIcon className={PALETTE_ICON_CLASS} />
                                <span className={PALETTE_TEXT_CLASS}>{themeCommandItem.label}</span>
                                <span
                                  className="flex size-3.5 shrink-0 items-center justify-center"
                                  aria-hidden={!themeCommandItem.isActive}
                                >
                                  {themeCommandItem.isActive ? (
                                    <CheckIcon className={PALETTE_ICON_CLASS} />
                                  ) : null}
                                </span>
                              </CommandItem>
                            );
                          })}
                        </CommandGroup>
                      ) : null}
                      {matchedCurrentThemes.length > 0 ? (
                        <CommandGroup className={PALETTE_GROUP_CLASS}>
                          <CommandGroupLabel className={PALETTE_GROUP_LABEL_CLASS}>
                            <span>
                              {resolvedTheme === "dark"
                                ? t("workspace:searchPalette_darkThemes")
                                : t("workspace:searchPalette_lightThemes")}
                            </span>
                          </CommandGroupLabel>
                          {matchedCurrentThemes.map((themeItem) => {
                            const seed =
                              themeItem.codeThemeId && themeItem.variant
                                ? getCodeThemeSeed(themeItem.codeThemeId, themeItem.variant)
                                : null;
                            return (
                              <CommandItem
                                key={themeItem.id}
                                value={themeItem.id}
                                className={PALETTE_ITEM_CLASS}
                                onMouseDown={(event) => {
                                  event.preventDefault();
                                }}
                                onClick={() => {
                                  if (!themeItem.codeThemeId || !themeItem.variant) return;
                                  props.onOpenChange(false);
                                  setCodeThemeId(themeItem.variant, themeItem.codeThemeId);
                                }}
                              >
                                {seed ? (
                                  <CodeThemeBadge
                                    accent={seed.accent}
                                    background={seed.surface}
                                    foreground={seed.ink}
                                  />
                                ) : null}
                                <span className={PALETTE_TEXT_CLASS}>{themeItem.label}</span>
                                <span className={PALETTE_META_CLASS}>
                                  {resolvedTheme === "dark"
                                    ? t("workspace:searchPalette_darkColorTheme")
                                    : t("workspace:searchPalette_lightColorTheme")}
                                </span>
                                <span
                                  className="flex size-3.5 shrink-0 items-center justify-center"
                                  aria-hidden={!themeItem.isActive}
                                >
                                  {themeItem.isActive ? (
                                    <CheckIcon className={PALETTE_ICON_CLASS} />
                                  ) : null}
                                </span>
                              </CommandItem>
                            );
                          })}
                        </CommandGroup>
                      ) : null}
                    </>
                  ) : null}
                </AutocompletePrimitive.List>
              </div>
              {/* Status copy and banners live outside the listbox: assistive
                  tech treats listbox children as options, so anything that is
                  not selectable goes in this polite live region instead. */}
              <CommandStatus className={cn("p-0", PALETTE_STATUS_ORDER_CLASS)}>
                {!hasSearchResults ? (
                  <div className={PALETTE_STATUS_CLASS}>{t("workspace:noResults")}</div>
                ) : null}
              </CommandStatus>
            </Command>
          </>
        )}
      </CommandDialogPopup>
    </CommandDialog>
  );
}
