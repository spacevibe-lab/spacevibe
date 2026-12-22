import { localizedProviderUsageNeedsAuthDetail } from "~/lib/providerUsageDisplay";
// FILE: ProviderUsageSettingsPanel.tsx
// Purpose: Settings → Usage display options (sidebar rings, popovers), and the usage card of
// one account that its detail view shows.

import {
  DEFAULT_SERVER_SETTINGS_VIEW,
  type ServerProviderUsageSnapshot,
} from "@spacevibe/contracts";
import { deriveProviderInstances } from "@spacevibe/shared/providerInstances";
import { providerUsageDisplayName } from "@spacevibe/shared/providerUsage";
import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";

import { useAppSettings, type RailUsageWindow } from "~/appSettings";
import {
  MAX_RAIL_USAGE_ACCOUNTS,
  getRailUsageAccounts,
  resolveRailUsageAccounts,
  toggleRailUsageAccount,
} from "~/components/AppRailUsage.logic";
import { ProviderAccountAvatar } from "~/components/ProviderAccountMark";
import { ProviderIcon } from "~/components/ProviderIcon";
import { ProviderUsageLimitRows } from "~/components/ProviderUsageLimitRows";
import { ProviderUsageLineList } from "~/components/ProviderUsageLineList";
import { ProviderUsageResetCredits } from "~/components/ProviderUsageResetCredits";
import {
  SettingsCard,
  SettingsListRow,
  SettingsSection,
} from "~/components/settings/SettingsPanelPrimitives";
import { SettingsSegmentedControl } from "~/components/settings/SettingControls";
import { Switch } from "~/components/ui/switch";
import { useProviderUsageSummary } from "~/hooks/useProviderUsageSummary";
import { readWorkspaceFrame } from "~/lib/hosts/workspaceFrame";
import { TriangleAlertIcon } from "~/lib/icons";
import { deriveProviderUsageDisplayRows } from "~/lib/providerUsageDisplay";
import { serverSettingsQueryOptions } from "~/lib/serverReactQuery";
import { cn } from "~/lib/utils";
import {
  ACCOUNT_STATUS_DOT_CLASS_NAME,
  SETTINGS_CARD_ROW_TITLE_CLASS_NAME,
} from "~/settingsPanelStyles";
import type { ProviderAccountStatusTone } from "~/lib/providerSetupStatus";
import { t, useTranslation } from "~/i18n";

const RAIL_USAGE_WINDOW_OPTIONS = [
  { value: "both", label: "settings:both" },
  { value: "fiveHour", label: "common:5h" },
  { value: "weekly", label: "common:schedule_weekly" },
] as const satisfies ReadonlyArray<{ value: RailUsageWindow; label: string }>;

interface UsageStatus {
  label: string;
  /** Dot colour; none for a state that needs nothing from the user (no grey dot). */
  tone: ProviderAccountStatusTone | null;
}

function usageStatus(status: ServerProviderUsageSnapshot["status"]): UsageStatus | null {
  switch (status) {
    case "needs-auth":
      return { label: t("settings:providerUsage_needsAuth"), tone: "warning" };
    case "unsupported":
      return { label: t("chat:providerUsage_unsupported"), tone: null };
    case "error":
      return { label: t("chat:providerModelPicker_unavailable"), tone: "error" };
    default:
      return null;
  }
}

/**
 * The account a usage card names under the agent: another account by its name; the
 * default account only by a name the user gave it, else "Default account" once the
 * snapshot names its instance. Shared by the Usage page and an account's detail view.
 */
export function providerUsageAccountLabel(
  snapshot: Pick<ServerProviderUsageSnapshot, "provider" | "instanceId">,
  account: {
    /** The account's resolved name. */
    readonly label: string | undefined;
    /** The name the user saved for it, if any. */
    readonly customName: string | undefined;
  },
  translate: typeof t = t,
): string | null {
  const instanceId = snapshot.instanceId ?? snapshot.provider;
  if (instanceId !== snapshot.provider) return account.label ?? instanceId;
  return (
    account.customName?.trim() || (snapshot.instanceId ? translate("common:defaultAccount") : null)
  );
}

