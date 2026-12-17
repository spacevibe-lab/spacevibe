// FILE: theme.logic.test.ts
// Purpose: Locks down Codex-style theme parsing, normalization, and CSS token derivation.
// Layer: Web appearance domain tests
// Exports: Vitest coverage for theme.logic.

import { describe, expect, it } from "vitest";
import {
  DEFAULT_THEME_STATE,
  buildResolvedThemeTokens,
  buildThemeCssVariables,
  canParseThemeShareString,
  createThemeShareString,
  getCodeThemeSeed,
  normalizeThemeState,
  parseStoredThemeState,
  parseThemeShareString,
  parseThemeShareStringForVariant,
  resolveThemePack,
  resolveProfileThemeAccent,
  updateChromeTheme,
  resetThemeVariant,
  setThemeCodeThemeId,
  setWindowTranslucency,
  updateThemePackFromShareString,
} from "./theme.logic";

const PROVIDED_THEME_STRING =
  'codex-theme-v1:{"codeThemeId":"linear","theme":{"accent":"#606acc","contrast":30,"fonts":{"code":"\\"Jetbrains Mono\\"","ui":"Inter"},"ink":"#e3e4e6","opaqueWindows":true,"semanticColors":{"diffAdded":"#69c967","diffRemoved":"#ff7e78","skill":"#c2a1ff"},"surface":"#0f0f11"},"variant":"dark"}';

describe("parseStoredThemeState", () => {
  it.each([null, undefined, ""])("uses SpaceVibe for an absent stored theme (%j)", (raw) => {
    const state = parseStoredThemeState(raw);
    expect(state.codeThemeIds).toEqual({ dark: "spacevibe", light: "spacevibe" });
    expect(state.chromeThemes.dark.accent).toBe("#e34998");
    expect(state.chromeThemes.light.accent).toBe("#c42878");
    expect(state.mode).toBe("system");
  });

  it.each(["dark", "light", "system"] as const)(
    "preserves Codex for a legacy mode-only value (%s)",
    (mode) => {
      for (const raw of [mode, JSON.stringify({ mode })]) {
        const state = parseStoredThemeState(raw);
        expect(state.mode).toBe(mode);
        expect(state.codeThemeIds).toEqual({ dark: "codex", light: "codex" });
        expect(state.chromeThemes.dark.accent).toBe("#0169cc");
        expect(state.chromeThemes.light.accent).toBe("#0169cc");
      }
    },
  );

  it.each(["codex", "linear", "spacevibe"])(
    "preserves saved %s colors and preferences without reapplying the preset",
    (codeThemeId) => {
      const saved = {
        ...DEFAULT_THEME_STATE,
        mode: "dark",
        codeThemeIds: { dark: codeThemeId, light: "codex" },
        chromeThemes: {
          dark: {
            ...getCodeThemeSeed(codeThemeId, "dark"),
            accent: "#6073cc",
            contrast: 22,
            fonts: { code: "Menlo", ui: "Inter" },
            opaqueWindows: true,
          },
          light: getCodeThemeSeed("codex", "light"),
        },
        systemUiFont: false,
        translucency: {
          dark: { opacity: 72, blur: null, sidebarOnly: true },
          light: { opacity: 38, blur: 64, sidebarOnly: false },
        },
      };
      expect(parseStoredThemeState(JSON.stringify(saved))).toEqual(saved);
    },
  );

  it("resets only the selected variant to SpaceVibe when explicitly requested", () => {
    const saved = parseStoredThemeState("dark");
    const reset = resetThemeVariant(saved, "dark");
    expect(reset.codeThemeIds).toEqual({ dark: "spacevibe", light: "codex" });
    expect(reset.chromeThemes.dark.accent).toBe("#e34998");
    expect(reset.chromeThemes.light).toEqual(saved.chromeThemes.light);
    expect(reset.mode).toBe("dark");
  });

  it("normalizes partial stored packs against the per-variant defaults", () => {
    expect(
      normalizeThemeState({
        mode: "light",
        codeThemeIds: {
          dark: "linear",
        },
        chromeThemes: {
          dark: {
            accent: "#606acc",
          },
        },
      }),
    ).toMatchObject({
      chromeThemes: {
        dark: {
          accent: "#606acc",
          contrast: 0,
        },
        light: getCodeThemeSeed("codex", "light"),
      },
      codeThemeIds: {
        dark: "linear",
        light: "codex",
      },
      mode: "light",
    });
  });

  it("migrates the legacy packs shape into split codeThemeId and chromeTheme stores", () => {
    const migrated = normalizeThemeState({
      mode: "dark",
      packs: {
        dark: {
          codeThemeId: "linear",
          theme: {
            accent: "#606acc",
          },
        },
      },
    });

    expect(migrated.mode).toBe("dark");
    expect(migrated.codeThemeIds.dark).toBe("linear");
    expect(migrated.chromeThemes.dark.accent).toBe("#606acc");
  });

  it("preserves a custom UI font when migrating a stored state without the system-font flag", () => {
    const migrated = normalizeThemeState({
      chromeThemes: {
        dark: {
          fonts: { ui: "Inter" },
        },
      },
    });

    expect(migrated.systemUiFont).toBe(false);
    expect(migrated.chromeThemes.dark.fonts.ui).toBe("Inter");
  });

  it("uses the system UI font for older states that did not store a custom font", () => {
    expect(normalizeThemeState({ mode: "dark" }).systemUiFont).toBe(true);
  });

  it("keeps an explicit system-font preference even when the theme stores a UI font", () => {
    expect(
      normalizeThemeState({
        chromeThemes: {
          dark: {
            fonts: { ui: "Inter" },
          },
        },
        systemUiFont: true,
      }).systemUiFont,
    ).toBe(true);
  });
});

