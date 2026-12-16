// FILE: SettingsOverviewView.tsx
// Purpose: Settings › Overview (`settings-pages` switch): what needs the user now (sign-ins,
//          agent CLI updates) and four cards that open the Agents, Usage, Devices and Storage
//          pages, each with the figure that page leads with.
// Layer: Settings view
// Exports: SettingsOverviewView

import {
  DEFAULT_SERVER_SETTINGS_VIEW,
  type ProviderKind,
  type ServerProviderStatus,
} from "@spacevibe/contracts";
import { deriveProviderInstances } from "@spacevibe/shared/providerInstances";
import { useQuery } from "@tanstack/react-query";
import { useMemo, type ReactNode } from "react";

import type { AppSettings } from "~/appSettings";
import { useProviderStatusesForLocalConfig } from "~/hooks/useProviderStatusesForLocalConfig";
import { useAccount } from "~/hooks/useAccount";
import { useHostConnections, useHosts } from "~/hooks/useHosts";
import { useRemoteHostState } from "~/hooks/useRemoteHostState";
import { useTranslation } from "~/i18n";
import { readExecutionContext } from "~/lib/hosts/executionContext";
import { activeTrustedDevices } from "~/lib/hosts/remoteAccess";
import { ChevronRightIcon } from "~/lib/icons";
import { NamedIcon } from "~/lib/namedIcons";
import { providerStatusInstanceKey } from "~/lib/providerAvailability";
import {
  serverAllProviderUsageQueryOptions,
  serverSettingsQueryOptions,
  serverWorktreesQueryOptions,
} from "~/lib/serverReactQuery";
import { archivedRootThreads } from "~/lib/threadArchive";
import { cn } from "~/lib/utils";
import { isProviderKind } from "~/providerOrdering";
import { isProviderUpdateActive } from "~/providerUpdates";
import { settingsPage, type SettingsPageId } from "~/settingsPages";
import {
  SETTINGS_CARD_CLASS_NAME,
  SETTINGS_CARD_ROW_DESCRIPTION_CLASS_NAME,
} from "~/settingsPanelStyles";
import { useStore } from "~/store";
import { createThreadShellsSelector } from "~/storeSelectors";

import { getRailUsageAccounts } from "../../AppRailUsage.logic";
import { ProviderIcon } from "../../ProviderIcon";
import { Button } from "../../ui/button";
import { UsageProgressTrack } from "../../UsageProgressTrack";
import { useProviderAccountSignIn } from "../accounts/providerAccountShared";
import { controllableOtherComputers } from "../ConnectionsOtherComputers";
import { selectLowestUsageRows, summarizeOverviewAgents } from "../overview/settingsOverview.logic";
import { useSettingsNeedsYou } from "../overview/useSettingsNeedsYou";
import { PROVIDER_VISIBILITY_OPTIONS } from "../providers/providerInstallSettings";
import { ProviderUpdateAction } from "../providers/ProviderUpdateAction";
import {
  formatProviderVersion,
  providerStatusDisplayName,
} from "../providers/providerUpdateLabels";
import { useProviderUpdateRunner } from "../providers/useProviderUpdates";
import { SettingsCard, SettingsListRow, SettingsSectionShell } from "../SettingsPanelPrimitives";
import { providerUsageProgressTrackProps } from "~/lib/providerUsageDisplay";
import { rateLimitWindowDisplayLabel } from "~/lib/rateLimits";

const FIGURE_CLASS_NAME = "text-ui-lg font-medium text-foreground";

