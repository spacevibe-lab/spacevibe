import { describe, expect, it } from "vitest";

import { formatShortCount } from "./formatShortCount";

describe("formatShortCount", () => {
  it.each([
    [0, "0"],
    [42, "42"],
    [999, "999"],
    [1000, "1.0k"],
    [1234, "1.2k"],
    [1299, "1.2k"],
    [12_345, "12.3k"],
    [99_999, "99.9k"],
    [1_500_000, "1.5M"],
  ])("formats %d as %s", (value, expected) => {
    expect(formatShortCount(value, "en-US")).toBe(expected);
  });
});