describe("theme share strings", () => {
  it("round-trips a normalized pack through the share-string format", () => {
    const shareString = createThemeShareString(
      "dark",
      resolveThemePack(DEFAULT_THEME_STATE, "dark"),
    );

    expect(parseThemeShareString(shareString)).toEqual({
      codeThemeId: "spacevibe",
      theme: resolveThemePack(DEFAULT_THEME_STATE, "dark").theme,
      variant: "dark",
    });
  });

  it("parses the provided dark Linear theme and preserves its normalized values", () => {
    expect(parseThemeShareString(PROVIDED_THEME_STRING)).toEqual({
      codeThemeId: "linear",
      theme: {
        accent: "#606acc",
        contrast: 30,
        fonts: {
          code: '"Jetbrains Mono"',
          ui: "Inter",
        },
        ink: "#e3e4e6",
        opaqueWindows: true,
        semanticColors: {
          diffAdded: "#69c967",
          diffRemoved: "#ff7e78",
          skill: "#c2a1ff",
        },
        surface: "#0f0f11",
      },
      variant: "dark",
    });
  });

  it("rejects a share string whose variant does not match the target editor variant", () => {
    expect(() => parseThemeShareStringForVariant(PROVIDED_THEME_STRING, "light")).toThrow(
      /variant mismatch/i,
    );
  });

  it("rejects malformed percent-encoding with the designed parse error", () => {
    expect(() => parseThemeShareString("codex-theme-v1:%zz")).toThrow(
      /does not contain valid JSON/i,
    );
    expect(canParseThemeShareString("codex-theme-v1:%zz")).toBe(false);
  });

  it("parses a percent-encoded payload", () => {
    const encoded = `codex-theme-v1:${encodeURIComponent(
      PROVIDED_THEME_STRING.slice("codex-theme-v1:".length),
    )}`;
    expect(parseThemeShareString(encoded)).toEqual(parseThemeShareString(PROVIDED_THEME_STRING));
  });

  it("rejects non-JSON and schema-invalid payloads with designed errors", () => {
    expect(() => parseThemeShareString("codex-theme-v1:notjson")).toThrow(
      /does not contain valid JSON/i,
    );
    expect(() => parseThemeShareString("codex-theme-v1:{}")).toThrow(/codeThemeId/i);
  });

  it("updates only the matching variant pack when importing", () => {
    const nextState = updateThemePackFromShareString(
      DEFAULT_THEME_STATE,
      PROVIDED_THEME_STRING,
      "dark",
    );

    expect(nextState.codeThemeIds.dark).toBe("linear");
    expect(nextState.chromeThemes.light).toEqual(DEFAULT_THEME_STATE.chromeThemes.light);
  });
});