export function SettingsOverviewView(props: {
  settings: AppSettings;
  updateSettingsAndWait: (patch: Partial<AppSettings>) => Promise<void>;
  onOpenPage: (page: SettingsPageId) => void;
}) {
  const { t } = useTranslation();
  const remoteConnections =
    readExecutionContext()?.controller.capabilities.remoteConnections === true;

  return (
    <div>
      <NeedsYouSection updateSettingsAndWait={props.updateSettingsAndWait} />
      <SettingsSectionShell title="settings:overview_atAGlance">
        <div className="@container">
          <div className="grid grid-cols-1 gap-3 @[560px]:grid-cols-2">
            <OverviewCard page="agents" onOpenPage={props.onOpenPage}>
              <AgentsFigures settings={props.settings} />
            </OverviewCard>
            <OverviewCard page="usage" onOpenPage={props.onOpenPage}>
              <UsageFigures settings={props.settings} />
            </OverviewCard>
            <OverviewCard page="devices" onOpenPage={props.onOpenPage}>
              {remoteConnections ? (
                <DevicesFigures />
              ) : (
                <span className={SETTINGS_CARD_ROW_DESCRIPTION_CLASS_NAME}>
                  {t("settings:overview_devicesUnavailable")}
                </span>
              )}
            </OverviewCard>
            <OverviewCard page="storage" onOpenPage={props.onOpenPage}>
              <StorageFigures />
            </OverviewCard>
          </div>
        </div>
      </SettingsSectionShell>
    </div>
  );
}

function NeedsYouSection(props: {
  updateSettingsAndWait: (patch: Partial<AppSettings>) => Promise<void>;
}) {
  const { t } = useTranslation();
  const items = useSettingsNeedsYou();
  const { startSignIn, startingSignIn, signInDialog } = useProviderAccountSignIn(
    props.updateSettingsAndWait,
  );
  const { updatingProviders, runProviderUpdate } = useProviderUpdateRunner();

  return (
    <SettingsSectionShell title="settings:overview_needsYou">
      <SettingsCard divided={false}>
        {items.length === 0 ? (
          <SettingsListRow
            title={
              <span className="font-normal text-muted-foreground">
                {t("settings:overview_nothingNeedsYou")}
              </span>
            }
          />
        ) : (
          items.map((item) =>
            item.kind === "sign-in" ? (
              <SettingsListRow
                key={item.key}
                leading={<ProviderIcon provider={item.account.provider} className="size-5" />}
                title={t("settings:overview_signInTitle", { name: item.account.label })}
                description={t("settings:overview_signInDetail")}
                actions={
                  <Button
                    type="button"
                    variant="secondary"
                    disabled={startingSignIn}
                    aria-label={t("settings:signInTo2", { value0: item.account.label })}
                    onClick={() => void startSignIn(item.account)}
                  >
                    {t("chat:providerModelPicker_signIn")}
                  </Button>
                }
              />
            ) : (
              <UpdateRow
                key={item.key}
                status={item.status}
                active={
                  isProviderUpdateActive(item.status) ||
                  updatingProviders.has(providerStatusInstanceKey(item.status))
                }
                onUpdate={(provider, instanceId) => void runProviderUpdate(provider, instanceId)}
              />
            ),
          )
        )}
      </SettingsCard>
      {signInDialog}
    </SettingsSectionShell>
  );
}

function UpdateRow(props: {
  status: ServerProviderStatus;
  active: boolean;
  onUpdate: Parameters<typeof ProviderUpdateAction>[0]["onUpdate"];
}) {
  const { t } = useTranslation();
  const driver = props.status.driver ?? props.status.provider;
  const advisory = props.status.versionAdvisory;
  const latest = formatProviderVersion(advisory?.latestVersion);
  const current = formatProviderVersion(advisory?.currentVersion ?? props.status.version);
  return (
    <SettingsListRow
      leading={
        isProviderKind(driver) ? <ProviderIcon provider={driver} className="size-5" /> : null
      }
      title={t("settings:overview_updateTitle", {
        name: providerStatusDisplayName(props.status),
        version: latest ?? "",
      })}
      description={current ? t("settings:overview_updateDetail", { version: current }) : null}
      actions={
        advisory?.canUpdate ? (
          <ProviderUpdateAction
            providerStatus={props.status}
            active={props.active}
            disabled={props.active}
            size="default"
            variant="secondary"
            onUpdate={props.onUpdate}
          />
        ) : (
          <span className="text-ui-sm text-muted-foreground">
            {t("settings:providerUpdates_manualUpdate")}
          </span>
        )
      }
    />
  );
}

