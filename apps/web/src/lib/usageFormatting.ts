// FILE: usageFormatting.ts
// Purpose: Pure numeric and display-name formatters for local usage analytics, inbox, and group settings.
// Layer: Web shared utilities.

export function formatCompact(value: number | null | undefined, locale?: string): string {
  if (value === null || value === undefined || !Number.isFinite(value)) {
    return "—";
  }
  const absoluteValue = Math.abs(value);
  if (absoluteValue >= 1_000_000_000) {
    return `${trimTrailingZero(value / 1_000_000_000, locale)}bn`;
  }
  if (absoluteValue >= 1_000_000) {
    return `${trimTrailingZero(value / 1_000_000, locale)}m`;
  }
  if (absoluteValue >= 1_000) {
    return `${trimTrailingZero(value / 1_000, locale)}k`;
  }
  return `${Math.round(value)}`;
}

function trimTrailingZero(value: number, locale: string | undefined): string {
  const rounded = Math.round(value * 10) / 10;
  return new Intl.NumberFormat(locale, { maximumFractionDigits: 1, useGrouping: false }).format(
    rounded,
  );
}

export function formatNumber(value: number | null | undefined, locale?: string): string {
  if (value === null || value === undefined || !Number.isFinite(value)) {
    return "—";
  }
  return new Intl.NumberFormat(locale, { maximumFractionDigits: 0 }).format(value);
}

export function toDisplayName(basename: string): string {
  const cleaned = basename
    .replace(/[._-]+/g, " ")
    .trim()
    .replace(/\s+/g, " ");
  if (!cleaned) {
    return "SpaceVibe";
  }
  return cleaned
    .split(" ")
    .map((part) => (part.length > 0 ? part[0]!.toUpperCase() + part.slice(1) : part))
    .join(" ");
}