describe("code theme seeds", () => {
  it("merges the selected theme seed into the current pack instead of hard-resetting", () => {
    const nextState = setThemeCodeThemeId(
      {
        ...DEFAULT_THEME_STATE,
        chromeThemes: {
          ...DEFAULT_THEME_STATE.chromeThemes,
          dark: {
            ...DEFAULT_THEME_STATE.chromeThemes.dark,
            fonts: {
              code: '"JetBrains Mono"',
              ui: "Old UI",
            },
            accent: "#ff00aa",
            contrast: 12,
            opaqueWindows: false,
          },
        },
      },
      "dark",
      "linear",
    );

    expect(resolveThemePack(nextState, "dark")).toEqual({
      codeThemeId: "linear",
      theme: {
        accent: "#606acc",
        contrast: 12,
        fonts: {
          code: '"JetBrains Mono"',
          ui: "Inter",
        },
        ink: "#e3e4e6",
        opaqueWindows: true,
        semanticColors: {
          diffAdded: "#69c967",
          diffRemoved: "#ff7e78",
          skill: "#c2a1ff",
        },
        surface: "#0f0f11",
      },
    });
  });

  it("preserves current optional values when the new seed does not define them", () => {
    const nextState = setThemeCodeThemeId(
      {
        ...DEFAULT_THEME_STATE,
        // Start from a preset that does not own its window material, so the user's
        // opaqueWindows choice is theirs to keep.
        codeThemeIds: { ...DEFAULT_THEME_STATE.codeThemeIds, dark: "codex" },
        chromeThemes: {
          ...DEFAULT_THEME_STATE.chromeThemes,
          dark: {
            ...DEFAULT_THEME_STATE.chromeThemes.dark,
            fonts: {
              code: '"JetBrains Mono"',
              ui: "Current UI",
            },
            contrast: 22,
            opaqueWindows: true,
          },
        },
      },
      "dark",
      "lobster",
    );

    expect(resolveThemePack(nextState, "dark")).toEqual({
      codeThemeId: "lobster",
      theme: {
        ...DEFAULT_THEME_STATE.chromeThemes.dark,
        accent: getCodeThemeSeed("lobster", "dark").accent,
        contrast: 22,
        fonts: {
          code: '"JetBrains Mono"',
          ui: "Satoshi",
        },
        ink: getCodeThemeSeed("lobster", "dark").ink,
        opaqueWindows: true,
        semanticColors: getCodeThemeSeed("lobster", "dark").semanticColors,
        surface: getCodeThemeSeed("lobster", "dark").surface,
      },
    });
  });

  it("applies explicit contrast overrides when a seed defines them", () => {
    const nextState = setThemeCodeThemeId(
      {
        ...DEFAULT_THEME_STATE,
        chromeThemes: {
          ...DEFAULT_THEME_STATE.chromeThemes,
          dark: {
            ...DEFAULT_THEME_STATE.chromeThemes.dark,
            contrast: 12,
          },
        },
      },
      "dark",
      "vercel",
    );

    expect(resolveThemePack(nextState, "dark")).toEqual({
      codeThemeId: "vercel",
      theme: getCodeThemeSeed("vercel", "dark"),
    });
  });
});

describe("buildThemeCssVariables", () => {
  it.each([{ windowTranslucency: "native" as const }])(
    "projects distinct Vercel and Codex light colors on %j",
    (platform) => {
      const state = setThemeCodeThemeId(DEFAULT_THEME_STATE, "light", "vercel");
      const vercel = buildThemeCssVariables(resolveThemePack(state, "light"), "light", platform);
      const codex = buildThemeCssVariables(
        { codeThemeId: "codex", theme: getCodeThemeSeed("codex", "light") },
        "light",
        platform,
      );
      expect(vercel.variables["--codex-base-accent"]).toBe("#006aff");
      expect(codex.variables["--codex-base-accent"]).toBe("#0169cc");
      expect(vercel.variables["--color-text-foreground"]).toBe("#171717");
      expect(codex.variables["--color-text-foreground"]).toBe("#0d0d0d");
      // These two presets intentionally share a white surface in light mode.
      expect(vercel.variables["--codex-base-surface"]).toBe(
        codex.variables["--codex-base-surface"],
      );
      // Editing a slot must not change the user's system-mode or other-slot choices.
      expect(state.mode).toBe("system");
      expect(state.chromeThemes.dark).toEqual(DEFAULT_THEME_STATE.chromeThemes.dark);
    },
  );

  it("uses the light-theme foreground color for the primary button background", () => {
    const tokens = buildResolvedThemeTokens(
      {
        codeThemeId: "codex",
        theme: DEFAULT_THEME_STATE.chromeThemes.light,
      },
      "light",
    );

    expect(tokens.derived.buttonPrimaryBackground).toBe(DEFAULT_THEME_STATE.chromeThemes.light.ink);
    expect(tokens.derived.textButtonPrimary).toBe(DEFAULT_THEME_STATE.chromeThemes.light.surface);
    expect(tokens.derived.textButtonPrimary).not.toBe(tokens.derived.buttonPrimaryBackground);
  });

  it("shares the user message bubble background with the chat code-block surface", () => {
    const pack = {
      codeThemeId: "custom-light",
      theme: {
        ...DEFAULT_THEME_STATE.chromeThemes.light,
        ink: "#2d2d2b",
        surface: "#f8f8f6",
      },
    };
    const tokens = buildResolvedThemeTokens(pack, "light");
    const cssVariables = buildThemeCssVariables(pack, "light");

    expect(cssVariables.variables["--app-user-message-background"]).toBe(
      tokens.derived.buttonSecondaryBackground,
    );
    expect(cssVariables.variables["--app-chat-code-surface"]).toBe(
      cssVariables.variables["--app-user-message-background"],
    );
  });
});