/** A whole-card link to one page: its icon and name, a chevron, then the page's figures. */
function OverviewCard(props: {
  page: SettingsPageId;
  onOpenPage: (page: SettingsPageId) => void;
  children: ReactNode;
}) {
  const { t } = useTranslation();
  const page = settingsPage(props.page);
  return (
    <button
      type="button"
      className={cn(
        SETTINGS_CARD_CLASS_NAME,
        "flex min-w-0 cursor-pointer flex-col gap-3 p-4 text-left outline-hidden transition-colors",
        "hover:bg-[var(--color-row-hover)] focus-visible:ring-2 focus-visible:ring-[color:var(--color-border-focus)]",
      )}
      onClick={() => props.onOpenPage(props.page)}
    >
      <span className="flex items-center gap-2">
        <NamedIcon name={page.icon} className="text-muted-foreground" />
        <span className="text-ui font-medium text-foreground">{t(page.label)}</span>
        <ChevronRightIcon className="ml-auto size-4 text-muted-foreground" aria-hidden />
      </span>
      <span className="flex min-w-0 flex-col gap-1">{props.children}</span>
    </button>
  );
}

function AgentsFigures(props: { settings: AppSettings }) {
  const { t } = useTranslation();
  const statuses = useProviderStatusesForLocalConfig();
  const summary = useMemo(() => {
    const statusByProvider = new Map<ProviderKind, ServerProviderStatus>(
      statuses.flatMap((status) => {
        const driver = status.driver ?? status.provider;
        return isProviderKind(driver) && providerStatusInstanceKey(status) === driver
          ? [[driver, status] as const]
          : [];
      }),
    );
    const visible = new Set(PROVIDER_VISIBILITY_OPTIONS.map((option) => option.provider));
    return summarizeOverviewAgents({
      providers: props.settings.providerOrder.filter((provider) => visible.has(provider)),
      disabledProviders: props.settings.disabledProviders,
      statusByProvider,
    });
  }, [props.settings.disabledProviders, props.settings.providerOrder, statuses]);

  const detail = [
    summary.off.length > 0 ? t("settings:overview_agentsOff", { count: summary.off.length }) : null,
    summary.notInstalled.length > 0
      ? t("settings:overview_agentsNotInstalled", { count: summary.notInstalled.length })
      : null,
  ].filter((part): part is string => part !== null);

  return (
    <>
      <span className={FIGURE_CLASS_NAME}>
        {t("settings:overview_agentsOn", { count: summary.on.length })}
      </span>
      <span className="flex flex-wrap items-center gap-2 py-1">
        {summary.on.map((provider) => (
          <ProviderIcon key={provider} provider={provider} className="size-5" />
        ))}
        {summary.off.map((provider) => (
          <ProviderIcon key={provider} provider={provider} className="size-5 opacity-40" />
        ))}
      </span>
      {detail.length > 0 ? (
        <span className={SETTINGS_CARD_ROW_DESCRIPTION_CLASS_NAME}>{detail.join(" · ")}</span>
      ) : null}
    </>
  );
}

