// FILE: settingsOverview.logic.ts
// Purpose: The figures on Settings › Overview, read from the same sources as the pages
//          they open: agents on, off and not installed, and the usage windows with the
//          least left across accounts.
// Layer: Settings logic
// Exports: summarizeOverviewAgents, selectLowestUsageRows, OverviewAgentsSummary,
//          OverviewUsageRow

import type {
  ProviderKind,
  ServerProviderStatus,
  ServerProviderUsageSnapshot,
} from "@spacevibe/contracts";

import type { RailUsageAccount } from "~/components/AppRailUsage.logic";
import { resolveProviderUsageSummary } from "~/hooks/useProviderUsageSummary";
import { t } from "~/i18n";
import {
  deriveProviderUsageDisplayRows,
  selectPrimaryProviderUsageDisplayRow,
  type ProviderUsageDisplayRow,
} from "~/lib/providerUsageDisplay";

export interface OverviewAgentsSummary {
  readonly on: readonly ProviderKind[];
  readonly off: readonly ProviderKind[];
  readonly notInstalled: readonly ProviderKind[];
}

/**
 * Agents in the user's order: off when turned off, not installed when the CLI check found
 * none, on otherwise (including while the check is still running).
 */
export function summarizeOverviewAgents(input: {
  readonly providers: ReadonlyArray<ProviderKind>;
  readonly disabledProviders: ReadonlyArray<ProviderKind>;
  readonly statusByProvider: ReadonlyMap<ProviderKind, ServerProviderStatus>;
}): OverviewAgentsSummary {
  const disabled = new Set(input.disabledProviders);
  const on: ProviderKind[] = [];
  const off: ProviderKind[] = [];
  const notInstalled: ProviderKind[] = [];
  for (const provider of input.providers) {
    if (disabled.has(provider)) off.push(provider);
    else if (input.statusByProvider.get(provider)?.installed === false) notInstalled.push(provider);
    else on.push(provider);
  }
  return { on, off, notInstalled };
}

export interface OverviewUsageRow {
  readonly key: string;
  /** The account as the sidebar usage rings name it ("Claude Personal"). */
  readonly label: string;
  readonly row: ProviderUsageDisplayRow;
}

/**
 * Each account's window with the least left, lowest first. An account-scoped snapshot reads
 * only the live batch, exactly as Settings › Usage and the sidebar rings do, so the three
 * places show one number.
 */
export function selectLowestUsageRows(
  accounts: ReadonlyArray<RailUsageAccount>,
  snapshots: ReadonlyArray<ServerProviderUsageSnapshot>,
  translate: typeof t = t,
  limit = 3,
): OverviewUsageRow[] {
  return accounts
    .flatMap((account) => {
      const snapshot = snapshots.find(
        (entry) =>
          entry.provider === account.instance.driver &&
          (entry.instanceId ?? entry.provider) === account.instance.instanceId,
      );
      if (!snapshot) return [];
      const summary = resolveProviderUsageSummary({
        provider: account.instance.driver,
        accountRateLimits: [],
        authoritativeLiveSnapshot: snapshot,
      });
      const row = selectPrimaryProviderUsageDisplayRow(
        deriveProviderUsageDisplayRows(summary.rateLimits, translate),
      );
      return row ? [{ key: String(account.instance.instanceId), label: account.label, row }] : [];
    })
    .toSorted((left, right) => left.row.remainingPercent - right.row.remainingPercent)
    .slice(0, limit);
}
