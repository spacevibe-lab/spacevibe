// FILE: providerAccountRowModel.ts
// Purpose: What one account's row shows, read once from its live status and usage: its
//          status headline, who is signed in, its plan, its usage windows and whether it
//          needs signing in. Shared by the Accounts page list and the Agents page cards.
// Layer: Settings UI logic
// Exports: providerAccountRowModel, ProviderAccountRowModel

import type { ServerProviderStatus, ServerProviderUsageSnapshot } from "@spacevibe/contracts";

import type { ProviderInstanceOption } from "~/appSettings";
import { resolveProviderUsageSummary } from "~/hooks/useProviderUsageSummary";
import { t } from "~/i18n";
import { providerAccountIdentityLabel } from "~/lib/providerInstancePresentation";
import {
  providerAccountNeedsSignIn,
  providerAccountStatusSummary,
  type ProviderAccountStatusSummary,
} from "~/lib/providerSetupStatus";
import {
  deriveProviderUsageDisplayRows,
  type ProviderUsageDisplayRow,
} from "~/lib/providerUsageDisplay";

export interface ProviderAccountRowModel {
  readonly instanceId: string;
  readonly status: ProviderAccountStatusSummary;
  /** The signed-in email or organization, when the CLI reports one. */
  readonly identity: string | null;
  readonly planName: string | undefined;
  /** One row per usage window; empty when usage is missing or not ok. */
  readonly usageRows: ReadonlyArray<ProviderUsageDisplayRow>;
  readonly needsSignIn: boolean;
}

export function providerAccountRowModel(
  input: {
    readonly account: ProviderInstanceOption;
    readonly statusByInstance: ReadonlyMap<string, ServerProviderStatus>;
    readonly usageByInstance: ReadonlyMap<string, ServerProviderUsageSnapshot>;
  },
  translate: typeof t = t,
): ProviderAccountRowModel {
  const { account } = input;
  const instanceId = String(account.instanceId);
  const liveStatus = input.statusByInstance.get(instanceId);
  const usageSnapshot = input.usageByInstance.get(instanceId);
  const usageOk = usageSnapshot !== undefined && (usageSnapshot.status ?? "ok") === "ok";
  return {
    instanceId,
    status: providerAccountStatusSummary(
      { status: liveStatus, enabled: account.enabled, usageSnapshot },
      translate,
    ),
    identity: providerAccountIdentityLabel(liveStatus),
    planName: usageOk ? usageSnapshot.planName : undefined,
    usageRows: usageOk
      ? deriveProviderUsageDisplayRows(
          resolveProviderUsageSummary({
            provider: usageSnapshot.provider,
            accountRateLimits: [],
            authoritativeLiveSnapshot: usageSnapshot,
          }).rateLimits,
          translate,
        )
      : [],
    needsSignIn: providerAccountNeedsSignIn({ status: liveStatus, enabled: account.enabled }),
  };
}
