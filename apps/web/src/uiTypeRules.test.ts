import { readdirSync, readFileSync } from "node:fs";
import { join, relative } from "node:path";
import { describe, expect, it } from "vitest";

// Type and focus rules from DESIGN.md (Typography: weight and letter-spacing; Buttons: focus).
// Legacy files are ratcheted per file: counts may shrink and must be lowered here, never grow.

// Two weights only: 400 for text, 500 for buttons, titles and emphasis. 600 and up are retired.
const ALLOWED_LEGACY_HEAVY_WEIGHTS: Readonly<Record<string, number>> = {
  "components/BrowserPanel.tsx": 3,
  "components/CreateGitHubProjectFields.tsx": 1,
  "components/DesktopUpdateRailButton.tsx": 1,
  "components/LocalServerIdentity.tsx": 1,
  "components/OneTimeCoachmark.tsx": 1,
  "components/PluginLibrary.tsx": 4,
  "components/ShortcutsDialog.tsx": 1,
  "components/Sidebar.tsx": 1,
  "components/SidebarChildThreadsChip.tsx": 1,
  "components/SidebarThreadRowContent.tsx": 1,
  "components/TerminalSearch.tsx": 1,
  "components/ThemePackEditor.tsx": 1,
  "components/canvas/CanvasFrameStrip.tsx": 4,
  "components/canvas/CanvasTurnCard.tsx": 1,
  "components/canvas/editor/CommentPin.tsx": 1,
  "components/canvas/inspector/EffectSections.tsx": 1,
  "components/canvas/inspector/FillSection.tsx": 1,
  "components/canvas/inspector/TextSection.tsx": 1,
  "components/chat/BrowserAnnotationChip.tsx": 2,
  "components/chat/ChatEmptyStateHero.tsx": 1,
  "components/chat/ComposerAutomationSetupBanner.tsx": 1,
  "components/chat/ComposerLocalDirectoryMenu.tsx": 1,
  "components/chat/FileLineCommentBox.tsx": 1,
  "components/chat/GitPanel.tsx": 1,
  "components/chat/InlineVisualBlocks.tsx": 1,
  "components/chat/InlineVisualCalculator.tsx": 1,
  "components/device/DeviceScreenStates.tsx": 1,
  "components/kanban/KanbanOverview.tsx": 1,
  "components/pullRequest/GitHubItemHeader.tsx": 1,
  "components/pullRequest/PullRequestCommentCard.tsx": 1,
  "components/pullRequest/PullRequestSummaryTab.tsx": 1,
  "components/settings/ConnectionsAddDeviceDialog.tsx": 1,
  "components/settings/ConnectionsAddDeviceHero.tsx": 3,
  "components/settings/McpConnectorCard.tsx": 1,
  "components/settings/ProviderUsageSettingsPanel.tsx": 1,
  "components/settings/UsageAnalyticsPanel.tsx": 3,
  "components/settings/accounts/ProviderSignInDialog.tsx": 1,
  "components/tasks/TaskTextFields.tsx": 1,
  "components/tasks/TasksView.tsx": 1,
  "components/ui/alert-dialog.tsx": 1,
  "components/ui/dialog.tsx": 1,
  "components/ui/empty.tsx": 1,
  "components/ui/popover.tsx": 1,
  "components/ui/sheet.tsx": 1,
  "confirmDialogFallback.ts": 1,
  "featureTour/AppTour.tsx": 1,
  "routes/__root.tsx": 4,
};

// Letter-spacing stays at the font default; `tracking-tight` is for large headings only, and a
// line set in `font-mono` (pairing codes, keycaps) may space its characters out.
const ALLOWED_LEGACY_TRACKING: Readonly<Record<string, number>> = {
  "components/AnnouncementSheet.tsx": 1,
  "components/ChatView.tsx": 1,
  "components/SidebarSearchPalette.tsx": 1,
  "components/chat/ComposerVoiceRecorderBar.tsx": 1,
  "components/chat/DockPaneHeader.tsx": 1,
  "components/chat/MessagesTimeline.tsx": 1,
  "components/settings/accounts/ProviderSignInDialog.tsx": 1,
  "components/ui/command.tsx": 1,
  "components/ui/menu.tsx": 1,
  "featureTour/AppTour.tsx": 1,
  "projectImport/ProjectImportPanel.tsx": 1,
  "projectImport/ProjectImportSourcesRail.tsx": 1,
};

const HEAVY_WEIGHT = /(?<![\w-])font-(?:semibold|bold|extrabold|black)(?![\w-])/g;
const OFF_SCALE_TRACKING =
  /(?<![\w-])tracking-(?:tighter|wide|wider|widest|\[[^\]\s]+\])(?![\w-])/g;
