import { readdirSync, readFileSync } from "node:fs";
import { join, relative } from "node:path";
import { describe, expect, it } from "vitest";
import { buildThemeCssVariables, DEFAULT_THEME_STATE, resolveThemePack } from "./theme/theme.logic";

// The Token-Not-Hex Rule (DESIGN.md): components read colour roles (`bg-card`,
// `text-muted-foreground`, `--status-*`), never a hex or rgb() value, so a theme change lands
// once in `theme/` and reaches every element. `theme/` holds the token values and is not
// scanned. The files below already carry colour values: brand and file-type marks, canvas and
// image defaults, terminal and editor palettes, chart series, the signed-out pages, and some
// chrome (BrowserPanel) that should move to roles. Counts may shrink and must then be lowered
// here, never grow. Raising one needs a colour the theme must not change (a brand mark, a
// user-picked colour); UI chrome never qualifies.
const ALLOWED_LEGACY_COLOUR_VALUES: Readonly<Record<string, number>> = {
  "authSignedOut.ts": 9,
  "components/AppIconTile.tsx": 4,
  "components/BrowserPanel.logic.ts": 16,
  "components/BrowserPanel.tsx": 11,
  "components/canvas/editor/canvasCommands.ts": 1,
  "components/canvas/editor/canvasEditorTestHarness.tsx": 1,
  "components/canvas/editor/useCanvasGestures.ts": 3,
  "components/canvas/inspector/ColorField.tsx": 2,
  "components/canvas/inspector/ColorPicker.tsx": 4,
  "components/canvas/inspector/EffectSections.tsx": 1,
  "components/canvas/inspector/FillSection.tsx": 3,
  "components/canvas/inspector/inspectorValues.ts": 3,
  "components/canvas/inspector/PageSection.tsx": 2,
  "components/canvas/inspector/StyleSections.tsx": 2,
  "components/canvas/inspector/TextSection.tsx": 1,
  "components/canvas/inspector/useInspectorModel.ts": 1,
  "components/chat/composerOverlay.ts": 1,
  "components/chat/environment/subagentRosterFixtures.ts": 1,
  "components/chat/FileEntryIcon.tsx": 29,
  "components/codeEditor/editorRuntime.ts": 23,
  "components/composerInlineChip.ts": 12,
  "components/DesktopWindowControls.tsx": 2,
  "components/device/DeviceFrame.tsx": 13,
  "components/Icons.tsx": 16,
  "components/kanban/KanbanStatusIcon.tsx": 2,
  "components/providerIconGlyphs.tsx": 17,
  "components/SafariAccessOnboarding.tsx": 1,
  "components/settings/PairingQrCode.tsx": 1,
  "components/settings/usageAnalytics.logic.ts": 10,
  "components/terminal/terminalRuntimeAppearance.ts": 50,
  "components/TerminalSearch.tsx": 6,
  "components/ThemePackEditor.tsx": 6,
  "featureTour/AppTour.tsx": 1,
  "lib/brandIcons.tsx": 29,
  "lib/canvasExport.ts": 6,
  "lib/composerImagePreparation.ts": 1,
  "lib/composerImagePreparation.worker.ts": 1,
  "lib/designCanvas.ts": 4,
  "lib/nativeMenuIcons.ts": 1,
  "lib/providerInstancePresentation.ts": 6,
  "lib/subagentPresentation.ts": 8,
  "pairingBootstrap.ts": 8,
};

const COLOUR_VALUE =
  /(?<![\w&/-])#(?:[0-9a-fA-F]{8}|[0-9a-fA-F]{6}|[0-9a-fA-F]{3,4})(?![\w-])|\b(?:rgba?|hsla?|oklch|oklab)\(\s*[\d.]/g;

function sourceFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) {
      return entry.name === "__screenshots__" || entry.name === "theme" ? [] : sourceFiles(path);
    }
    if (!/\.tsx?$/.test(entry.name) || /\.(test|browser)\.tsx?$/.test(entry.name)) return [];
    return [path];
  });
}

