// FILE: formatShortCount.ts
// Purpose: Shortened counts for fixed-width badges ("1.2k").
// Layer: Web formatting helper
// Exports: formatShortCount

/** Counts of 1,000 or more shorten to one decimal, rounded down ("1.2k", "12.3k", "1.5M"). */
export function formatShortCount(value: number, locale?: string): string {
  if (!Number.isFinite(value) || value < 1000) return String(Math.max(0, Math.trunc(value)));
  const [scaled, unit] =
    value < 1_000_000
      ? [Math.floor(value / 100) / 10, "k"]
      : [Math.floor(value / 100_000) / 10, "M"];
  return `${scaled.toLocaleString(locale ?? "en-US", { minimumFractionDigits: 1, maximumFractionDigits: 1 })}${unit}`;
}
