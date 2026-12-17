// FILE: ProvidersSettingsPanel.tsx
// Purpose: Settings › Agents. Owns the state behind the Agents page's groups (a card per
//          agent with its accounts inside, the Off and Not installed folds, Agent CLIs)
//          and hands it to AgentsPageSections.
// Layer: Settings panel
// Exports: ProvidersSettingsPanel, ProvidersSettingsPanelProps

import { type ProviderKind, type ServerProviderStatus } from "@spacevibe/contracts";
import { PointerSensor, type DragEndEvent, useSensor, useSensors } from "@dnd-kit/core";
import { arrayMove } from "@dnd-kit/sortable";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import {
  getProviderInstanceOptions,
  type AppSettings,
  type AppSettingsBinding,
  type ProviderInstanceOption,
} from "~/appSettings";
import { setsEqual } from "~/hooks/useStableValue";
import { useProviderStatusesForLocalConfig } from "~/hooks/useProviderStatusesForLocalConfig";
import { useRefreshProviderStatusesNow } from "~/hooks/useProviderStatusRefresh";
import { isProviderListedOnAccounts, isProviderOnAccountsPage } from "~/lib/providerAccountSummary";
import {
  findUsableProviderStatus,
  providerStatusesByInstance,
  providerStatusInstanceKey,
} from "~/lib/providerAvailability";
import {
  hasReconciledServerProviderStatuses,
  serverSettingsQueryOptions,
} from "~/lib/serverReactQuery";
import { isProviderKind, sameProviderOrder } from "~/providerOrdering";

import { useProviderUsageByInstance } from "../accounts/useProviderUsageByInstance";
import { useSettingsRestoreSignal } from "../SettingControls";
import { AgentsPageSections } from "./AgentsPageSections";
import {
  createClosedProviderInstallDisclosureState,
  createProviderCliFieldsResetPatch,
  createProviderInstallDisclosureState,
  isProviderCliFieldsDirty,
  PROVIDER_INSTALL_SETTINGS,
  PROVIDER_VISIBILITY_OPTIONS,
} from "./providerInstallSettings";
import { useOutdatedProviderStatuses, useProviderUpdateRunner } from "./useProviderUpdates";

function setProviderListMembership(
  current: ReadonlyArray<ProviderKind>,
  provider: ProviderKind,
  included: boolean,
): ProviderKind[] {
  const withoutTarget = current.filter((entry) => entry !== provider);
  return included ? [...withoutTarget, provider] : withoutTarget;
}

export type ProvidersSettingsPanelProps = AppSettingsBinding & {
  readonly active: boolean;
  readonly providerTarget?: ProviderKind | null;
  readonly resetEpoch: number;
  readonly updateSettingsAndWait: (patch: Partial<AppSettings>) => Promise<void>;
  /** Opens an account's detail view from its row on an agent card. */
  readonly onOpenAccount: (instanceId: string) => void;
};