function parseHexRgb(hex: string) {
  const digits = hex.slice(1);
  return {
    red: Number.parseInt(digits.slice(0, 2), 16),
    green: Number.parseInt(digits.slice(2, 4), 16),
    blue: Number.parseInt(digits.slice(4, 6), 16),
  };
}

function linearizeChannel(channel: number): number {
  const normalized = channel / 255;
  return normalized <= 0.04045 ? normalized / 12.92 : ((normalized + 0.055) / 1.055) ** 2.4;
}

function measureContrastRatio(firstHex: string, secondHex: string): number {
  const first = parseHexRgb(firstHex);
  const second = parseHexRgb(secondHex);
  const firstLuminance =
    0.2126 * linearizeChannel(first.red) +
    0.7152 * linearizeChannel(first.green) +
    0.0722 * linearizeChannel(first.blue);
  const secondLuminance =
    0.2126 * linearizeChannel(second.red) +
    0.7152 * linearizeChannel(second.green) +
    0.0722 * linearizeChannel(second.blue);
  const lighter = Math.max(firstLuminance, secondLuminance);
  const darker = Math.min(firstLuminance, secondLuminance);
  return (lighter + 0.05) / (darker + 0.05);
}

describe("SpaceVibe preset", () => {
  it.each([
    {
      variant: "light" as const,
      canvas: "#f9f9fb",
      card: "#ffffff",
      sidebar: "#f9f9fb",
      control: "#f2f2f5",
      accent: "#c42878",
      primaryHover: "#b0246c",
      primaryForeground: "#ffffff",
      minContrast: 4.5,
    },
    {
      variant: "dark" as const,
      canvas: "#131315",
      card: "#1b1b1d",
      sidebar: "#1b1b1d",
      control: "#242427",
      accent: "#e34998",
      primaryHover: "#cc4289",
      // The preset pink takes white text like Uniswap (owner decision, 3.7:1); only
      // user-picked accents go through the AA clamp below.
      primaryForeground: "#ffffff",
      minContrast: 3.5,
    },
  ])("derives canvas, card, sidebar, control, primary and readable foreground ($variant)", (c) => {
    const pack = resolveThemePack(DEFAULT_THEME_STATE, c.variant);
    expect(pack.theme.opaqueWindows).toBe(true);
    const { material, variables } = buildThemeCssVariables(pack, c.variant, {
      windowTranslucency: "native",
    });
    expect(material).toBe("opaque");
    expect(variables["--background"]).toBe(c.canvas);
    expect(variables["--card"]).toBe(c.card);
    expect(variables["--sidebar"]).toBe(c.sidebar);
    expect(variables["--app-sidebar-surface"]).toBe(c.sidebar);
    expect(variables["--app-rail-panel-tone"]).toBe(c.sidebar);
    expect(variables["--input"]).toBe(c.control);
    expect(variables["--primary"]).toBe(c.accent);
    expect(variables["--primary-hover"]).toBe(c.primaryHover);
    expect(variables["--primary-foreground"]).toBe(c.primaryForeground);
    expect(measureContrastRatio(c.accent, c.primaryForeground)).toBeGreaterThanOrEqual(
      c.minContrast,
    );
    expect(measureContrastRatio(c.primaryHover, c.primaryForeground)).toBeGreaterThanOrEqual(
      c.minContrast,
    );
    if (c.variant === "dark") {
      expect(variables["--border"]).toBe("#262629");
    } else {
      expect(variables["--border"]).toMatch(/, 0\.1\)$/);
    }
  });

  it.each([
    {
      variant: "light" as const,
      accent: "#7a7a7a",
      expectedForeground: "#000000",
      expectedHover: "#878787",
    },
    {
      variant: "dark" as const,
      accent: "#7a7a7a",
      expectedForeground: "#000000",
      expectedHover: "#878787",
    },
    {
      variant: "light" as const,
      accent: "#808080",
      expectedForeground: "#131313",
      expectedHover: "#8d8d8d",
    },
    {
      variant: "dark" as const,
      accent: "#ffffff",
      expectedForeground: "#131313",
      expectedHover: "#e6e6e6",
    },
    {
      variant: "light" as const,
      accent: "#000000",
      expectedForeground: "#ffffff",
      expectedHover: "#1a1a1a",
    },
  ])(
    "keeps WCAG AA contrast on both resting and hover primary fills for custom accent $accent ($variant)",
    ({ variant, accent, expectedForeground, expectedHover }) => {
      const pack = {
        codeThemeId: "spacevibe",
        theme: { ...getCodeThemeSeed("spacevibe", variant), accent },
      };
      const { variables } = buildThemeCssVariables(pack, variant);
      const primary = variables["--primary"];
      const primaryHover = variables["--primary-hover"];
      const primaryForeground = variables["--primary-foreground"];
      expect(primary).toBe(accent);
      expect(primaryHover).toBe(expectedHover);
      expect(primaryForeground).toBe(expectedForeground);
      expect(measureContrastRatio(primary!, primaryForeground!)).toBeGreaterThanOrEqual(4.5);
      expect(measureContrastRatio(primaryHover!, primaryForeground!)).toBeGreaterThanOrEqual(4.5);
    },
  );

  it("maintains WCAG AA contrast across every grayscale step 0..255 on SpaceVibe", () => {
    for (const variant of ["light", "dark"] as const) {
      const seed = getCodeThemeSeed("spacevibe", variant);
      for (let level = 0; level <= 255; level += 1) {
        const channel = level.toString(16).padStart(2, "0");
        const accent = `#${channel}${channel}${channel}`;
        const { variables } = buildThemeCssVariables(
          { codeThemeId: "spacevibe", theme: { ...seed, accent } },
          variant,
        );
        const primary = variables["--primary"]!;
        const primaryHover = variables["--primary-hover"]!;
        const primaryForeground = variables["--primary-foreground"]!;
        expect(measureContrastRatio(primary, primaryForeground)).toBeGreaterThanOrEqual(4.5);
        expect(measureContrastRatio(primaryHover, primaryForeground)).toBeGreaterThanOrEqual(4.5);
      }
    }
  });

  it("falls back to the normal derivation once the surface is edited", () => {
    const pack = {
      codeThemeId: "spacevibe",
      theme: { ...getCodeThemeSeed("spacevibe", "light"), surface: "#ffeedd" },
    };
    const { variables } = buildThemeCssVariables(pack, "light");
    expect(variables["--sidebar"]).toBe("#ffeedd");
    expect(variables["--primary"]).not.toBe("#c42878");
    expect(variables["--app-rail-panel-tone"]).toBe("");
    expect(variables["--primary-hover"]).toBe(
      "color-mix(in oklab, var(--primary) 90%, transparent)",
    );
  });

  it("reads white on the red fill in both SpaceVibe themes", () => {
    for (const variant of ["light", "dark"] as const) {
      const pack = { codeThemeId: "spacevibe", theme: getCodeThemeSeed("spacevibe", variant) };
      const { variables } = buildThemeCssVariables(pack, variant);
      expect(variables["--destructive"]).toBe("#e02e2a");
      expect(variables["--destructive-foreground"]).toBe("#ffffff");
      expect(
        measureContrastRatio(variables["--destructive"]!, variables["--destructive-foreground"]!),
      ).toBeGreaterThanOrEqual(4.5);
    }
  });

  it("leaves Codex output untouched", () => {
    const pack = { codeThemeId: "codex", theme: getCodeThemeSeed("codex", "light") };
    const { variables } = buildThemeCssVariables(pack, "light");
    expect(variables["--sidebar"]).toBe("#ffffff");
    expect(variables["--primary"]).toBe("#0d0d0d");
    expect(variables["--app-rail-panel-tone"]).toBe("");
    expect(variables["--primary-hover"]).toBe(
      "color-mix(in oklab, var(--primary) 90%, transparent)",
    );
  });

  it("preserves user solid window choice when switching from SpaceVibe to Codex", () => {
    const spacevibeTranslucent = updateChromeTheme(DEFAULT_THEME_STATE, "dark", {
      opaqueWindows: false,
    });
    const spacevibeSolid = updateChromeTheme(spacevibeTranslucent, "dark", {
      opaqueWindows: true,
    });
    const codex = setThemeCodeThemeId(spacevibeSolid, "dark", "codex");
    expect(codex.chromeThemes.dark.opaqueWindows).toBe(true);

    const editedSurface = updateChromeTheme(spacevibeSolid, "dark", { surface: "#101215" });
    const codexFromEdited = setThemeCodeThemeId(editedSurface, "dark", "codex");
    expect(codexFromEdited.chromeThemes.dark.opaqueWindows).toBe(true);
  });

  it("applies opaqueWindows when switching from translucent Codex to SpaceVibe", () => {
    const translucentCodex = updateChromeTheme(
      setThemeCodeThemeId(DEFAULT_THEME_STATE, "dark", "codex"),
      "dark",
      { opaqueWindows: false },
    );
    const backToSpacevibe = setThemeCodeThemeId(translucentCodex, "dark", "spacevibe");
    expect(backToSpacevibe.chromeThemes.dark.opaqueWindows).toBe(true);
  });

  it("keeps legacy #111111 dark state untouched and updates #ffffff light state while keeping window material", () => {
    const legacyDark = {
      codeThemeId: "spacevibe",
      theme: {
        ...getCodeThemeSeed("spacevibe", "dark"),
        opaqueWindows: false,
        surface: "#111111",
      },
    };
    const darkBuild = buildThemeCssVariables(legacyDark, "dark", {
      windowTranslucency: "native",
    });
    expect(darkBuild.material).toBe("translucent");
    expect(darkBuild.variables["--primary"]).not.toBe("#e34998");

    const legacyLight = {
      codeThemeId: "spacevibe",
      theme: {
        ...getCodeThemeSeed("spacevibe", "light"),
        opaqueWindows: false,
        surface: "#ffffff",
      },
    };
    const lightBuild = buildThemeCssVariables(legacyLight, "light", {
      windowTranslucency: "native",
    });
    expect(lightBuild.material).toBe("translucent");
    expect(lightBuild.variables["--background"]).toBe("#f9f9fb");
    expect(lightBuild.variables["--card"]).toBe("#ffffff");
    expect(lightBuild.variables["--primary"]).toBe("#c42878");
  });

  it("keeps the user's window material between other presets", () => {
    const codex = setThemeCodeThemeId(DEFAULT_THEME_STATE, "dark", "codex");
    const opaqueCodex = updateChromeTheme(codex, "dark", { opaqueWindows: true });
    const lobster = setThemeCodeThemeId(opaqueCodex, "dark", "lobster");
    expect(lobster.chromeThemes.dark.opaqueWindows).toBe(true);
  });
});

