import { readdirSync, readFileSync } from "node:fs";
import { join, relative } from "node:path";
import { describe, expect, it } from "vitest";

// Corner radii come from the radius scale in DESIGN.md (Shapes): Tailwind's rounded-sm..4xl,
// the named roles (--radius-input, --radius-menu, --radius-menu-item, --radius-card,
// --radius-dialog, --radius-cta) and calc() offsets of them for concentric insets.
// A hand-typed px or rem radius (`rounded-[14px]`) bypasses the scale. Legacy files below
// are ratcheted per file: counts may shrink and must be lowered here, never grow.
const ALLOWED_LEGACY_FIXED_RADII: Readonly<Record<string, number>> = {
  "components/AnnouncementSheet.tsx": 3,
  "components/AppIconTile.tsx": 3,
  "components/AppSnapWelcomeDialog.tsx": 3,
  "components/BrowserPanel.tsx": 2,
  "components/ConnectorIcon.tsx": 1,
  "components/DialogHeroBand.tsx": 1,
  "components/PluginLibrary.tsx": 4,
  "components/ProjectSidebarIcon.tsx": 1,
  "components/RecentViewSwitcher.tsx": 1,
  "components/SafariAccessOnboarding.tsx": 1,
  "components/Sidebar.tsx": 1,
  "components/SidebarSearchPalette.tsx": 1,
  "components/SiteFavicon.tsx": 1,
  "components/SpaceProjectPickerDialog.tsx": 1,
  "components/chat/ChatComposerFooter.tsx": 1,
  "components/chat/ComposerEffortBars.tsx": 1,
  "components/chat/ComposerExtrasPanel.tsx": 1,
  "components/chat/ComposerImageAttachmentChip.tsx": 2,
  "components/chat/ComposerVoiceRecorderBar.tsx": 2,
  "components/chat/DelegatedThreads.tsx": 1,
  "components/chat/MessagesTimeline.tsx": 1,
  "components/chat/ProposedPlanCard.tsx": 1,
  "components/chat/UserInputQuestionForm.tsx": 1,
  "components/chat/composerPickerStyles.ts": 2,
  "components/chat/environment/EnvironmentLocalServersSection.tsx": 1,
  "components/chat/environment/EnvironmentPullRequestSection.tsx": 2,
  "components/inbox/InboxView.tsx": 1,
  "components/settings/AppIconPicker.tsx": 1,
  "components/settings/ConnectionsAddDeviceDialog.tsx": 1,
  "components/settings/ConnectionsAddDeviceHero.tsx": 5,
  "components/settings/DevicePairing.tsx": 1,
  "components/settings/PairingQrCode.tsx": 1,
  "components/settings/ShortcutRecorderDialog.tsx": 1,
  "components/settings/ThemeModePicker.tsx": 2,
  "components/settings/UsageAnalyticsCharts.tsx": 1,
  "components/sidebarSearchPaletteStyles.ts": 1,
  "components/ui/checkbox.tsx": 2,
  "components/ui/keycap.tsx": 2,
  "featureTour/AppTour.tsx": 5,
  "lib/brandIcons.tsx": 1,
  "onboarding/stage/ProviderRing.tsx": 1,
  "onboarding/stage/stageTokens.ts": 1,
  "onboarding/steps/ImportStep.tsx": 2,
  "projectImport/ProjectImportHeroScene.tsx": 1,
};

const FIXED_RADIUS =
  /(?<![\w-])rounded(?:-(?:t|b|l|r|s|e|tl|tr|bl|br|ss|se|es|ee))?-\[\d*\.?\d+(?:px|rem)\]/g;

function sourceFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) return entry.name === "__screenshots__" ? [] : sourceFiles(path);
    if (!/\.tsx?$/.test(entry.name) || /\.(test|browser)\.tsx?$/.test(entry.name)) return [];
    return [path];
  });
}

describe("UI corner radii", () => {
  it("enforces a per-file ratchet for hand-typed radius values", () => {
    const srcDir = import.meta.dirname;
    const countsByFile = new Map<string, string[]>();
    for (const path of sourceFiles(srcDir)) {
      const code = readFileSync(path, "utf8")
        .split("\n")
        .filter((line) => !/^\s*(\/\/|\*|\/\*|\{\/\*)/.test(line))
        .join("\n");
      const matches = [...code.matchAll(FIXED_RADIUS)].map((match) => match[0]);
      if (matches.length > 0)
        countsByFile.set(relative(srcDir, path).replaceAll("\\", "/"), matches);
    }

    const errors: string[] = [];
    for (const [path, matches] of countsByFile) {
      const allowed = ALLOWED_LEGACY_FIXED_RADII[path] ?? 0;
      if (matches.length > allowed) {
        errors.push(
          `${path}: found ${matches.length} hand-typed radius value(s) (allowed ${allowed}): ${matches.join(", ")}`,
        );
      }
    }
    for (const [path, allowed] of Object.entries(ALLOWED_LEGACY_FIXED_RADII)) {
      const actual = countsByFile.get(path)?.length ?? 0;
      if (actual < allowed) {
        errors.push(
          `${path}: decreased from ${allowed} to ${actual}; lower ALLOWED_LEGACY_FIXED_RADII in src/uiRadius.test.ts`,
        );
      }
    }

    expect(
      errors,
      `Use the radius scale from DESIGN.md (rounded-md, rounded-lg, rounded-[var(--radius-card)] ...):\n${errors.join("\n")}`,
    ).toEqual([]);
  });
});