export function ProviderUsageCard({
  snapshot,
  accountLabel,
}: {
  snapshot: ServerProviderUsageSnapshot;
  accountLabel: string | null;
}) {
  const { t } = useTranslation();

  const provider = snapshot.provider;
  const status = snapshot.status ?? "ok";
  const usageSummary = useProviderUsageSummary({
    provider,
    instanceId: snapshot.instanceId ?? provider,
    providerSnapshot: snapshot,
  });
  const meterRows = deriveProviderUsageDisplayRows(usageSummary.rateLimits, t);
  const usageLines = usageSummary.usageLines;
  const resetCredits = provider === "codex" ? snapshot.resetCredits : undefined;
  const hasResetCredits = Boolean(resetCredits && resetCredits.availableCount > 0);
  const hasUsage = meterRows.length > 0 || usageLines.length > 0 || hasResetCredits;
  const statusInfo = status === "ok" ? null : usageStatus(snapshot.status);

  return (
    <SettingsCard divided={false}>
      {/* Same head as an agent card: logo, name, then who is signed in under it. */}
      <div className="space-y-3 p-3">
        <div className="flex items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-2.5">
            <ProviderIcon provider={provider} className="size-5 shrink-0" />
            <div className="flex min-w-0 flex-col">
              <span className={cn(SETTINGS_CARD_ROW_TITLE_CLASS_NAME, "truncate")}>
                {providerUsageDisplayName(provider)}
              </span>
              {accountLabel ? (
                <span className="truncate text-ui-sm text-muted-foreground" title={accountLabel}>
                  {accountLabel}
                </span>
              ) : null}
            </div>
          </div>
          {status === "ok" && snapshot.planName ? (
            <span className="shrink-0 text-ui-sm text-muted-foreground">{snapshot.planName}</span>
          ) : statusInfo ? (
            <span className="flex shrink-0 items-center gap-1.5 text-ui-sm text-muted-foreground">
              {statusInfo.tone ? (
                <span
                  aria-hidden
                  className={cn(
                    "size-1.5 shrink-0 rounded-full",
                    ACCOUNT_STATUS_DOT_CLASS_NAME[statusInfo.tone],
                  )}
                />
              ) : null}
              {statusInfo.label}
            </span>
          ) : null}
        </div>

        {status === "ok" && hasUsage ? (
          <>
            {usageSummary.usageNotice ? (
              <p className="flex items-start gap-1.5 text-ui leading-relaxed text-amber-600 dark:text-amber-300/90">
                <TriangleAlertIcon className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
                <span>{usageSummary.usageNotice}</span>
              </p>
            ) : null}
            {meterRows.length > 0 ? (
              <ProviderUsageLimitRows rows={meterRows} surface="settings" />
            ) : null}
            {hasResetCredits && resetCredits ? (
              <ProviderUsageResetCredits resetCredits={resetCredits} />
            ) : null}
            {usageLines.length > 0 ? (
              <ProviderUsageLineList
                className={cn((meterRows.length > 0 || hasResetCredits) && "pt-3")}
                lines={usageLines}
                surface="settings"
              />
            ) : null}
          </>
        ) : (
          <p className="text-ui leading-relaxed text-muted-foreground">
            {status === "ok"
              ? t("settings:noUsageDataReportedYet")
              : (snapshot.detail ?? localizedProviderUsageNeedsAuthDetail(provider, t))}
          </p>
        )}
      </div>
    </SettingsCard>
  );
}