describe("window translucency", () => {
  // SpaceVibe ships opaque windows; glass is opt-in, so these cases open the glass switch.
  const glassPack = (variant: "dark" | "light") => {
    const pack = resolveThemePack(DEFAULT_THEME_STATE, variant);
    return { ...pack, theme: { ...pack.theme, opaqueWindows: false } };
  };
  const macDesktop = { windowTranslucency: "native" as const };

  const sidebarOnly = (opacity: number) => ({
    ...macDesktop,
    translucency: { opacity, blur: 0, sidebarOnly: true },
  });

  it("defaults both themes to full-window glass with 90% opacity and 64 blur", () => {
    const state = normalizeThemeState({});
    expect(state.translucency).toEqual({
      dark: { opacity: 90, blur: 64, sidebarOnly: false },
      light: { opacity: 90, blur: 64, sidebarOnly: false },
    });
  });

  it("makes the whole window one translucent coat when not limited to the sidebar", () => {
    const dark = buildThemeCssVariables(glassPack("dark"), "dark", {
      ...macDesktop,
      translucency: { opacity: 72, blur: null, sidebarOnly: false },
    });
    expect(dark.material).toBe("translucent");
    expect(dark.translucencyScope).toBe("window");
    // The body carries the only fill; every surface above it stays clear so nested route
    // surfaces never stack it.
    expect(dark.variables["--app-window-background"]).toMatch(/80%, black\) 72%, transparent\)$/);
    expect(dark.variables["--app-content-surface"]).toBe("transparent");
    expect(dark.variables["--app-settings-surface"]).toBe("transparent");
    expect(dark.variables["--app-sidebar-surface"]).toBe("transparent");
    expect(dark.variables["--app-rail-shell-opacity"]).toBe("0%");
    expect(dark.variables["--app-sidebar-chip-surface"]).toBe(
      dark.variables["--app-window-background"],
    );
    // Raised chrome is a denser pane of the elevated tone, tracking the coat's opacity.
    expect(dark.variables["--app-glass-raised-surface"]).toBe(
      "color-mix(in srgb, var(--popover) 46%, transparent)",
    );
    // Overlays share that tint, and the body already paints the coat behind them.
    expect(dark.variables["--app-overlay-surface"]).toBe(
      dark.variables["--app-glass-raised-surface"],
    );
    expect(dark.variables["--app-overlay-backing"]).toBe("");
    const light = buildThemeCssVariables(glassPack("light"), "light", {
      ...macDesktop,
      translucency: { opacity: 38, blur: null, sidebarOnly: false },
    });
    expect(light.variables["--app-glass-raised-surface"]).toBe(
      "color-mix(in srgb, var(--popover) 15%, transparent)",
    );
  });

  it("keeps the content opaque and the shell clear for opaque windows", () => {
    const opaque = buildThemeCssVariables(glassPack("dark"), "dark", {
      windowTranslucency: null,
    });
    expect(opaque.material).toBe("opaque");
    expect(opaque.translucencyScope).toBe("none");
    expect(opaque.variables["--app-content-surface"]).toBe(
      opaque.variables["--color-background-surface"],
    );
    expect(opaque.variables["--app-window-background"]).toBe(
      opaque.variables["--app-shell-background"],
    );
  });

  it("projects the same glass on a compositor-blurred window as on macOS vibrancy", () => {
    const pack = glassPack("dark");
    const translucency = { opacity: 72, blur: null, sidebarOnly: false };
    const compositor = buildThemeCssVariables(pack, "dark", {
      windowTranslucency: "compositor",
      translucency,
    });
    expect(compositor).toEqual(
      buildThemeCssVariables(pack, "dark", { windowTranslucency: "native", translucency }),
    );
    expect(compositor.material).toBe("translucent");
    // A theme that asks for solid windows stays opaque on either backing.
    expect(
      buildThemeCssVariables({ ...pack, theme: { ...pack.theme, opaqueWindows: true } }, "dark", {
        windowTranslucency: "compositor",
        translucency,
      }).material,
    ).toBe("opaque");
  });

  it("keeps the long-standing sidebar fills when limited to the sidebar", () => {
    const dark = buildThemeCssVariables(glassPack("dark"), "dark", sidebarOnly(72));
    const light = buildThemeCssVariables(glassPack("light"), "light", sidebarOnly(38));
    expect(dark.material).toBe("translucent");
    expect(dark.translucencyScope).toBe("sidebar");
    expect(dark.variables["--app-window-background"]).toBe("transparent");
    expect(dark.variables["--app-glass-raised-surface"]).toBe("");
    // Off whole-window glass, overlays take the composer's fill and carry the coat themselves.
    expect(dark.variables["--app-overlay-surface"]).toBe(
      "color-mix(in srgb, var(--popover) 55%, transparent)",
    );
    expect(dark.variables["--app-overlay-backing"]).toBe(dark.variables["--app-sidebar-surface"]);
    expect(dark.variables["--app-content-surface"]).toBe(
      dark.variables["--color-background-surface"],
    );
    expect(dark.variables["--app-settings-surface"]).toBe(
      dark.variables["--color-background-surface"],
    );
    expect(dark.variables["--app-sidebar-surface"]).toMatch(/80%, black\) 72%, transparent\)$/);
    expect(dark.variables["--app-rail-shell-opacity"]).toBe("64%");
    expect(light.variables["--app-sidebar-surface"]).toMatch(/ 38%, transparent\)$/);
    expect(light.variables["--app-rail-shell-opacity"]).toBe("82%");
  });

  it("scales the sidebar and rail fills with the chosen opacity", () => {
    const pack = glassPack("light");
    const clear = buildThemeCssVariables(pack, "light", sidebarOnly(0));
    const dense = buildThemeCssVariables(pack, "light", sidebarOnly(90));
    expect(clear.variables["--app-sidebar-surface"]).toMatch(/ 0%, transparent\)$/);
    expect(clear.variables["--app-rail-shell-opacity"]).toBe("0%");
    expect(dense.variables["--app-rail-shell-opacity"]).toBe("100%");
  });

  it("gives stored states without translucency the defaults and clamps edits", () => {
    const legacy = normalizeThemeState({ mode: "dark" });
    expect(legacy.translucency).toEqual(DEFAULT_THEME_STATE.translucency);
    expect(legacy.translucency.dark.blur).toBe(64);

    // Missing scope uses the default while preserving explicit opacity and blur.
    expect(
      normalizeThemeState({ translucency: { dark: { opacity: 50, blur: 10 } } }).translucency.dark,
    ).toEqual({ opacity: 50, blur: 10, sidebarOnly: false });

    const edited = setWindowTranslucency(legacy, "dark", {
      opacity: 140,
      blur: -3,
      sidebarOnly: false,
    });
    expect(edited.translucency.dark).toEqual({ opacity: 100, blur: 1, sidebarOnly: false });
    // A stored see-through window (no fill, no blur) is repaired to the floors on load.
    expect(
      normalizeThemeState({ translucency: { dark: { opacity: 0, blur: 0, sidebarOnly: false } } })
        .translucency.dark,
    ).toEqual({ opacity: 15, blur: 1, sidebarOnly: false });
    // Clearing the blur returns to the vibrancy material.
    expect(setWindowTranslucency(edited, "dark", { blur: null }).translucency.dark.blur).toBeNull();
    expect(edited.translucency.light).toEqual(DEFAULT_THEME_STATE.translucency.light);
    expect(resetThemeVariant(edited, "dark").translucency.dark).toEqual(
      DEFAULT_THEME_STATE.translucency.dark,
    );
  });
});

