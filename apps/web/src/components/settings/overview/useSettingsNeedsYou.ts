// FILE: useSettingsNeedsYou.ts
// Purpose: What Settings › Overview lists under "Needs you" and counts in the sidebar:
//          accounts that still need a sign-in, then agent CLIs with an update waiting.
// Layer: Settings hook
// Exports: useSettingsNeedsYou, SettingsNeedsYouItem

import type { ServerProviderStatus } from "@spacevibe/contracts";

import { useAppSettings, type ProviderInstanceOption } from "~/appSettings";
import { useProviderStatusesForLocalConfig } from "~/hooks/useProviderStatusesForLocalConfig";
import { summarizeProviderAccounts } from "~/lib/providerAccountSummary";
import { providerStatusInstanceKey } from "~/lib/providerAvailability";

import { useOutdatedProviderStatuses } from "../providers/useProviderUpdates";

export type SettingsNeedsYouItem =
  | { readonly kind: "sign-in"; readonly key: string; readonly account: ProviderInstanceOption }
  | { readonly kind: "update"; readonly key: string; readonly status: ServerProviderStatus };

export function useSettingsNeedsYou(): readonly SettingsNeedsYouItem[] {
  const { settings } = useAppSettings();
  const statuses = useProviderStatusesForLocalConfig();
  const { outdatedProviderStatuses } = useOutdatedProviderStatuses(settings);
  const { accountsNeedingSignIn } = summarizeProviderAccounts(settings, statuses);
  return [
    ...accountsNeedingSignIn.map((account) => ({
      kind: "sign-in" as const,
      key: `sign-in:${account.instanceId}`,
      account,
    })),
    ...outdatedProviderStatuses.map((status) => ({
      kind: "update" as const,
      key: `update:${providerStatusInstanceKey(status)}`,
      status,
    })),
  ];
}
