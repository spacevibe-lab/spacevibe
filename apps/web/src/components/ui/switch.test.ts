// FILE: switch.test.ts
// Purpose: Holds the Neutral Switch Rule (DESIGN.md): a switch's on state is a neutral grey,
//          never the accent, so a settings page full of switches stays calm.
// Layer: Policy test

import { describe, expect, it } from "vitest";

import { SWITCH_THUMB_CLASS_NAME, SWITCH_TRACK_CLASS_NAME } from "./switch";

describe("Switch", () => {
  it("draws its on state in a neutral grey, not the accent", () => {
    const checked = SWITCH_TRACK_CLASS_NAME.split(" ").filter((token) =>
      token.startsWith("data-checked:"),
    );
    expect(checked.length).toBeGreaterThan(0);
    for (const token of [...checked, SWITCH_THUMB_CLASS_NAME]) {
      expect(token).not.toMatch(/accent|primary|brand/);
    }
  });
});