// A ring or outline on plain `:focus` flashes on every mouse click; controls use `focus-visible:`.
const MOUSE_FOCUS_RING = /(?<![\w-])focus:(?:ring(?!-0\b)|outline-(?!none\b))[\w[\]().:/%-]*/g;
// Icons come through `~/lib/icons` so the app draws from one registry.
const RAW_ICON_IMPORT =
  /from\s+["\x27](?:@tabler\/icons-react|react-icons(?:\/[\w-]+)?|lucide-react|@hugeicons\/[\w-]+)["\x27]/g;
const ICON_REGISTRY_FILES = new Set([
  "components/Icons.tsx",
  "lib/brandIcons.tsx",
  "lib/hugeicons.tsx",
  "lib/icons.tsx",
]);
const ALLOWED_LEGACY_RAW_ICON_IMPORTS: Readonly<Record<string, number>> = {
  "components/AppNavigationButtons.tsx": 1,
  "components/BranchToolbar.tsx": 1,
  "components/DiffPanelToolbar.tsx": 1,
  "components/SidebarSearchPalette.tsx": 1,
  "components/ThreadArchiveActionButton.tsx": 1,
  "components/chat/ActiveTaskListCard.tsx": 1,
  "components/chat/ChatComposerFooter.tsx": 1,
  "components/chat/ComposerActiveTaskListCard.tsx": 1,
  "projectImport/ImportChatPanel.tsx": 1,
};

// New icons come from Lucide (`lucide-react`). The other sets in the registry are legacy: each
// count may only go down, as icons move to Lucide.
const ALLOWED_LEGACY_REGISTRY_ICONS: Readonly<Record<string, number>> = {
  "./hugeicons": 144,
  "@tabler/icons-react": 59,
  centralIconWrapper: 72,
  "react-icons": 5,
};
// Central icons drawn outside the registry, by name.
const CENTRAL_ICON_USE = /<CentralIcon\b|createCentralIcon(?:Element|Component)\(/g;
const CENTRAL_ICON_HOME_FILES = new Set(["lib/central-icons.tsx", "lib/icons.tsx"]);
const ALLOWED_LEGACY_CENTRAL_USES: Readonly<Record<string, number>> = {
  "components/AppRail.tsx": 2,
  "components/BranchToolbar.tsx": 5,
  "components/BrowserPanel.tsx": 1,
  "components/BrowserVault.tsx": 5,
  "components/ChatMarkdown.tsx": 1,
  "components/CreateProjectDialog.tsx": 1,
  "components/ProjectAppearancePicker.tsx": 1,
  "components/ProjectSidebarIcon.tsx": 1,
  "components/ProviderIcon.tsx": 1,
  "components/RailAutomationsPanel.tsx": 2,
  "components/SettingsSidebarNav.tsx": 2,
  "components/Sidebar.tsx": 4,
  "components/SpaceIcon.tsx": 1,
  "components/automation/automationInlineFields.tsx": 1,
  "components/chat/ComposerEnvironmentPicker.tsx": 3,
  "components/chat/FileEntryIcon.tsx": 1,
  "components/chat/InlineSkillChip.tsx": 1,
  "components/chat/MentionChipIcon.tsx": 3,
  "components/chat/chatHeaderControls.tsx": 2,
  "components/chat/group/GroupSettingsDialog.tsx": 3,
  "components/composer-nodes/index.tsx": 2,
  "components/hosts/WorkspaceProjects.tsx": 1,
  "components/kanban/KanbanTaskExtrasMenu.tsx": 1,
  "components/pullRequest/GitHubItemFloatingComposer.tsx": 1,
  "components/pullRequest/GitHubItemInfo.tsx": 1,
  "components/pullRequest/PullRequestCheckStatusIcon.tsx": 2,
  "components/settings/DesktopSettingsPanels.tsx": 1,
  "components/settings/KeyboardShortcutsSettingsPanel.tsx": 1,
  "components/settings/ShortcutRecorderDialog.tsx": 1,
  "components/settings/providers/ProviderAgentRow.tsx": 1,
  "contextMenuFallback.ts": 2,
  "routes/-automations.list.tsx": 1,
  "routes/-automations.shared.tsx": 8,
  "routes/_chat.automations.$automationId.tsx": 7,
  "routes/_chat.automations.index.tsx": 1,
};

function sourceFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) return entry.name === "__screenshots__" ? [] : sourceFiles(path);
    if (!/\.tsx?$/.test(entry.name) || /\.(test|browser)\.tsx?$/.test(entry.name)) return [];
    return [path];
  });
}

