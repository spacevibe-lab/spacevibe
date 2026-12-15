import { describe, expect, it } from "vitest";

import { resolveWorkspaceBlamePlacement } from "./DiffLineBlamePopover";

const BOUNDS = { left: 100, top: 50, right: 500, bottom: 450 };

describe("resolveWorkspaceBlamePlacement", () => {
  it("places the popover under the line when there is room", () => {
    const placement = resolveWorkspaceBlamePlacement({
      anchor: { x: 300, top: 100, bottom: 120 },
      bounds: BOUNDS,
      height: 100,
    });
    expect(placement.top).toBe(124);
    expect(placement.width).toBe(320);
  });

  it("flips above the line when there is no room below", () => {
    const placement = resolveWorkspaceBlamePlacement({
      anchor: { x: 300, top: 400, bottom: 420 },
      bounds: BOUNDS,
      height: 100,
    });
    expect(placement.top).toBe(296);
  });

  it("clamps horizontally inside the bounds", () => {
    const nearLeft = resolveWorkspaceBlamePlacement({
      anchor: { x: 100, top: 100, bottom: 120 },
      bounds: BOUNDS,
      height: 100,
    });
    expect(nearLeft.left).toBe(112);
    const nearRight = resolveWorkspaceBlamePlacement({
      anchor: { x: 500, top: 100, bottom: 120 },
      bounds: BOUNDS,
      height: 100,
    });
    expect(nearRight.left + nearRight.width).toBe(488);
  });

  it("never returns a negative width for bounds narrower than twice the inset", () => {
    const placement = resolveWorkspaceBlamePlacement({
      anchor: { x: 110, top: 100, bottom: 120 },
      bounds: { left: 100, top: 50, right: 120, bottom: 450 },
      height: 100,
    });
    expect(placement.width).toBe(0);
  });
});