describe("UI colours", () => {
  it("enforces a per-file ratchet for colour values outside theme/", () => {
    const srcDir = import.meta.dirname;
    const valuesByFile = new Map<string, string[]>();
    for (const path of sourceFiles(srcDir)) {
      const code = readFileSync(path, "utf8")
        .split("\n")
        .filter((line) => !/^\s*(\/\/|\*|\/\*|\{\/\*)/.test(line))
        .join("\n");
      const matches = [...code.matchAll(COLOUR_VALUE)].map((match) => match[0]);
      if (matches.length > 0)
        valuesByFile.set(relative(srcDir, path).replaceAll("\\", "/"), matches);
    }

    const errors: string[] = [];
    for (const [path, matches] of valuesByFile) {
      const allowed = ALLOWED_LEGACY_COLOUR_VALUES[path] ?? 0;
      if (matches.length > allowed) {
        errors.push(
          `${path}: found ${matches.length} colour value(s) (allowed ${allowed}): ${matches.join(", ")}`,
        );
      }
    }
    for (const [path, allowed] of Object.entries(ALLOWED_LEGACY_COLOUR_VALUES)) {
      const actual = valuesByFile.get(path)?.length ?? 0;
      if (actual < allowed) {
        errors.push(
          `${path}: decreased from ${allowed} to ${actual}; lower ALLOWED_LEGACY_COLOUR_VALUES in src/uiColor.test.ts`,
        );
      }
    }

    expect(
      errors,
      `Read a colour role (bg-card, text-muted-foreground, --status-*) or add a token in theme/ (DESIGN.md, Token-Not-Hex Rule):\n${errors.join("\n")}`,
    ).toEqual([]);
  });
});

// DESIGN.md quotes the SpaceVibe preset values; the theme code is the source. A value changed
// in one place and not the other fails here.
describe("DESIGN.md colour values", () => {
  const design = readFileSync(join(import.meta.dirname, "../../../DESIGN.md"), "utf8");
  const tokens = (variant: "dark" | "light") =>
    buildThemeCssVariables(resolveThemePack(DEFAULT_THEME_STATE, variant), variant).variables;
  const frontmatter = (key: string) =>
    design.match(new RegExp(`^  ${key}: "(#[0-9a-f]{6})"$`, "m"))?.[1];
  const roleRow = (label: string) => {
    const line = design.split("\n").find((row) => row.startsWith(`| ${label}`));
    return line?.split("|")[2]?.match(/#[0-9a-f]{6}/)?.[0];
  };

  it("matches the front-matter palette", () => {
    const dark = tokens("dark");
    const light = tokens("light");
    expect({
      "spacevibe-pink": frontmatter("spacevibe-pink"),
      "spacevibe-pink-deep": frontmatter("spacevibe-pink-deep"),
      "canvas-dark": frontmatter("canvas-dark"),
      "panel-dark": frontmatter("panel-dark"),
      "control-dark": frontmatter("control-dark"),
      "ink-dark": frontmatter("ink-dark"),
      "canvas-light": frontmatter("canvas-light"),
      "surface-light": frontmatter("surface-light"),
      "control-light": frontmatter("control-light"),
      "ink-light": frontmatter("ink-light"),
    }).toEqual({
      "spacevibe-pink": dark["--primary"],
      "spacevibe-pink-deep": light["--primary"],
      "canvas-dark": dark["--background"],
      "panel-dark": dark["--card"],
      "control-dark": dark["--input"],
      "ink-dark": dark["--foreground"],
      "canvas-light": light["--background"],
      "surface-light": light["--card"],
      "control-light": light["--input"],
      "ink-light": light["--foreground"],
    });
  });

  it("matches the dark Workspace roles table", () => {
    const dark = tokens("dark");
    expect({
      rowHover: roleRow("Row hover (`--row-hover`)"),
      openItem: roleRow("Open item (`--open-item`)"),
      ring: roleRow("Ring (`--border`)"),
      mutedText: roleRow("Muted text (`muted-foreground`)"),
      terminal: roleRow("Terminal (`--terminal-surface`)"),
    }).toEqual({
      rowHover: dark["--row-hover"],
      openItem: dark["--open-item"],
      ring: dark["--border"],
      mutedText: dark["--muted-foreground"],
      terminal: dark["--terminal-surface"],
    });
  });
});
