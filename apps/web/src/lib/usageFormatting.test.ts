// FILE: usageFormatting.test.ts
// Purpose: Unit tests for local usage and display-name formatters.
// Layer: Web shared utility tests.

import { describe, expect, it } from "vitest";
import { formatCompact, formatNumber, toDisplayName } from "./usageFormatting";

const WHOLE_NUMBER_FORMAT = new Intl.NumberFormat(undefined, { maximumFractionDigits: 0 });

describe("formatCompact", () => {
  it("formats billions, millions, and thousands with trimmed decimals", () => {
    expect(formatCompact(17_000_000_000)).toBe("17bn");
    expect(formatCompact(538_000_000)).toBe("538m");
    expect(formatCompact(1_200)).toBe("1.2k");
    expect(formatCompact(950)).toBe("950");
  });

  it("returns an em dash for missing or non-finite values", () => {
    expect(formatCompact(null)).toBe("—");
    expect(formatCompact(undefined)).toBe("—");
    expect(formatCompact(Number.NaN)).toBe("—");
  });
});

describe("formatNumber", () => {
  it("formats whole numbers and handles missing values", () => {
    expect(formatNumber(4934)).toBe(WHOLE_NUMBER_FORMAT.format(4934));
    expect(formatNumber(null)).toBe("—");
    expect(formatNumber(undefined)).toBe("—");
  });
});

describe("toDisplayName", () => {
  it("title-cases separator-delimited basenames", () => {
    expect(toDisplayName("jane_doe-dev")).toBe("Jane Doe Dev");
    expect(toDisplayName("")).toBe("SpaceVibe");
  });
});
