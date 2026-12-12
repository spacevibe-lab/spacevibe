import type { ProviderKind, ServerProviderStatus } from "@spacevibe/contracts";
import { useQuery } from "@tanstack/react-query";
import { useMemo, useState } from "react";

import { getCustomBinaryPathForProvider, useAppSettings } from "~/appSettings";
import {
  findProviderStatus,
  normalizeProviderStatusForLocalConfig,
  providerStatusInstanceKey,
} from "~/lib/providerAvailability";
import { serverConfigQueryOptions } from "~/lib/serverReactQuery";
import { isProviderKind } from "~/providerOrdering";
import { VISIBLE_PROVIDER_DESCRIPTORS } from "../betaFeatures";
import { classifyProviderSetup, type ProviderSetupState } from "./logic";
import type { ProviderDetection } from "./useProviderDetection";

const EMPTY_STATUSES: readonly ServerProviderStatus[] = [];

export interface ProviderSetupRow {
  readonly descriptor: (typeof VISIBLE_PROVIDER_DESCRIPTORS)[number];
  readonly status: ServerProviderStatus | null;
  readonly state: ProviderSetupState;
}

export interface ProviderSetup {
  readonly rows: readonly ProviderSetupRow[];
}

/**
 * Detection statuses with custom-binary overrides applied but *without* the disabled flag:
 * the server reports a disabled provider as unavailable, so its last enabled status stands
 * in. The agents step must keep showing "installed" for a provider the user turned off
 * in Settings, otherwise the card appears to lose its CLI.
 */
function useDetectedProviderStatuses(): readonly ServerProviderStatus[] {
  const { settings } = useAppSettings();
  const serverConfigQuery = useQuery(serverConfigQueryOptions());
  const providers = serverConfigQuery.data?.providers ?? EMPTY_STATUSES;
  // Settings switches control the default instances. Filter before caching so a
  // custom instance of the same driver cannot replace the default's status.
  const defaultProviders = useMemo(
    () =>
      providers.flatMap((status) => {
        const provider = status.driver ?? status.provider;
        return isProviderKind(provider) && providerStatusInstanceKey(status) === provider
          ? [{ provider, status }]
          : [];
      }),
    [providers],
  );
  const [lastEnabled, setLastEnabled] = useState<ReadonlyMap<ProviderKind, ServerProviderStatus>>(
    () => new Map(),
  );
  // Remembered during render (not in an effect) so a disabled provider never paints
  // without its last enabled status. Converges: once merged, every entry matches.
  const enabledProviders = defaultProviders.filter(({ status }) => status.enabled !== false);
  if (!enabledProviders.every(({ provider, status }) => lastEnabled.get(provider) === status)) {
    const next = new Map(lastEnabled);
    for (const { provider, status } of enabledProviders) next.set(provider, status);
    setLastEnabled(next);
  }
  return useMemo(
    () =>
      defaultProviders.flatMap(({ provider, status: reported }) => {
        const status =
          reported.enabled === false ? (lastEnabled.get(provider) ?? reported) : reported;
        const normalized = normalizeProviderStatusForLocalConfig({
          provider,
          status,
          customBinaryPath: getCustomBinaryPathForProvider(settings, provider),
        });
        return normalized ? [normalized] : [];
      }),
    [defaultProviders, lastEnabled, settings],
  );
}

export function useProviderSetup(detection: ProviderDetection): ProviderSetup {
  const statuses = useDetectedProviderStatuses();
  // Read-only here: agents are turned on or off in Settings › Providers.
  const { settings } = useAppSettings();
  const disabled = new Set(settings.disabledProviders);
  const rows = VISIBLE_PROVIDER_DESCRIPTORS.map((descriptor) => {
    const status = findProviderStatus(statuses, descriptor.kind);
    const state = classifyProviderSetup({
      status,
      disabled: disabled.has(descriptor.kind),
      detecting: detection.detecting,
      detectionFailed: detection.failed,
    });
    return { descriptor, status, state };
  });
  return { rows };
}
