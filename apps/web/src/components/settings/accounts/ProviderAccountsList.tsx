// FILE: ProviderAccountsList.tsx
// Purpose: One agent's card on the Accounts page: every account with its status,
//          identity, usage, and enable switch, plus Import directory and Add account.
// Layer: Settings UI
// Exports: ProviderAccountsList, ProviderInstanceStatusLine

import {
  PROVIDER_DISPLAY_NAMES,
  type ProviderKind,
  type ServerProviderStatus,
  type ServerProviderUsageSnapshot,
} from "@spacevibe/contracts";

import {
  getProviderInstanceOptions,
  type AppSettings,
  type ProviderInstanceOption,
} from "~/appSettings";
import { useTranslation } from "~/i18n";
import { ChevronRightIcon, FolderOpenIcon, PlusIcon } from "~/lib/icons";
import type { ProviderAccountStatusSummary } from "~/lib/providerSetupStatus";
import type { ProviderUsageDisplayRow } from "~/lib/providerUsageDisplay";
import { rateLimitWindowDisplayLabel } from "~/lib/rateLimits";
import { cn } from "~/lib/utils";
import { providerAccountAnchorId, providerAccountsSectionId } from "~/settingsNavigation";
import {
  SETTINGS_CARD_CLASS_NAME,
  SETTINGS_STACKED_ROWS_DIVIDER_CLASS_NAME,
} from "~/settingsPanelStyles";

import { ProviderAccountAvatar } from "../../ProviderAccountMark";
import { Button } from "../../ui/button";
import { IconButton } from "../../ui/icon-button";
import { StatusChip } from "../../ui/status-chip";
import { Switch } from "../../ui/switch";
import { SettingsListRow, SettingsSectionShell } from "../SettingsPanelPrimitives";
import {
  ACCOUNT_STATUS_DOT_CLASS_NAME,
  DefaultAccountBadge,
  providerInstanceUpdater,
  useProviderAccountSignIn,
} from "./providerAccountShared";
import { providerAccountRowModel } from "./providerAccountRowModel";
import { useProviderAccountActions } from "./useProviderAccountActions";

