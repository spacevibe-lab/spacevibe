import "../../index.css";

import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { page } from "vitest/browser";
import { render } from "vitest-browser-react";

import {
  DEFAULT_THEME_STATE,
  buildThemeCssVariables,
  getCodeThemeSeed,
  resolveThemePack,
  type ThemePack,
  type ThemeVariant,
} from "~/theme/theme.logic";
import { Badge } from "./badge";
import { Button } from "./button";
import { IconButton } from "./icon-button";
import { TimePicker } from "./time-picker";

const THEME_ATTRIBUTES = [
  "data-code-theme-id",
  "data-theme-variant",
  "data-window-material",
  "data-window-translucency",
] as const;

let savedClassName = "";
let savedStyleText = "";
let savedAttributes: Array<[string, string | null]> = [];

function applyThemeToRoot(
  pack: ThemePack,
  variant: ThemeVariant,
  options?: Parameters<typeof buildThemeCssVariables>[2],
) {
  const root = document.documentElement;
  const cssBuild = buildThemeCssVariables(pack, variant, options);
  root.classList.toggle("dark", variant === "dark");
  root.setAttribute("data-code-theme-id", pack.codeThemeId);
  root.setAttribute("data-theme-variant", variant);
  root.setAttribute("data-window-material", cssBuild.material);
  root.setAttribute("data-window-translucency", cssBuild.translucencyScope);
  for (const [name, value] of Object.entries(cssBuild.variables)) {
    if (value.trim().length === 0) {
      root.style.removeProperty(name);
      continue;
    }
    root.style.setProperty(name, value);
  }
}

function parseRgbColor(cssValue: string): {
  red: number;
  green: number;
  blue: number;
  alpha: number;
} {
  const rgbMatch = cssValue.match(
    /^rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)(?:\s*,\s*([0-9.]+))?\s*\)$/i,
  );
  if (rgbMatch) {
    return {
      red: Number(rgbMatch[1]),
      green: Number(rgbMatch[2]),
      blue: Number(rgbMatch[3]),
      alpha: rgbMatch[4] === undefined ? 1 : Number(rgbMatch[4]),
    };
  }
  const srgbMatch = cssValue.match(
    /^color\(srgb\s+([0-9.]+)\s+([0-9.]+)\s+([0-9.]+)(?:\s*\/\s*([0-9.]+))?\)$/i,
  );
  if (srgbMatch) {
    return {
      red: Math.round(Number(srgbMatch[1]) * 255),
      green: Math.round(Number(srgbMatch[2]) * 255),
      blue: Math.round(Number(srgbMatch[3]) * 255),
      alpha: srgbMatch[4] === undefined ? 1 : Number(srgbMatch[4]),
    };
  }
  throw new Error(`Unexpected CSS color format: ${cssValue}`);
}

function linearizeChannel(channel: number): number {
  const normalized = channel / 255;
  return normalized <= 0.04045 ? normalized / 12.92 : ((normalized + 0.055) / 1.055) ** 2.4;
}

