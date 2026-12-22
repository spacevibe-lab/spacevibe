// FILE: UsagePage.tsx
// Purpose: The Usage page in the main column: the line naming the account closest to a
//          limit, Limits, then the period view.
// Layer: Web UI
// Exports: UsagePage

import { DEFAULT_SERVER_SETTINGS_VIEW } from "@spacevibe/contracts";
import { deriveProviderInstances } from "@spacevibe/shared/providerInstances";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { getProviderInstanceOptions, useAppSettings } from "~/appSettings";
import { getRailUsageAccounts } from "~/components/AppRailUsage.logic";
import { useProviderAccountSignIn } from "~/components/settings/accounts/providerAccountShared";
import { Button } from "~/components/ui/button";
import { useProviderStatusesForLocalConfig } from "~/hooks/useProviderStatusesForLocalConfig";
import { RefreshCwIcon } from "~/lib/icons";
import { providerStatusesByInstance } from "~/lib/providerAvailability";
import { rateLimitWindowDisplayLabel } from "~/lib/rateLimits";
import {
  fetchAllProviderUsage,
  serverAllProviderUsageQueryOptions,
  serverQueryKeys,
  serverSettingsQueryOptions,
  setProviderUsageQueryData,
} from "~/lib/serverReactQuery";
import { cn } from "~/lib/utils";
import { useTranslation } from "~/i18n";

import { RouteInsetSurface } from "../RouteInsetSurface";
import { RouteSurface, RouteSurfaceHeader } from "../RouteSurface";
import { WorkspaceSurfaceComputerPicker } from "../hosts/ComputerPicker";
import { UsageAnalyticsPanel } from "./UsageAnalyticsPanel";
import { UsageLimits } from "./UsageLimits";
import {
  buildUsageLimitRows,
  selectUsageLimitSnapshots,
  summarizeUsageLimits,
  type UsageLimitsSummary,
} from "./usageLimits.logic";

export function UsagePage() {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const { settings, updateSettingsAndWait } = useAppSettings();
  const serverSettingsQuery = useQuery(serverSettingsQueryOptions());
  const statuses = useProviderStatusesForLocalConfig();
  const usageQuery = useQuery(serverAllProviderUsageQueryOptions());
  const refreshMutation = useMutation({
    mutationFn: () => fetchAllProviderUsage({ forceRefresh: true }),
    // The batch owns account membership: previous snapshots it omits are gone.
    onSuccess: (data) => setProviderUsageQueryData(queryClient, data),
  });
  const { startSignIn, startingSignIn, signInDialog } =
    useProviderAccountSignIn(updateSettingsAndWait);

  const instances = deriveProviderInstances(
    serverSettingsQuery.data ?? DEFAULT_SERVER_SETTINGS_VIEW,
  );
  const accountOptions = getProviderInstanceOptions(settings);
  const labels = new Map(
    getRailUsageAccounts(instances, settings.disabledProviders, t).map(
      (account) => [account.instance.instanceId as string, account.label] as const,
    ),
  );
  const rows = buildUsageLimitRows({
    snapshots: selectUsageLimitSnapshots({
      snapshots: usageQuery.data ?? [],
      disabledProviders: settings.disabledProviders,
      instances: serverSettingsQuery.data ? instances : null,
      statusByInstance: providerStatusesByInstance(statuses),
      accounts: accountOptions,
    }),
    labels,
    translate: t,
  });
  const loading = usageQuery.isPending && !usageQuery.data;
  const failed = usageQuery.isError && !usageQuery.data;
  const refreshing = usageQuery.isFetching || refreshMutation.isPending;
  const refresh = () => {
    refreshMutation.mutate();
    void queryClient.invalidateQueries({ queryKey: serverQueryKeys.usageAnalyticsRoot() });
  };

  return (
    <RouteInsetSurface>
      <RouteSurface>
        <RouteSurfaceHeader>
          <WorkspaceSurfaceComputerPicker path="/usage" />
          <Button
            variant="ghost"
            size="icon-sm"
            className="ml-auto text-muted-foreground [-webkit-app-region:no-drag]"
            aria-label={t("settings:usagePage_refresh")}
            disabled={refreshing}
            onClick={refresh}
          >
            <RefreshCwIcon className={cn("size-4", refreshing && "animate-spin")} />
          </Button>
        </RouteSurfaceHeader>
        <div className="min-h-0 flex-1 overflow-y-auto">
          <div className="@container/usage mx-auto flex w-full max-w-[45rem] flex-col gap-6 px-6 pt-10 pb-20">
            <header className="flex flex-col gap-1 px-2">
              <h1 className="text-2xl font-medium tracking-tight text-foreground">
                {t("settings:nav_usage")}
              </h1>
              <SummaryLine
                summary={loading || failed ? undefined : summarizeUsageLimits(rows)}
                loading={loading}
              />
            </header>
            <UsageLimits
              rows={rows}
              loading={loading}
              failed={failed}
              onRetry={refresh}
              signInAccount={(row) =>
                accountOptions.find((account) => account.instanceId === row.instanceId)
              }
              signingIn={startingSignIn}
              onSignIn={(account) => void startSignIn(account)}
            />
            <UsageAnalyticsPanel />
          </div>
        </div>
        {signInDialog}
      </RouteSurface>
    </RouteInsetSurface>
  );
}

/** "Weekly" reads as "weekly limit" mid-sentence; a model's own window keeps its name. */
function windowPhrase(label: string): string {
  return /^(Weekly|Daily|Monthly)$/.test(label) ? label.toLowerCase() : label;
}

function SummaryLine({
  summary,
  loading,
}: {
  summary: UsageLimitsSummary | undefined;
  loading: boolean;
}) {
  const { t } = useTranslation();
  const text = loading
    ? t("settings:usagePage_checking")
    : !summary
      ? null
      : summary.kind === "low"
        ? t("settings:usagePage_lowOne", {
            account: summary.label,
            left: summary.left,
            window: windowPhrase(rateLimitWindowDisplayLabel(summary.window, t)),
          })
        : summary.kind === "several-low"
          ? t("settings:usagePage_lowSeveral", { count: summary.count })
          : summary.kind === "unread"
            ? t("settings:usagePage_unread")
            : summary.kind === "none-reporting"
              ? t("settings:usagePage_noneReporting")
              : t("settings:usagePage_allRoom");
  return text ? <p className="text-ui text-muted-foreground">{text}</p> : null;
}