function UsageFigures(props: { settings: AppSettings }) {
  const { t } = useTranslation();
  const settingsQuery = useQuery(serverSettingsQueryOptions());
  const accounts = getRailUsageAccounts(
    deriveProviderInstances(settingsQuery.data ?? DEFAULT_SERVER_SETTINGS_VIEW),
    props.settings.disabledProviders,
    t,
  );
  const hasAntigravity = accounts.some(({ instance }) => instance.driver === "antigravity");
  const hasOther = accounts.some(({ instance }) => instance.driver !== "antigravity");
  const otherUsage = useQuery(
    serverAllProviderUsageQueryOptions({ enabled: hasOther, scope: "other" }),
  );
  const antigravityUsage = useQuery(
    serverAllProviderUsageQueryOptions({ enabled: hasAntigravity, scope: "antigravity" }),
  );
  const rows = selectLowestUsageRows(
    accounts,
    [...(otherUsage.data ?? []), ...(antigravityUsage.data ?? [])],
    t,
  );
  // A query that is turned off stays pending, so only an enabled one counts as loading.
  const loading =
    rows.length === 0 &&
    ((hasOther && otherUsage.isPending) || (hasAntigravity && antigravityUsage.isPending));

  if (rows.length === 0) {
    return (
      <span className={SETTINGS_CARD_ROW_DESCRIPTION_CLASS_NAME}>
        {t(loading ? "settings:loadingProviderUsage" : "settings:noUsageDataReportedYet")}
      </span>
    );
  }
  return (
    <>
      <span className="flex flex-col gap-2">
        {rows.map(({ key, label, row }) => {
          // A plain meter: grey, and the warning colour once a quarter or less is left.
          const low = row.remainingTone !== "healthy";
          return (
            <span key={key} className="flex min-w-0 items-center gap-3">
              <span className="min-w-0 flex-1 truncate text-ui text-foreground">
                {label}
                <span className="text-muted-foreground">
                  {" · "}
                  {rateLimitWindowDisplayLabel(row.label, t)}
                </span>
              </span>
              <UsageProgressTrack
                {...providerUsageProgressTrackProps(row)}
                markerPercent={null}
                className="h-1 w-16 shrink-0 bg-foreground/10"
                fillClassName={low ? "bg-warning" : "bg-muted-foreground"}
              />
              <span
                className={cn(
                  "w-16 shrink-0 text-right text-ui-sm tabular-nums",
                  low ? "text-warning" : "text-muted-foreground",
                )}
              >
                {row.leftText}
              </span>
            </span>
          );
        })}
      </span>
      <span className="pt-1 text-ui-sm text-muted-foreground">
        {t("settings:overview_usageCaption")}
      </span>
    </>
  );
}

function DevicesFigures() {
  const { t } = useTranslation();
  // One read for the count; the Devices page keeps polling while it is open.
  const { state, loadError } = useRemoteHostState({ poll: false });
  // Other computers come from the SpaceVibe account, so they are asked for only when signed in.
  const signedIn = useAccount().me !== null;
  const remote = useHosts({ enabled: signedIn });
  const connections = useHostConnections({ enabled: signedIn });
  const othersLoading =
    signedIn && (remote.hostsQuery.isPending || connections.connectionsQuery.isPending);
  if (loadError !== null) {
    return <span className={SETTINGS_CARD_ROW_DESCRIPTION_CLASS_NAME}>{loadError}</span>;
  }
  if (state === null || othersLoading) {
    return (
      <span className={SETTINGS_CARD_ROW_DESCRIPTION_CLASS_NAME}>
        {t("settings:overview_devicesLoading")}
      </span>
    );
  }
  const paired = activeTrustedDevices(state).length;
  const others = signedIn ? controllableOtherComputers(remote, connections).length : 0;
  const detail = [
    paired > 0 ? t("settings:overview_devicesPaired", { count: paired }) : null,
    others > 0 ? t("settings:overview_otherComputers", { count: others }) : null,
  ].filter((part): part is string => part !== null);

  return (
    <>
      <span className={FIGURE_CLASS_NAME}>
        {t("settings:overview_devices", { count: paired + others })}
      </span>
      <span className={SETTINGS_CARD_ROW_DESCRIPTION_CLASS_NAME}>
        {detail.length > 0 ? detail.join(" · ") : t("settings:overview_noDevices")}
      </span>
    </>
  );
}

function StorageFigures() {
  const { t } = useTranslation();
  const worktreesQuery = useQuery(serverWorktreesQueryOptions());
  const threadShells = useStore(useMemo(() => createThreadShellsSelector(), []));
  const archived = useMemo(() => archivedRootThreads(threadShells).length, [threadShells]);
  return (
    <>
      <span className={FIGURE_CLASS_NAME}>
        {worktreesQuery.data
          ? t("settings:overview_worktrees", { count: worktreesQuery.data.worktrees.length })
          : t(
              worktreesQuery.isError
                ? "settings:unableToLoadWorktrees"
                : "settings:loadingManagedWorktrees",
            )}
      </span>
      <span className={SETTINGS_CARD_ROW_DESCRIPTION_CLASS_NAME}>
        {t("settings:overview_archivedThreads", { count: archived })}
      </span>
    </>
  );
}