export function ProviderUsageSettingsPanel() {
  const { t } = useTranslation();

  const { settings, updateSettings } = useAppSettings();
  const serverSettingsQuery = useQuery(serverSettingsQueryOptions());
  const providerInstances = useMemo(
    () =>
      new Map(
        deriveProviderInstances(serverSettingsQuery.data ?? DEFAULT_SERVER_SETTINGS_VIEW).map(
          (instance) => [instance.instanceId, instance],
        ),
      ),
    [serverSettingsQuery.data],
  );
  const railUsageAccounts = getRailUsageAccounts(
    [...providerInstances.values()],
    settings.disabledProviders,
    t,
  );
  // Disabled accounts keep their saved choice; only deleted accounts are discarded.
  const savedRailUsageInstanceIds = (
    settings.railUsageInstanceIds ?? settings.railUsageProviders
  ).filter((instanceId) => providerInstances.has(instanceId));
  const railUsageInstanceIds = resolveRailUsageAccounts(
    settings.railUsageInstanceIds ?? settings.railUsageProviders,
    railUsageAccounts,
  ).map((account) => account.instance.instanceId);
  const railUsageFull = railUsageInstanceIds.length >= MAX_RAIL_USAGE_ACCOUNTS;
  const appUsageSettings = (
    <>
      <SettingsSection
        translateTitle={false}
        title={t("settings:sidebarUsageAccountLimit", { count: MAX_RAIL_USAGE_ACCOUNTS })}
        divided={false}
      >
        {railUsageAccounts.map(({ instance, label }) => {
          const checked = railUsageInstanceIds.includes(instance.instanceId);
          return (
            <SettingsListRow
              key={instance.instanceId}
              title={
                <span className="flex items-center gap-2">
                  <ProviderAccountAvatar
                    provider={instance.driver}
                    accentColor={instance.raw.accentColor}
                    className="size-6"
                  />
                  <span className="truncate">{label}</span>
                </span>
              }
              actions={
                <Switch
                  checked={checked}
                  disabled={serverSettingsQuery.isPending || (!checked && railUsageFull)}
                  onCheckedChange={(next) =>
                    updateSettings({
                      railUsageInstanceIds: toggleRailUsageAccount(
                        savedRailUsageInstanceIds,
                        instance.instanceId,
                        Boolean(next),
                        railUsageAccounts,
                      ),
                    })
                  }
                  aria-label={t("settings:showUsageAtTheBottomOfTheSidebar", {
                    value0: label,
                  })}
                />
              }
            />
          );
        })}
        <SettingsListRow
          title={t("settings:ring")}
          description={t("settings:showBothLimitsAsTwoRingsOrASingle")}
          actions={
            <SettingsSegmentedControl
              value={settings.railUsageWindow}
              onValueChange={(value) => updateSettings({ railUsageWindow: value })}
              ariaLabel={t("settings:sidebarUsageRing")}
              options={RAIL_USAGE_WINDOW_OPTIONS.map((option) => ({
                value: option.value,
                label: t(option.label),
              }))}
            />
          }
        />
      </SettingsSection>
      <SettingsSection title="settings:usagePopovers" divided={false}>
        <SettingsListRow
          title={t("settings:showDetailsByDefault")}
          description={t("settings:openTheDetailsBelowTheLimitsWhenOffThey")}
          actions={
            <Switch
              checked={settings.usageDetailsDefaultOpen}
              onCheckedChange={(next) => updateSettings({ usageDetailsDefaultOpen: Boolean(next) })}
              aria-label={t("settings:showUsageDetailsByDefaultInUsagePopovers")}
            />
          }
        />
        {!settings.disabledProviders.includes("codex") ? (
          <SettingsListRow
            title={t("common:bankedResets")}
            description={t("settings:includeCodexBankedResetsInTheDetails")}
            actions={
              <Switch
                checked={settings.usagePopoverShowResetCredits}
                onCheckedChange={(next) =>
                  updateSettings({ usagePopoverShowResetCredits: Boolean(next) })
                }
                aria-label={t("settings:showBankedResetsInUsagePopovers")}
              />
            }
          />
        ) : null}
        <SettingsListRow
          title={t("settings:creditsAndTokenTotals")}
          description={t("settings:includeCreditBalancesAndRecentTokenTotals24h7d")}
          actions={
            <Switch
              checked={settings.usagePopoverShowUsageLines}
              onCheckedChange={(next) =>
                updateSettings({ usagePopoverShowUsageLines: Boolean(next) })
              }
              aria-label={t("settings:showCreditsAndTokenTotalsInUsagePopovers")}
            />
          }
        />
      </SettingsSection>
    </>
  );

  // Presentation preferences belong to the controlling app, not the selected host.
  return readWorkspaceFrame() ? null : appUsageSettings;
}
