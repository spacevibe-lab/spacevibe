// FILE: usageLimits.logic.ts
// Purpose: The Usage page's Limits rows: one per account with usage, lowest window first,
//          and the line under the page title that names the account closest to a limit.
// Layer: Web logic
// Exports: selectUsageLimitSnapshots, buildUsageLimitRows, splitLimitColumns,
//          summarizeUsageLimits, UsageLimitRow

import type {
  ProviderInstanceId,
  ProviderKind,
  ServerCodexResetCredits,
  ServerProviderUsageSnapshot,
  ServerProviderStatus,
} from "@spacevibe/contracts";
import type { ResolvedProviderInstance } from "@spacevibe/shared/providerInstances";
import { providerUsageDisplayName } from "@spacevibe/shared/providerUsage";

import type { ProviderInstanceOption } from "~/appSettings";
import { resolveProviderUsageSummary } from "~/hooks/useProviderUsageSummary";
import type { OpenUsageUsageLine } from "~/lib/openUsageRateLimits";
import {
  deriveProviderUsageDisplayRows,
  type ProviderUsageDisplayRow,
} from "~/lib/providerUsageDisplay";
import { isProviderListedOnAccounts } from "~/lib/providerAccountSummary";
import { t } from "~/i18n";

export interface UsageLimitRow {
  readonly instanceId: ProviderInstanceId;
  readonly provider: ProviderKind;
  readonly label: string;
  readonly status: NonNullable<ServerProviderUsageSnapshot["status"]>;
  readonly plan: string | undefined;
  /** Why the account has no usage, as the server reports it. */
  readonly detail: string | undefined;
  readonly notice: string | undefined;
  readonly windows: ReadonlyArray<ProviderUsageDisplayRow>;
  readonly usageLines: ReadonlyArray<OpenUsageUsageLine>;
  readonly resetCredits: ServerCodexResetCredits | undefined;
}

/** The fetched snapshots that get a row: live accounts of enabled agents. */
export function selectUsageLimitSnapshots(input: {
  snapshots: ReadonlyArray<ServerProviderUsageSnapshot>;
  disabledProviders: ReadonlyArray<ProviderKind>;
  /** Null while server settings load: cached usage stays visible until then. */
  instances: ReadonlyArray<ResolvedProviderInstance> | null;
  statusByInstance: ReadonlyMap<string, ServerProviderStatus>;
  accounts: ReadonlyArray<ProviderInstanceOption>;
}): ReadonlyArray<ServerProviderUsageSnapshot> {
  return input.snapshots.filter((snapshot) => {
    if (input.disabledProviders.includes(snapshot.provider)) return false;
    // An agent whose CLI is missing gets no sign-in row, as on the Accounts page.
    if (
      snapshot.status === "needs-auth" &&
      !isProviderListedOnAccounts(snapshot.provider, input.statusByInstance, input.accounts)
    ) {
      return false;
    }
    if (!input.instances) return true;
    const instanceId = snapshot.instanceId ?? snapshot.provider;
    const instance = input.instances.find((entry) => entry.instanceId === instanceId);
    return instance?.enabled === true && instance.driver === snapshot.provider;
  });
}

/** Accounts with windows first, the lowest one on top; accounts without usage go last. */
function sortKey(row: UsageLimitRow): number {
  if (row.status !== "ok") return 1_000;
  if (row.windows.length === 0) return 500;
  return Math.min(...row.windows.map((window) => window.remainingPercent));
}

export function buildUsageLimitRows(input: {
  snapshots: ReadonlyArray<ServerProviderUsageSnapshot>;
  labels: ReadonlyMap<string, string>;
  translate?: typeof t;
}): ReadonlyArray<UsageLimitRow> {
  const translate = input.translate ?? t;
  return input.snapshots
    .map((snapshot): UsageLimitRow => {
      const instanceId = (snapshot.instanceId ?? snapshot.provider) as ProviderInstanceId;
      const status = snapshot.status ?? "ok";
      const summary = resolveProviderUsageSummary({
        provider: snapshot.provider,
        accountRateLimits: [],
        authoritativeLiveSnapshot: snapshot,
      });
      return {
        instanceId,
        provider: snapshot.provider,
        label: input.labels.get(instanceId) ?? providerUsageDisplayName(snapshot.provider),
        status,
        plan: status === "ok" ? snapshot.planName : undefined,
        detail: status === "ok" ? undefined : snapshot.detail,
        notice: summary.usageNotice,
        windows: deriveProviderUsageDisplayRows(summary.rateLimits, translate),
        usageLines: summary.usageLines,
        resetCredits:
          summary.resetCredits && summary.resetCredits.availableCount > 0
            ? summary.resetCredits
            : undefined,
      };
    })
    .toSorted((left, right) => sortKey(left) - sortKey(right));
}

/**
 * How many cards, in reading order, fill the left of two columns so both end near each other.
 * The columns are independent, so a tall card leaves no hole beside a short one.
 */
export function splitLimitColumns(heights: ReadonlyArray<number>): number {
  const total = heights.reduce((sum, height) => sum + height, 0);
  let best = { count: heights.length, tallest: total };
  let left = 0;
  heights.forEach((height, index) => {
    left += height;
    const tallest = Math.max(left, total - left);
    if (tallest <= best.tallest) best = { count: index + 1, tallest };
  });
  return best.count;
}

export type UsageLimitsSummary =
  | { readonly kind: "low"; readonly label: string; readonly window: string; readonly left: string }
  | { readonly kind: "several-low"; readonly count: number }
  | { readonly kind: "unread" }
  | { readonly kind: "none-reporting" }
  | { readonly kind: "all-room" }
  /** No account is low, but not every one has proven room: say nothing. */
  | null;

/** Low means the warning colour: a quarter or less of a window left. */
export function summarizeUsageLimits(rows: ReadonlyArray<UsageLimitRow>): UsageLimitsSummary {
  const low = rows.flatMap((row) => {
    const window = row.windows
      .filter((entry) => entry.remainingTone !== "healthy")
      .toSorted((left, right) => left.remainingPercent - right.remainingPercent)[0];
    return window ? [{ row, window }] : [];
  });
  if (low.length > 1) return { kind: "several-low", count: low.length };
  const only = low[0];
  if (only) {
    return {
      kind: "low",
      label: only.row.label,
      window: only.window.label,
      left: only.window.remainingLabel,
    };
  }
  if (rows.some((row) => row.status === "error")) return { kind: "unread" };
  const windows = rows.flatMap((row) => row.windows);
  if (windows.length === 0) return { kind: "none-reporting" };
  // "Every account" is only true once every one of them was read and has room.
  const unread = rows.some((row) => row.status !== "ok" || row.windows.length === 0);
  const behind = windows.some((window) => window.pace?.status === "behind");
  return unread || behind ? null : { kind: "all-room" };
}