export function ProvidersSettingsPanel({
  settings,
  defaults,
  updateSettings,
  updateSettingsAndWait,
  active,
  providerTarget = null,
  resetEpoch,
  onOpenAccount,
}: ProvidersSettingsPanelProps) {
  const queryClient = useQueryClient();
  const localProviderStatuses = useProviderStatusesForLocalConfig();
  const refreshProviderStatuses = useRefreshProviderStatusesNow();
  const [refreshingProviders, setRefreshingProviders] = useState(false);
  const refreshProvidersInFlightRef = useRef(false);
  const providerStatusesReconciled = hasReconciledServerProviderStatuses(queryClient);
  const serverSettingsQuery = useQuery(serverSettingsQueryOptions());
  // The account rows show usage; one fetch for the page, none while it is closed.
  const usageByInstance = useProviderUsageByInstance(active);
  const statusByInstance = useMemo(
    () => providerStatusesByInstance(localProviderStatuses),
    [localProviderStatuses],
  );
  const [openInstallProviders, setOpenInstallProviders] = useState<Record<ProviderKind, boolean>>(
    () => ({
      ...createProviderInstallDisclosureState(settings, defaults),
      ...(providerTarget ? { [providerTarget]: true } : {}),
    }),
  );
  const { updatingProviders, runProviderUpdate } = useProviderUpdateRunner();
  const providerEnablementMutationInFlightRef = useRef(false);
  const [providerEnablementMutationPending, setProviderEnablementMutationPending] = useState(false);
  const [disabledProvidersOpen, setDisabledProvidersOpen] = useState(false);
  // The Not installed fold; the Off fold is `disabledProvidersOpen`.
  const [notInstalledOpen, setNotInstalledOpen] = useState(false);
  const hiddenProviderSet = useMemo(
    () => new Set<ProviderKind>(settings.hiddenProviders),
    [settings.hiddenProviders],
  );
  const disabledProviderSet = useMemo(
    () => new Set<ProviderKind>(settings.disabledProviders),
    [settings.disabledProviders],
  );
  const providerVisibilityOptionsByProvider = useMemo(
    () => new Map(PROVIDER_VISIBILITY_OPTIONS.map((option) => [option.provider, option])),
    [],
  );
  const orderedProviderVisibilityOptions = useMemo(
    () =>
      settings.providerOrder.flatMap((provider) => {
        const option = providerVisibilityOptionsByProvider.get(provider);
        return option ? [option] : [];
      }),
    [providerVisibilityOptionsByProvider, settings.providerOrder],
  );
  const providerInstallSettingsByProvider = useMemo(
    () => new Map(PROVIDER_INSTALL_SETTINGS.map((config) => [config.provider, config])),
    [],
  );
  const providerVisibilitySensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
  );
  const enabledProviderOptions = orderedProviderVisibilityOptions.filter(
    (option) => !disabledProviderSet.has(option.provider),
  );
  const disabledProviderOptions = orderedProviderVisibilityOptions.filter((option) =>
    disabledProviderSet.has(option.provider),
  );
  const isProviderOrderDirty = !sameProviderOrder(settings.providerOrder, defaults.providerOrder);
  const providerStatusByProvider = useMemo(
    () =>
      new Map<ProviderKind, ServerProviderStatus>(
        localProviderStatuses.flatMap((status) => {
          const driver = status.driver ?? status.provider;
          return isProviderKind(driver) && providerStatusInstanceKey(status) === driver
            ? [[driver, status] as const]
            : [];
        }),
      ),
    [localProviderStatuses],
  );
  const configuredInstances = getProviderInstanceOptions(settings);
  const providerSetupStatusByProvider = new Map(
    enabledProviderOptions.map(
      ({ provider }) =>
        [
          provider,
          findUsableProviderStatus(
            localProviderStatuses,
            provider,
            provider,
            configuredInstances,
          ) ?? providerStatusByProvider.get(provider),
        ] as const,
    ),
  );
  const { outdatedProviderStatuses, providerUpdateServerSettings } =
    useOutdatedProviderStatuses(settings);
  const outdatedProviderCount = outdatedProviderStatuses.length;
  const providerEnablementDirty = !setsEqual(
    new Set(settings.disabledProviders),
    new Set(defaults.disabledProviders),
  );
  // Only what the Agents list resets: accounts are the Accounts page's.
  const agentsListDirty =
    providerEnablementDirty ||
    !setsEqual(new Set(settings.hiddenProviders), new Set(defaults.hiddenProviders)) ||
    isProviderOrderDirty ||
    isProviderCliFieldsDirty(settings, defaults);

  const updateProviderEnablement = useCallback(
    async (disabledProviders: ProviderKind[]) => {
      if (providerEnablementMutationInFlightRef.current) return;
      providerEnablementMutationInFlightRef.current = true;
      setProviderEnablementMutationPending(true);
      // `.finally` instead of try/finally: React Compiler skips components that use it.
      await (async () => {
        await updateSettingsAndWait({ disabledProviders });
      })().finally(() => {
        providerEnablementMutationInFlightRef.current = false;
        setProviderEnablementMutationPending(false);
      });
    },
    [updateSettingsAndWait],
  );

  useSettingsRestoreSignal(resetEpoch, () => {
    setOpenInstallProviders(createClosedProviderInstallDisclosureState());
    setDisabledProvidersOpen(false);
    setNotInstalledOpen(false);
  });

  useEffect(() => {
    if (!active || !providerTarget) return;
    if (disabledProviderSet.has(providerTarget)) {
      setDisabledProvidersOpen(true);
    } else {
      setOpenInstallProviders((current) => ({ ...current, [providerTarget]: true }));
      // An agent whose CLI is missing sits in the Not installed fold.
      if (statusByInstance.get(providerTarget)?.available === false) {
        setNotInstalledOpen(true);
      }
    }
  }, [active, disabledProviderSet, providerTarget, statusByInstance]);

  const handleProviderOrderDragEnd = useCallback(
    (event: DragEndEvent) => {
      const { active, over } = event;
      if (!over || active.id === over.id) return;
      const fromIndex = settings.providerOrder.indexOf(active.id as ProviderKind);
      const toIndex = settings.providerOrder.indexOf(over.id as ProviderKind);
      if (fromIndex < 0 || toIndex < 0) return;
      updateSettings({ providerOrder: arrayMove([...settings.providerOrder], fromIndex, toIndex) });
    },
    [settings.providerOrder, updateSettings],
  );

  if (!active) return null;

  const refreshProviders = async () => {
    if (refreshProvidersInFlightRef.current) return;
    refreshProvidersInFlightRef.current = true;
    setRefreshingProviders(true);
    // `.finally` instead of try/finally: React Compiler skips components that use it.
    await (async () => {
      await refreshProviderStatuses();
    })().finally(() => {
      refreshProvidersInFlightRef.current = false;
      setRefreshingProviders(false);
    });
  };

  const resetAgentsList = () => {
    updateSettings({
      hiddenProviders: defaults.hiddenProviders,
      providerOrder: defaults.providerOrder,
      // Provider-wide CLI options only; accounts stay as they are.
      ...createProviderCliFieldsResetPatch(defaults),
    });
    setOpenInstallProviders(createClosedProviderInstallDisclosureState());
    if (providerEnablementDirty) void updateProviderEnablement([...defaults.disabledProviders]);
  };

  const accounts = getProviderInstanceOptions(settings);
  const isInstalled = (provider: ProviderKind) =>
    isProviderListedOnAccounts(provider, statusByInstance, accounts);
  const installedOptions = enabledProviderOptions.filter((option) => isInstalled(option.provider));
  const accountsByProvider = new Map<ProviderKind, ProviderInstanceOption[]>();
  for (const account of accounts) {
    accountsByProvider.set(account.provider, [
      ...(accountsByProvider.get(account.provider) ?? []),
      account,
    ]);
  }
  const lastUpdateCheckAt =
    localProviderStatuses
      .map((status) => status.versionAdvisory?.checkedAt ?? null)
      .filter((checkedAt): checkedAt is string => checkedAt !== null)
      .toSorted()
      .at(-1) ?? null;
  const moveProvider = (provider: ProviderKind, direction: -1 | 1) => {
    const index = installedOptions.findIndex((option) => option.provider === provider);
    const neighbour = installedOptions[index + direction]?.provider;
    if (index < 0 || !neighbour) return;
    const fromIndex = settings.providerOrder.indexOf(provider);
    const toIndex = settings.providerOrder.indexOf(neighbour);
    if (fromIndex < 0 || toIndex < 0) return;
    updateSettings({ providerOrder: arrayMove([...settings.providerOrder], fromIndex, toIndex) });
  };
  return (
    <AgentsPageSections
      settings={settings}
      updateSettings={updateSettings}
      updateSettingsAndWait={updateSettingsAndWait}
      installedOptions={installedOptions}
      notInstalledOptions={enabledProviderOptions.filter((option) => !isInstalled(option.provider))}
      offOptions={disabledProviderOptions}
      configByProvider={providerInstallSettingsByProvider}
      hiddenProviderSet={hiddenProviderSet}
      serverSettings={providerUpdateServerSettings}
      setupStatusByProvider={providerSetupStatusByProvider}
      providerStatusByProvider={providerStatusByProvider}
      statusReconciled={providerStatusesReconciled}
      updatingProviders={updatingProviders}
      onUpdate={(provider) => void runProviderUpdate(provider)}
      enablementDisabled={!serverSettingsQuery.data || providerEnablementMutationPending}
      onEnabledChange={(provider, enabled) =>
        void updateProviderEnablement(
          setProviderListMembership(settings.disabledProviders, provider, !enabled),
        )
      }
      onHiddenChange={(provider, hidden) =>
        updateSettings({
          hiddenProviders: setProviderListMembership(settings.hiddenProviders, provider, hidden),
        })
      }
      openProviders={openInstallProviders}
      offOpen={disabledProvidersOpen}
      onOffOpenChange={setDisabledProvidersOpen}
      notInstalledOpen={notInstalledOpen}
      onNotInstalledOpenChange={setNotInstalledOpen}
      onOpenChange={(provider, open) =>
        setOpenInstallProviders((existing) => ({ ...existing, [provider]: open }))
      }
      sensors={providerVisibilitySensors}
      onDragEnd={handleProviderOrderDragEnd}
      onMove={moveProvider}
      refreshing={refreshingProviders}
      onRefresh={() => void refreshProviders()}
      agentsListDirty={agentsListDirty}
      onResetAgentsList={resetAgentsList}
      outdatedCount={outdatedProviderCount}
      accountsByProvider={accountsByProvider}
      accountsManaged={(provider) => isProviderOnAccountsPage(provider, settings.disabledProviders)}
      statusByInstance={statusByInstance}
      usageByInstance={usageByInstance}
      onOpenAccount={onOpenAccount}
      lastUpdateCheckAt={lastUpdateCheckAt}
    />
  );
}