export function ProviderAccountsList(props: {
  provider: ProviderKind;
  providerStatusByInstance: ReadonlyMap<string, ServerProviderStatus>;
  /** Usage snapshots by account, fetched once for the whole Accounts page. */
  usageByInstance: ReadonlyMap<string, ServerProviderUsageSnapshot>;
  settings: AppSettings;
  updateSettings: (patch: Partial<AppSettings>) => void;
  updateSettingsAndWait: (patch: Partial<AppSettings>) => Promise<void>;
  /** Opens an account's detail view. */
  onOpenAccount: (instanceId: string) => void;
}) {
  const { t } = useTranslation();

  const provider = props.provider;
  const providerLabel = PROVIDER_DISPLAY_NAMES[provider];
  const allAccounts = getProviderInstanceOptions(props.settings);
  // Default first, then the provider's other accounts by name.
  const accounts = allAccounts.filter((account) => account.provider === provider);
  const { startSignIn, startingSignIn, signInDialog } = useProviderAccountSignIn(
    props.updateSettingsAndWait,
  );
  const updateInstance = providerInstanceUpdater(props.settings, props.updateSettings);
  const {
    openAddAccount,
    importDirectory,
    canImportDirectory,
    importDirectoryTitle,
    addAccountDialog,
  } = useProviderAccountActions({
    settings: props.settings,
    updateSettings: props.updateSettings,
    startSignIn,
  });

  const renderListRow = (account: ProviderInstanceOption) => {
    const { instanceId, status, identity, planName, usageRows, needsSignIn } =
      providerAccountRowModel(
        {
          account,
          statusByInstance: props.providerStatusByInstance,
          usageByInstance: props.usageByInstance,
        },
        t,
      );
    return (
      <div
        key={instanceId}
        id={providerAccountAnchorId(instanceId)}
        role="listitem"
        className={cn("scroll-mt-24", !account.enabled && "opacity-60")}
      >
        <SettingsListRow
          leading={<ProviderAccountAvatar provider={provider} accentColor={account.accentColor} />}
          title={
            <button
              type="button"
              aria-label={t("settings:select", { value0: account.label })}
              className="flex min-w-0 cursor-pointer items-center gap-2 rounded-sm text-left outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--color-border-focus)]"
              onClick={() => props.onOpenAccount(instanceId)}
            >
              <span className="truncate">{account.label}</span>
              {account.isDefault && accounts.length > 1 ? <DefaultAccountBadge /> : null}
            </button>
          }
          description={
            <span className="flex min-w-0 flex-col gap-0.5 text-ui-sm">
              <ProviderInstanceStatusLine status={status} />
              {identity || planName ? (
                <span className="truncate">{[identity, planName].filter(Boolean).join(" · ")}</span>
              ) : null}
              {usageRows.length > 0 ? <ProviderAccountUsageSummary rows={usageRows} /> : null}
            </span>
          }
          actions={
            <>
              {needsSignIn ? (
                <Button
                  type="button"
                  size="xs"
                  variant="outline"
                  disabled={startingSignIn}
                  aria-label={t("settings:signInTo2", { value0: account.label })}
                  onClick={() => void startSignIn(account)}
                >
                  {t("chat:providerModelPicker_signIn")}
                </Button>
              ) : null}
              <Switch
                checked={account.enabled}
                onCheckedChange={(enabled) =>
                  updateInstance(account.instanceId, { enabled: Boolean(enabled) })
                }
                aria-label={t("workspace:enable", { value0: account.label })}
              />
              <IconButton
                label={t("settings:accounts_openAccount", { value0: account.label })}
                onClick={() => props.onOpenAccount(instanceId)}
              >
                <ChevronRightIcon className="size-4" />
              </IconButton>
            </>
          }
        />
      </div>
    );
  };

  return (
    <SettingsSectionShell
      id={providerAccountsSectionId(provider)}
      title={providerLabel}
      translateTitle={false}
      action={
        <div className="flex shrink-0 items-center gap-2">
          <Button
            type="button"
            size="xs"
            variant="ghost"
            onClick={() => void importDirectory(provider)}
            disabled={!canImportDirectory}
            title={importDirectoryTitle(provider)}
          >
            <FolderOpenIcon className="size-3.5" />
            {t("settings:importDirectory")}
          </Button>
          <Button
            type="button"
            size="xs"
            variant="outline"
            onClick={() => openAddAccount(provider)}
          >
            <PlusIcon className="size-3.5" />
            {t("settings:addAccount")}
          </Button>
        </div>
      }
    >
      <div
        role="list"
        aria-label={t("settings:accounts2", { value0: providerLabel })}
        className={cn(SETTINGS_CARD_CLASS_NAME, SETTINGS_STACKED_ROWS_DIVIDER_CLASS_NAME)}
      >
        {accounts.map(renderListRow)}
      </div>

      {signInDialog}
      {addAccountDialog}
    </SettingsSectionShell>
  );
}

// "5h 58% left · Weekly 39% left": the account's limits at a glance, from the same rows
// the Usage page draws as meters.
function ProviderAccountUsageSummary({ rows }: { rows: ReadonlyArray<ProviderUsageDisplayRow> }) {
  const { t } = useTranslation();
  return (
    <span className="block truncate tabular-nums">
      {rows
        .map((row) =>
          t("settings:accounts_usageSummary", {
            window: rateLimitWindowDisplayLabel(row.label, t),
            percent: row.leftText,
          }),
        )
        .join(" · ")}
    </span>
  );
}

/** An account's status as a coloured dot and its headline. */
export function ProviderInstanceStatusLine(props: { status: ProviderAccountStatusSummary }) {
  return (
    <StatusChip
      className="text-ui-xs text-muted-foreground"
      dotClassName={ACCOUNT_STATUS_DOT_CLASS_NAME[props.status.tone]}
    >
      <span className="truncate">{props.status.headline}</span>
    </StatusChip>
  );
}
