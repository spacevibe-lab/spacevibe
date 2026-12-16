// FILE: useProviderUsageByInstance.ts
// Purpose: Every account's usage snapshot in one fetch, keyed by account, for a settings page
//          that lists accounts. Nothing is fetched (or read) while the caller is off.
// Layer: Settings UI hook
// Exports: useProviderUsageByInstance

import type { ServerProviderUsageSnapshot } from "@spacevibe/contracts";
import { useQuery } from "@tanstack/react-query";
import { useMemo } from "react";

import { serverAllProviderUsageQueryOptions } from "~/lib/serverReactQuery";

export function useProviderUsageByInstance(
  enabled: boolean,
): ReadonlyMap<string, ServerProviderUsageSnapshot> {
  const usageQuery = useQuery(serverAllProviderUsageQueryOptions({ enabled }));
  const data = enabled ? usageQuery.data : undefined;
  return useMemo(
    () =>
      new Map<string, ServerProviderUsageSnapshot>(
        (data ?? []).map((snapshot) => [snapshot.instanceId ?? snapshot.provider, snapshot]),
      ),
    [data],
  );
}