// Profiles publish both appearances, including custom accents and inactive packs.
describe("resolveProfileThemeAccent", () => {
  it("resolves selected packs and custom hex accents independently of appearance", () => {
    const selected = setThemeCodeThemeId(DEFAULT_THEME_STATE, "dark", "linear");
    const custom = updateChromeTheme(selected, "light", { accent: "#AABBCC" });
    for (const mode of ["light", "dark", "system"] as const) {
      expect(resolveProfileThemeAccent({ ...custom, mode })).toEqual({
        light: "#aabbcc",
        dark: "#606acc",
      });
    }
  });

  it("uses the same default fallback as the app for invalid stored accents", () => {
    expect(
      resolveProfileThemeAccent(
        normalizeThemeState({
          chromeThemes: { light: { accent: "red" }, dark: { accent: "#123" } },
        }),
      ),
    ).toEqual({ light: "#339cff", dark: "#339cff" });
  });
});

function redChannel(hex: string | undefined): number {
  return Number.parseInt((hex ?? "#000000").slice(1, 3), 16);
}

describe("workspace redesign tokens", () => {
  const build = (
    variant: "dark" | "light",
    state: typeof DEFAULT_THEME_STATE = DEFAULT_THEME_STATE,
  ) => buildThemeCssVariables(resolveThemePack(state, variant), variant).variables;

  it("sets the section 9 dark values on the SpaceVibe preset", () => {
    const variables = build("dark");
    expect(variables["--border"]).toBe("#262629");
    expect(variables["--color-border"]).toBe("#262629");
    expect(variables["--sidebar-border"]).toBe("#262629");
    expect(variables["--muted-foreground"]).toBe("#939393");
    expect(variables["--color-text-secondary"]).toBe("#939393");
    expect(variables["--color-background-button-secondary-hover"]).toBe("#222225");
    expect(variables["--sidebar-accent"]).toBe("#222225");
    expect(variables["--sidebar-selected"]).toBe("#2c2c2f");
    expect(variables["--row-hover"]).toBe("#222225");
    expect(variables["--open-item"]).toBe("#2c2c2f");
    expect(variables["--terminal-surface"]).toBe("#171719");
  });

  it("moves a saved pre-Graphite SpaceVibe dark surface to the Graphite seed", () => {
    const seed = getCodeThemeSeed("spacevibe", "dark");
    expect(seed.surface).toBe("#131315");
    const saved = parseStoredThemeState(
      JSON.stringify({
        chromeThemes: { dark: { ...seed, surface: "#131313" } },
        codeThemeIds: { dark: "spacevibe" },
      }),
    );
    expect(saved.chromeThemes.dark.surface).toBe("#131315");
    const { variables, workspaceTokens } = buildThemeCssVariables(
      resolveThemePack(saved, "dark"),
      "dark",
    );
    expect(workspaceTokens).toBe(true);
    expect(variables["--background"]).toBe("#131315");
    expect(variables["--color-background-surface"]).toBe("#131315");
    expect(Object.values(variables)).not.toContain("#131313");
  });

  it("leaves #131313 alone on other theme packs", () => {
    const saved = parseStoredThemeState(
      JSON.stringify({
        chromeThemes: { dark: { ...getCodeThemeSeed("codex", "dark"), surface: "#131313" } },
        codeThemeIds: { dark: "codex" },
      }),
    );
    expect(saved.chromeThemes.dark.surface).toBe("#131313");
  });

  it("gives the terminal strip its own tone on the light SpaceVibe preset only", () => {
    expect(build("light")["--terminal-surface"]).toBe("#f1f1f3");
    expect(
      build("light", setThemeCodeThemeId(DEFAULT_THEME_STATE, "light", "linear"))[
        "--terminal-surface"
      ],
    ).toBe("");
  });

  it("reports whether the redesign values applied, which scopes the radius scale", () => {
    const flag = (variant: "dark" | "light", state = DEFAULT_THEME_STATE) =>
      buildThemeCssVariables(resolveThemePack(state, variant), variant).workspaceTokens;
    expect(flag("dark")).toBe(true);
    expect(flag("light")).toBe(false);
    expect(flag("dark", setThemeCodeThemeId(DEFAULT_THEME_STATE, "dark", "linear"))).toBe(false);
  });

  it("keeps a hovered row fainter than the open one", () => {
    const variables = build("dark");
    expect(redChannel(variables["--row-hover"])).toBeLessThan(redChannel(variables["--open-item"]));
  });
});