function measureCssContrast(firstColor: string, secondColor: string): number {
  const first = parseRgbColor(firstColor);
  const second = parseRgbColor(secondColor);
  expect(first.alpha).toBe(1);
  expect(second.alpha).toBe(1);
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

function luminanceOf(color: { red: number; green: number; blue: number }): number {
  return (
    0.2126 * linearizeChannel(color.red) +
    0.7152 * linearizeChannel(color.green) +
    0.0722 * linearizeChannel(color.blue)
  );
}

// Computed `oklch(...)` values (relative colours) stay unresolved in getComputedStyle; paint one
// pixel on a canvas to read back the sRGB colour the browser actually shows.
function resolveOpaqueRgb(cssColor: string): string {
  if (/^(rgba?|color)\(/i.test(cssColor)) {
    return cssColor;
  }
  const canvas = document.createElement("canvas");
  canvas.width = 1;
  canvas.height = 1;
  const context = canvas.getContext("2d", { colorSpace: "srgb" });
  if (!context) {
    throw new Error("2d canvas context unavailable");
  }
  // An unparseable colour leaves fillStyle untouched; a sentinel makes that a failure instead of
  // a silent read-back of the default black.
  const sentinel = "#010203";
  context.fillStyle = sentinel;
  context.fillStyle = cssColor;
  if (context.fillStyle === sentinel) {
    throw new Error(`canvas could not parse colour: ${cssColor}`);
  }
  context.fillRect(0, 0, 1, 1);
  const [red, green, blue] = context.getImageData(0, 0, 1, 1).data;
  return `rgb(${red}, ${green}, ${blue})`;
}

// Contrast of translucent text-on-fill: composites the fill over the opaque surface first, the
// way the browser paints it, then applies the same WCAG formula as `measureCssContrast`.
function measureCompositedContrast(surface: string, fill: string, text: string): number {
  const base = parseRgbColor(surface);
  const overlay = parseRgbColor(fill);
  const ink = parseRgbColor(resolveOpaqueRgb(text));
  expect(base.alpha).toBe(1);
  expect(ink.alpha).toBe(1);
  const blended = {
    red: overlay.red * overlay.alpha + base.red * (1 - overlay.alpha),
    green: overlay.green * overlay.alpha + base.green * (1 - overlay.alpha),
    blue: overlay.blue * overlay.alpha + base.blue * (1 - overlay.alpha),
  };
  const first = luminanceOf(blended);
  const second = luminanceOf(ink);
  return (Math.max(first, second) + 0.05) / (Math.min(first, second) + 0.05);
}

beforeEach(() => {
  const root = document.documentElement;
  savedClassName = root.className;
  savedStyleText = root.style.cssText;
  savedAttributes = THEME_ATTRIBUTES.map((attribute) => [attribute, root.getAttribute(attribute)]);
});

afterEach(() => {
  const root = document.documentElement;
  document.body.innerHTML = "";
  root.className = savedClassName;
  root.style.cssText = savedStyleText;
  for (const [attribute, previousValue] of savedAttributes) {
    if (previousValue === null) {
      root.removeAttribute(attribute);
      continue;
    }
    root.setAttribute(attribute, previousValue);
  }
});

describe("SpaceVibe live token rendering", () => {
  it.each([
    {
      label: "dark default",
      variant: "dark" as const,
      accent: "#e34998",
      expectedRestBg: "rgb(227, 73, 152)",
      expectedHoverBg: "rgb(230, 91, 162)",
      expectedFg: "rgb(19, 19, 19)",
    },
    {
      label: "light default",
      variant: "light" as const,
      accent: "#c42878",
      expectedRestBg: "rgb(196, 40, 120)",
      expectedHoverBg: "rgb(176, 36, 108)",
      expectedFg: "rgb(255, 255, 255)",
    },
    {
      label: "light custom #7a7a7a",
      variant: "light" as const,
      accent: "#7a7a7a",
      expectedRestBg: "rgb(122, 122, 122)",
      expectedHoverBg: "rgb(135, 135, 135)",
      expectedFg: "rgb(0, 0, 0)",
    },
    {
      label: "dark custom #7a7a7a",
      variant: "dark" as const,
      accent: "#7a7a7a",
      expectedRestBg: "rgb(122, 122, 122)",
      expectedHoverBg: "rgb(135, 135, 135)",
      expectedFg: "rgb(0, 0, 0)",
    },
    {
      label: "light custom #808080",
      variant: "light" as const,
      accent: "#808080",
      expectedRestBg: "rgb(128, 128, 128)",
      expectedHoverBg: "rgb(141, 141, 141)",
      expectedFg: "rgb(19, 19, 19)",
    },
  ])(
    "keeps AA contrast on resting, hover, and pressed primary surfaces ($label)",
    async ({ variant, accent, expectedRestBg, expectedHoverBg, expectedFg }) => {
      const pack: ThemePack = {
        codeThemeId: "spacevibe",
        theme: { ...getCodeThemeSeed("spacevibe", variant), accent },
      };
      applyThemeToRoot(pack, variant, { windowTranslucency: "native" });

      const screen = await render(
        <div className="flex flex-col items-start gap-3 p-4">
          <Button variant="default">Save</Button>
          <Button variant="default" data-pressed="">
            Pressed
          </Button>
          <Badge variant="default" render={<button type="button" />}>
            Tag
          </Badge>
          <TimePicker value="09:30" onChange={() => {}} />
        </div>,
      );

      const saveButton = page.getByRole("button", { name: "Save", exact: true });
      const saveElement = await saveButton.element();
      expect(getComputedStyle(saveElement).backgroundColor).toBe(expectedRestBg);
      expect(getComputedStyle(saveElement).color).toBe(expectedFg);
      expect(measureCssContrast(expectedRestBg, expectedFg)).toBeGreaterThanOrEqual(4.5);

      const pressedElement = await page
        .getByRole("button", { name: "Pressed", exact: true })
        .element();
      expect(getComputedStyle(pressedElement).backgroundColor).toBe(expectedHoverBg);
      expect(getComputedStyle(pressedElement).color).toBe(expectedFg);

      await saveButton.hover();
      await expect.poll(() => getComputedStyle(saveElement).backgroundColor).toBe(expectedHoverBg);
      expect(measureCssContrast(expectedHoverBg, expectedFg)).toBeGreaterThanOrEqual(4.5);

      const tagBadgeButton = page.getByRole("button", { name: "Tag", exact: true });
      const tagElement = await tagBadgeButton.element();
      await tagBadgeButton.hover();
      await expect.poll(() => getComputedStyle(tagElement).backgroundColor).toBe(expectedHoverBg);

      const hourListbox = page.getByRole("listbox", { name: "Hour" });
      const selectedHour = hourListbox.getByRole("option", { name: "09", exact: true });
      const selectedHourElement = await selectedHour.element();
      await selectedHour.hover();
      await expect
        .poll(() => getComputedStyle(selectedHourElement).backgroundColor)
        .toBe(expectedHoverBg);

      await screen.unmount();
    },
  );

  it("renders SpaceVibe rail sidebar tone when solid, clears on whole-window glass, and leaves Codex untouched", async () => {
    const screen = await render(
      <div data-sidebar-layout="rail" className="h-32 w-64">
        <div className="app-rail-panel h-full w-full p-2" data-testid="rail-panel">
          <span
            className="sidebar-icon-chip inline-block size-4 rounded-full"
            data-testid="rail-chip"
          />
        </div>
      </div>,
    );

    const railPanel = await page.getByTestId("rail-panel").element();
    const railChip = await page.getByTestId("rail-chip").element();

    applyThemeToRoot(resolveThemePack(DEFAULT_THEME_STATE, "dark"), "dark", {
      windowTranslucency: "native",
    });
    expect(getComputedStyle(railPanel).backgroundColor).toBe("rgb(27, 27, 27)");
    expect(getComputedStyle(railChip).backgroundColor).toBe("rgb(27, 27, 27)");

    applyThemeToRoot(resolveThemePack(DEFAULT_THEME_STATE, "light"), "light", {
      windowTranslucency: "native",
    });
    expect(getComputedStyle(railPanel).backgroundColor).toBe("rgb(249, 249, 249)");
    expect(getComputedStyle(railChip).backgroundColor).toBe("rgb(249, 249, 249)");

    const darkGlassPack = resolveThemePack(DEFAULT_THEME_STATE, "dark");
    applyThemeToRoot(
      { ...darkGlassPack, theme: { ...darkGlassPack.theme, opaqueWindows: false } },
      "dark",
      {
        windowTranslucency: "native",
        translucency: { opacity: 72, blur: null, sidebarOnly: false },
      },
    );
    expect(getComputedStyle(railPanel).backgroundColor).toBe("rgba(0, 0, 0, 0)");

    applyThemeToRoot({ codeThemeId: "codex", theme: getCodeThemeSeed("codex", "light") }, "light");
    expect(getComputedStyle(railPanel).backgroundColor).toBe("rgb(255, 255, 255)");

    applyThemeToRoot({ codeThemeId: "codex", theme: getCodeThemeSeed("codex", "dark") }, "dark");
    expect(parseRgbColor(getComputedStyle(railPanel).backgroundColor)).toEqual({
      red: 21,
      green: 21,
      blue: 21,
      alpha: 1,
    });

    await screen.unmount();
  });
});

describe("SpaceVibe base kit sizes and tint tier", () => {
  it("exposes the control-height and icon-size tokens on :root", () => {
    const rootStyle = getComputedStyle(document.documentElement);
    expect(rootStyle.getPropertyValue("--control-height-sm").trim()).toBe("28px");
    expect(rootStyle.getPropertyValue("--control-height").trim()).toBe("32px");
    expect(rootStyle.getPropertyValue("--icon-size-control").trim()).toBe("16px");
    expect(rootStyle.getPropertyValue("--icon-size-inline").trim()).toBe("14px");
    expect(rootStyle.getPropertyValue("--icon-size-logo").trim()).toBe("20px");
  });

  it.each([
    { label: "dark default", variant: "dark" as const, accent: "#e34998" },
    { label: "light default", variant: "light" as const, accent: "#c42878" },
    { label: "dark custom #7a7a7a", variant: "dark" as const, accent: "#7a7a7a" },
    { label: "light custom #808080", variant: "light" as const, accent: "#808080" },
    { label: "light custom #ffd60a", variant: "light" as const, accent: "#ffd60a" },
    { label: "dark custom #1d4ed8", variant: "dark" as const, accent: "#1d4ed8" },
    // Greens and cyans carry the most luminance per unit of oklch lightness, so they are the
    // accents most likely to wash out against the tint fill.
    { label: "light custom #00af00", variant: "light" as const, accent: "#00af00" },
    { label: "dark custom #00af00", variant: "dark" as const, accent: "#00af00" },
    { label: "light custom #00b8d4", variant: "light" as const, accent: "#00b8d4" },
    { label: "dark custom #00b8d4", variant: "dark" as const, accent: "#00b8d4" },
  ])(
    "derives the tint fill from the accent and keeps text AA on window, card and popover ($label)",
    async ({ variant, accent }) => {
      const pack: ThemePack = {
        codeThemeId: "spacevibe",
        theme: { ...getCodeThemeSeed("spacevibe", variant), accent },
      };
      applyThemeToRoot(pack, variant, { windowTranslucency: "native" });

      const screen = await render(
        <div className="flex flex-col gap-3 p-4">
          {(["window", "card", "popover"] as const).map((surface) => (
            <div
              key={surface}
              data-testid={`surface-${surface}`}
              className={`flex gap-3 p-3 ${
                surface === "window"
                  ? "bg-background"
                  : surface === "card"
                    ? "bg-card"
                    : "bg-popover"
              }`}
            >
              <Button variant="tint">{`Rest ${surface}`}</Button>
              <Button variant="tint" data-pressed="">
                {`Pressed ${surface}`}
              </Button>
            </div>
          ))}
        </div>,
      );

      for (const surface of ["window", "card", "popover"] as const) {
        const surfaceBg = getComputedStyle(
          await page.getByTestId(`surface-${surface}`).element(),
        ).backgroundColor;
        const rest = await page
          .getByRole("button", { name: `Rest ${surface}`, exact: true })
          .element();
        const pressed = await page
          .getByRole("button", { name: `Pressed ${surface}`, exact: true })
          .element();
        const restStyle = getComputedStyle(rest);
        const pressedStyle = getComputedStyle(pressed);

        expect(parseRgbColor(restStyle.backgroundColor).alpha).toBeCloseTo(0.12, 2);
        expect(parseRgbColor(pressedStyle.backgroundColor).alpha).toBeCloseTo(0.18, 2);
        expect(
          measureCompositedContrast(surfaceBg, restStyle.backgroundColor, restStyle.color),
        ).toBeGreaterThanOrEqual(4.5);
        expect(
          measureCompositedContrast(surfaceBg, pressedStyle.backgroundColor, pressedStyle.color),
        ).toBeGreaterThanOrEqual(4.5);
      }

      await screen.unmount();
    },
  );

  it("renders an IconButton with no size prop as a 28x28 box around a 16px glyph", async () => {
    const previousViewport = { width: window.innerWidth, height: window.innerHeight };
    await page.viewport(1280, 900);
    const screen = await render(
      <IconButton label="Search">
        <svg data-testid="plain-glyph" viewBox="0 0 16 16" aria-hidden>
          <circle cx="8" cy="8" r="6" />
        </svg>
      </IconButton>,
    );

    const button = await page.getByRole("button", { name: "Search", exact: true }).element();
    const glyph = await page.getByTestId("plain-glyph").element();
    const buttonRect = button.getBoundingClientRect();
    const glyphRect = glyph.getBoundingClientRect();
    expect(buttonRect.width).toBe(28);
    expect(buttonRect.height).toBe(28);
    expect(glyphRect.width).toBe(16);
    expect(glyphRect.height).toBe(16);
    expect(getComputedStyle(button).borderTopLeftRadius).toBe("8px");

    await screen.unmount();
    await page.viewport(previousViewport.width, previousViewport.height);
  });
});
