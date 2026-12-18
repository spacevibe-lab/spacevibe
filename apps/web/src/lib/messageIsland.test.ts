import { afterEach, describe, expect, it } from "vitest";

import {
  messageIslandReservePx,
  setMessageIslandAnchor,
  setMessageIslandHeight,
} from "./messageIsland";
import { resolveMessageIslandFrame } from "./mainColumnStage";

afterEach(() => {
  setMessageIslandAnchor(null);
  setMessageIslandHeight(0);
});

describe("resolveMessageIslandFrame", () => {
  it("docks 8px above the composer with its left and width", () => {
    expect(
      resolveMessageIslandFrame({
        composer: { left: 120, width: 520, top: 480 },
        column: { left: 0, width: 1000, bottom: 700 },
        viewportHeight: 700,
      }),
    ).toEqual({ left: 120, width: 520, bottom: 228 });
  });

  it("sits 16px above the column bottom and leaves left and width to CSS without a composer", () => {
    expect(
      resolveMessageIslandFrame({
        composer: null,
        column: { left: 200, width: 600, bottom: 500 },
        viewportHeight: 700,
      }),
    ).toEqual({ left: null, width: null, bottom: 216 });
  });

  it("leaves the frame to the CSS fallback without a composer or column", () => {
    expect(
      resolveMessageIslandFrame({ composer: null, column: null, viewportHeight: 700 }),
    ).toBeNull();
  });
});

describe("messageIslandReservePx", () => {
  it("reserves the island and its gap only above the composer it sits over", () => {
    // The unit environment has no DOM; the store only compares identities.
    const composer = {} as HTMLElement;
    const other = {} as HTMLElement;
    setMessageIslandAnchor(composer);
    setMessageIslandHeight(0);
    expect(messageIslandReservePx(composer)).toBe(0);
    setMessageIslandHeight(96);
    expect(messageIslandReservePx(composer)).toBe(104);
    expect(messageIslandReservePx(other)).toBe(0);
    expect(messageIslandReservePx(null)).toBe(0);
  });
});