const srcDir = import.meta.dirname;
const files = sourceFiles(srcDir).map((path) => ({
  path: relative(srcDir, path).replaceAll("\\", "/"),
  lines: readFileSync(path, "utf8")
    .split("\n")
    .filter((line) => !/^\s*(\/\/|\*|\/\*|\{\/\*)/.test(line)),
}));

function matchesByFile(pattern: RegExp, skipLine?: (line: string) => boolean) {
  const result = new Map<string, string[]>();
  for (const { path, lines } of files) {
    const matches = lines
      .filter((line) => !skipLine?.(line))
      .flatMap((line) => [...line.matchAll(pattern)].map((match) => match[0]));
    if (matches.length > 0) result.set(path, matches);
  }
  return result;
}

function ratchetErrors(
  found: Map<string, string[]>,
  allowed: Readonly<Record<string, number>>,
  tableName: string,
): string[] {
  const errors: string[] = [];
  for (const [path, matches] of found) {
    const limit = allowed[path] ?? 0;
    if (matches.length > limit) {
      errors.push(`${path}: found ${matches.length} (allowed ${limit}): ${matches.join(", ")}`);
    }
  }
  for (const [path, limit] of Object.entries(allowed)) {
    const actual = found.get(path)?.length ?? 0;
    if (actual < limit) {
      errors.push(
        `${path}: decreased from ${limit} to ${actual}; lower ${tableName} in src/uiTypeRules.test.ts`,
      );
    }
  }
  return errors;
}

describe("UI type rules", () => {
  it("keeps font weights at 400 and 500", () => {
    const errors = ratchetErrors(
      matchesByFile(HEAVY_WEIGHT),
      ALLOWED_LEGACY_HEAVY_WEIGHTS,
      "ALLOWED_LEGACY_HEAVY_WEIGHTS",
    );
    expect(
      errors,
      `Use font-normal or font-medium (DESIGN.md, Typography):\n${errors.join("\n")}`,
    ).toEqual([]);
  });

  it("keeps letter-spacing at the font default", () => {
    const errors = ratchetErrors(
      matchesByFile(OFF_SCALE_TRACKING, (line) => /(?<![\w-])font-mono(?![\w-])/.test(line)),
      ALLOWED_LEGACY_TRACKING,
      "ALLOWED_LEGACY_TRACKING",
    );
    expect(
      errors,
      `Drop the tracking class or use tracking-tight on a large heading (DESIGN.md, Typography):\n${errors.join("\n")}`,
    ).toEqual([]);
  });

  it("never draws a focus ring on mouse focus", () => {
    const found = [...matchesByFile(MOUSE_FOCUS_RING)].map(
      ([path, m]) => `${path}: ${m.join(", ")}`,
    );
    expect(found, "Use focus-visible: for rings and outlines (DESIGN.md, Buttons)").toEqual([]);
  });

  it("imports icon libraries only inside the icon registry", () => {
    const found = new Map(
      [...matchesByFile(RAW_ICON_IMPORT)].filter(([path]) => !ICON_REGISTRY_FILES.has(path)),
    );
    const errors = ratchetErrors(
      found,
      ALLOWED_LEGACY_RAW_ICON_IMPORTS,
      "ALLOWED_LEGACY_RAW_ICON_IMPORTS",
    );
    expect(
      errors,
      `Import icons from ~/lib/icons (DESIGN.md, Icons):\n${errors.join("\n")}`,
    ).toEqual([]);
  });

  it("adds new registry icons from Lucide only", () => {
    const registry = readFileSync(join(srcDir, "lib/icons.tsx"), "utf8")
      .replace(/\/\*[\s\S]*?\*\//g, "")
      .replace(/\/\/.*$/gm, "");
    const found = new Map<string, string[]>();
    const add = (source: string, names: string[]) =>
      found.set(source, [...(found.get(source) ?? []), ...names]);
    for (const match of registry.matchAll(
      /(?:import|export)\s*\{([^}]*)\}\s*from\s*"(@tabler\/icons-react|\.\/hugeicons|react-icons\/[\w-]+)"/g,
    )) {
      const names = match[1]!
        .split(",")
        .map((name) => name.trim())
        .filter((name) => name && !name.startsWith("type "));
      add(match[2]!.startsWith("react-icons") ? "react-icons" : match[2]!, names);
    }
    add(
      "centralIconWrapper",
      [...registry.matchAll(/centralIconWrapper\("([^"]+)"/g)].map((m) => m[1]!),
    );
    const errors = ratchetErrors(
      found,
      ALLOWED_LEGACY_REGISTRY_ICONS,
      "ALLOWED_LEGACY_REGISTRY_ICONS",
    );
    expect(
      errors,
      `Add new icons to lib/icons.tsx from lucide-react (DESIGN.md, Icons):\n${errors.join("\n")}`,
    ).toEqual([]);
  });

  it("draws Central icons by name only where it already did", () => {
    const found = new Map(
      [...matchesByFile(CENTRAL_ICON_USE)].filter(([path]) => !CENTRAL_ICON_HOME_FILES.has(path)),
    );
    const errors = ratchetErrors(found, ALLOWED_LEGACY_CENTRAL_USES, "ALLOWED_LEGACY_CENTRAL_USES");
    expect(
      errors,
      `Use a Lucide icon from ~/lib/icons (DESIGN.md, Icons):\n${errors.join("\n")}`,
    ).toEqual([]);
  });
});
