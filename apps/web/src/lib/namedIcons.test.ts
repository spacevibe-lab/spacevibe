// FILE: namedIcons.test.ts
// Purpose: Every icon name the app stores or hands around by name still draws a glyph, so saved
//          project, space and settings choices keep rendering.

import { readFileSync } from "node:fs";
import { join } from "node:path";

import { SPACE_ICON_NAMES } from "@spacevibe/contracts";
import { describe, expect, it } from "vitest";

import { COMPOSER_INLINE_SKILL_CHIP_ICON_NAME } from "~/components/composerInlineChip";
import { SETTINGS_NAV_ITEMS } from "~/settingsNavigation";
import {
  AGENT_ROBOT_ICON_NAME,
  BELL_ICON_NAME,
  COPY_ICON_NAME,
  EYE_OPEN_ICON_NAME,
  KEYBINDINGS_ICON_NAME,
  PENCIL_ICON_NAME,
  PIN_ICON_NAME,
} from "./icons";
import { iconForName, NAMED_ICON_NAMES } from "./namedIcons";
import { PROJECT_ICON_OPTIONS } from "./projectAppearance";
import { DEFAULT_VOID_SPACE_ICON } from "./spaceGrouping";

const unresolved = (names: Iterable<string>) => [...names].filter((name) => !iconForName(name));

describe("named icons", () => {
  it("draws every stored space and project icon", () => {
    expect(unresolved([...SPACE_ICON_NAMES, DEFAULT_VOID_SPACE_ICON])).toEqual([]);
    expect(unresolved(PROJECT_ICON_OPTIONS.map((option) => option.name))).toEqual([]);
  });

  it("draws every settings entry and named constant", () => {
    expect(unresolved(SETTINGS_NAV_ITEMS.map((item) => item.icon))).toEqual([]);
    expect(
      unresolved([
        AGENT_ROBOT_ICON_NAME,
        BELL_ICON_NAME,
        COPY_ICON_NAME,
        EYE_OPEN_ICON_NAME,
        KEYBINDINGS_ICON_NAME,
        PENCIL_ICON_NAME,
        PIN_ICON_NAME,
        COMPOSER_INLINE_SKILL_CHIP_ICON_NAME,
      ]),
    ).toEqual([]);
  });

  it("draws every file-type icon file-icons.ts can return", () => {
    const source = readFileSync(join(__dirname, "../file-icons.ts"), "utf8");
    const names = new Set(
      [...source.matchAll(/:\s*"([a-z0-9][a-z0-9-]*)",?$/gm)].map((match) => match[1]!),
    );
    names.add("code-brackets");
    expect(names.size).toBeGreaterThan(10);
    expect(unresolved(names)).toEqual([]);
  });

  it("returns nothing for unknown or prototype names", () => {
    expect(iconForName("no-such-icon")).toBeUndefined();
    expect(iconForName("constructor")).toBeUndefined();
    expect(iconForName("__proto__")).toBeUndefined();
    expect(NAMED_ICON_NAMES).not.toContain("constructor");
  });
});
