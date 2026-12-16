// FILE: AgentsPageSections.tsx
// Purpose: The Agents page's top two groups (behind the `settings-pages` switch): "Your
//          agents" as one card per agent with its accounts nested inside, then Off and Not
//          installed folded away; and "Agent CLIs" with update checks, process priority and
//          the agents list reset. ProvidersSettingsPanel owns the state and passes it in.
// Layer: Settings UI
// Exports: AgentsPageSections, AgentsPageSectionsProps

import type {
  ProviderInstanceId,
  ProviderKind,
  ServerProviderStatus,
  ServerProviderUsageSnapshot,
  ServerSettings,
} from "@spacevibe/contracts";
import { closestCenter, DndContext, type DragEndEvent, type SensorDescriptor } from "@dnd-kit/core";
import { restrictToVerticalAxis } from "@dnd-kit/modifiers";
import { SortableContext, verticalListSortingStrategy } from "@dnd-kit/sortable";

import type { AppSettings, ProviderInstanceOption } from "~/appSettings";
import { useTranslation } from "~/i18n";
import { Loader2Icon, RefreshCwIcon } from "~/lib/icons";
import { formatRelativeTimeAgo } from "~/lib/relativeTime";
import { cn } from "~/lib/utils";
import { SETTINGS_TARGETS } from "~/settingsNavigation";
import {
  SETTINGS_CARD_ROW_CLASS_NAME,
  SETTINGS_INSET_RADIUS_CLASS_NAME,
} from "~/settingsPanelStyles";
import { ELEVATED_HOVER_SURFACE_RAISED_TEXT_CLASS_NAME } from "~/surfaceStyles";

import { ProviderIcon } from "../../ProviderIcon";
import { Button } from "../../ui/button";
import { Collapsible, CollapsiblePanel, CollapsibleTrigger } from "../../ui/collapsible";
import { DisclosureChevron } from "../../ui/DisclosureChevron";
import { Switch } from "../../ui/switch";
import {
  SettingsCard,
  SettingsListRow,
  SettingsRow,
  SettingsSection,
  SettingsSectionShell,
} from "../SettingsPanelPrimitives";
import { useProviderAccountSignIn } from "../accounts/providerAccountShared";
import { useProviderAccountActions } from "../accounts/useProviderAccountActions";
import { AgentCard, type AgentCardProps, SortableAgentCard } from "./AgentCard";
import { ProviderSetupGuideButton } from "./ProviderDocsLinks";
import type { ProviderInstallSettings, ProviderVisibilityOption } from "./providerInstallSettings";

export interface AgentsPageSectionsProps {
  settings: AppSettings;
  updateSettings: (patch: Partial<AppSettings>) => void;
  updateSettingsAndWait: (patch: Partial<AppSettings>) => Promise<void>;
  /** On, installed agents in picker order: the sortable cards. */
  installedOptions: ReadonlyArray<ProviderVisibilityOption>;
  /** On, but their CLI was not found. */
  notInstalledOptions: ReadonlyArray<ProviderVisibilityOption>;
  /** Turned off. */
  offOptions: ReadonlyArray<ProviderVisibilityOption>;
  configByProvider: ReadonlyMap<ProviderKind, ProviderInstallSettings>;
  hiddenProviderSet: ReadonlySet<ProviderKind>;
  serverSettings: Pick<
    ServerSettings,
    "providers" | "providerInstances" | "enableProviderUpdateChecks"
  > | null;
  setupStatusByProvider: ReadonlyMap<ProviderKind, ServerProviderStatus | undefined>;
  providerStatusByProvider: ReadonlyMap<ProviderKind, ServerProviderStatus>;
  statusReconciled: boolean;
  updatingProviders: ReadonlySet<ProviderInstanceId>;
  onUpdate: (provider: ProviderKind, instanceId?: ProviderInstanceId) => void;
  /** True while turning an agent on or off is not possible yet or still saving. */
  enablementDisabled: boolean;
  onEnabledChange: (provider: ProviderKind, enabled: boolean) => void;
  onHiddenChange: (provider: ProviderKind, hidden: boolean) => void;
  openProviders: Readonly<Record<string, boolean>>;
  /** The Off and Not installed folds; the panel owns them so a `?provider=` link opens one. */
  offOpen: boolean;
  onOffOpenChange: (open: boolean) => void;
  notInstalledOpen: boolean;
  onNotInstalledOpenChange: (open: boolean) => void;
  onOpenChange: (provider: ProviderKind, open: boolean) => void;
  sensors: SensorDescriptor<object>[];
  onDragEnd: (event: DragEndEvent) => void;
  /** Swaps the agent with its neighbour among the sortable cards. */
  onMove: (provider: ProviderKind, direction: -1 | 1) => void;
  refreshing: boolean;
  onRefresh: () => void;
  agentsListDirty: boolean;
  onResetAgentsList: () => void;
  outdatedCount: number;
  accountsByProvider: ReadonlyMap<ProviderKind, ReadonlyArray<ProviderInstanceOption>>;
  accountsManaged: (provider: ProviderKind) => boolean;
  statusByInstance: ReadonlyMap<string, ServerProviderStatus>;
  usageByInstance: ReadonlyMap<string, ServerProviderUsageSnapshot>;
  onOpenAccount: (instanceId: string) => void;
  /** The newest CLI version check across agents, for the update checks hint. */
  lastUpdateCheckAt: string | null;
}

export function AgentsPageSections(props: AgentsPageSectionsProps) {
  const { t } = useTranslation();
  // One sign-in and one Add account dialog for the page: a card that moves between the
  // lists (adding an account can install an agent) remounts, and must not take them along.
  const { startSignIn, startingSignIn, signInDialog } = useProviderAccountSignIn(
    props.updateSettingsAndWait,
  );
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

  const cardProps = (
    option: ProviderVisibilityOption,
    index: number | null,
  ): AgentCardProps & { key: string } => ({
    key: option.provider,
    option,
    config: props.configByProvider.get(option.provider),
    settings: props.settings,
    hiddenProviderSet: props.hiddenProviderSet,
    serverSettings: props.serverSettings,
    setupStatus: props.setupStatusByProvider.get(option.provider),
    providerStatus: props.providerStatusByProvider.get(option.provider),
    statusReconciled: props.statusReconciled,
    updatingProviders: props.updatingProviders,
    accounts: props.accountsManaged(option.provider)
      ? (props.accountsByProvider.get(option.provider) ?? [])
      : [],
    accountsManaged: props.accountsManaged(option.provider),
    statusByInstance: props.statusByInstance,
    usageByInstance: props.usageByInstance,
    open: props.openProviders[option.provider] ?? false,
    onOpenChange: (open) => props.onOpenChange(option.provider, open),
    enablementDisabled: props.enablementDisabled,
    onDisable: () => props.onEnabledChange(option.provider, false),
    onHiddenChange: (hidden) => props.onHiddenChange(option.provider, hidden),
    onMove: index === null ? null : (direction) => props.onMove(option.provider, direction),
    canMoveUp: index !== null && index > 0,
    canMoveDown: index !== null && index < props.installedOptions.length - 1,
    onUpdate: props.onUpdate,
    onOpenAccount: props.onOpenAccount,
    startSignIn,
    startingSignIn,
    onAddAccount: () => openAddAccount(option.provider),
    onImportDirectory: () => void importDirectory(option.provider),
    canImportDirectory,
    importDirectoryTitle: importDirectoryTitle(option.provider),
    updateSettings: props.updateSettings,
  });

  const updateHint = !props.settings.enableProviderUpdateChecks
    ? t("settings:agents_updateChecksOff")
    : props.lastUpdateCheckAt === null
      ? t("settings:agents_updatesNotChecked")
      : props.outdatedCount > 0
        ? t("settings:agents_updatesReady", {
            count: props.outdatedCount,
            time: formatRelativeTimeAgo(props.lastUpdateCheckAt),
          })
        : t("settings:agents_updatesChecked", {
            time: formatRelativeTimeAgo(props.lastUpdateCheckAt),
          });

  return (
    <div className="space-y-6">
      <div id={SETTINGS_TARGETS.providerInstalls}>
        <SettingsSectionShell
          id="setting-providers"
          title="settings:agents_yourAgents"
          description="settings:agents_yourAgentsHint"
          action={
            <Button
              variant="secondary"
              size="sm"
              className="shrink-0"
              disabled={props.refreshing}
              onClick={props.onRefresh}
            >
              {props.refreshing ? (
                <Loader2Icon className="size-3.5 animate-spin" />
              ) : (
                <RefreshCwIcon className="size-3.5" />
              )}
              {props.refreshing ? t("settings:checkingSetup") : t("chat:refreshStatus")}
            </Button>
          }
        >
          {props.installedOptions.length > 0 ? (
            <DndContext
              sensors={props.sensors}
              collisionDetection={closestCenter}
              modifiers={[restrictToVerticalAxis]}
              onDragEnd={props.onDragEnd}
            >
              <SortableContext
                items={props.installedOptions.map((option) => option.provider)}
                strategy={verticalListSortingStrategy}
              >
                <div className="flex flex-col gap-2">
                  {props.installedOptions.map((option, index) => {
                    const { key, ...rest } = cardProps(option, index);
                    return <SortableAgentCard key={key} {...rest} />;
                  })}
                </div>
              </SortableContext>
            </DndContext>
          ) : (
            <SettingsCard>
              <p className={cn(SETTINGS_CARD_ROW_CLASS_NAME, "text-ui text-muted-foreground")}>
                {t("settings:agents_noAgentsOn")}
              </p>
            </SettingsCard>
          )}
          {props.offOptions.length > 0 || props.notInstalledOptions.length > 0 ? (
            <div className="flex flex-col pt-1">
              {props.offOptions.length > 0 ? (
                <Collapsible open={props.offOpen} onOpenChange={props.onOffOpenChange}>
                  <FoldedGroupTrigger
                    open={props.offOpen}
                    label={t("settings:agents_off", { count: props.offOptions.length })}
                  />
                  <CollapsiblePanel>
                    <div className="pt-1 pb-2">
                      <SettingsCard divided={false}>
                        {props.offOptions.map((option) => (
                          <SettingsListRow
                            key={option.provider}
                            leading={<ProviderIcon provider={option.provider} className="size-5" />}
                            title={option.title}
                            actions={
                              <>
                                <ProviderSetupGuideButton
                                  title={option.title}
                                  href={option.setupDocsHref}
                                  size="xs"
                                />
                                <Button
                                  type="button"
                                  variant="secondary"
                                  disabled={props.enablementDisabled}
                                  aria-label={t("settings:agents_turnOnAgent", {
                                    name: option.title,
                                  })}
                                  onClick={() => props.onEnabledChange(option.provider, true)}
                                >
                                  {t("settings:agents_turnOn")}
                                </Button>
                              </>
                            }
                          />
                        ))}
                      </SettingsCard>
                    </div>
                  </CollapsiblePanel>
                </Collapsible>
              ) : null}
              {props.notInstalledOptions.length > 0 ? (
                <Collapsible
                  open={props.notInstalledOpen}
                  onOpenChange={props.onNotInstalledOpenChange}
                >
                  <FoldedGroupTrigger
                    open={props.notInstalledOpen}
                    label={t("settings:agents_notInstalled", {
                      count: props.notInstalledOptions.length,
                    })}
                  />
                  <CollapsiblePanel>
                    <div className="flex flex-col gap-2 pt-1 pb-2">
                      {props.notInstalledOptions.map((option) => {
                        const { key, ...rest } = cardProps(option, null);
                        return <AgentCard key={key} {...rest} />;
                      })}
                    </div>
                  </CollapsiblePanel>
                </Collapsible>
              ) : null}
            </div>
          ) : null}
        </SettingsSectionShell>
      </div>

      <div id={SETTINGS_TARGETS.providerUpdates}>
        <SettingsSection title="settings:agents_agentClis" divided={false}>
          <SettingsRow
            id="setting-automatic-cli-update-checks"
            title="settings:providerUpdates_automaticCliUpdateChecks"
            // The old Provider updates row's anchor: a search for it lands on this hint, with
            // the row's title still in view above it.
            description={
              <span id="setting-provider-updates" className="scroll-mt-28">
                {updateHint}
              </span>
            }
            control={
              <Switch
                checked={props.settings.enableProviderUpdateChecks}
                onCheckedChange={(checked) =>
                  props.updateSettings({ enableProviderUpdateChecks: Boolean(checked) })
                }
                aria-label={t("settings:providerUpdates_automaticCliUpdateChecks")}
              />
            }
          />
          <SettingsRow
            id="setting-keep-spacevibe-responsive"
            title="settings:keepSpaceVibeResponsive"
            description="settings:agents_responsiveHint"
            control={
              <Switch
                checked={props.settings.lowerProviderProcessPriority}
                onCheckedChange={(checked) =>
                  props.updateSettings({ lowerProviderProcessPriority: Boolean(checked) })
                }
                aria-label={t("settings:keepSpaceVibeResponsive")}
              />
            }
          />
          <SettingsRow
            title="settings:agents_resetAgentsList"
            description="settings:agents_resetAgentsListHint"
            control={
              <Button
                type="button"
                variant="secondary"
                className="shrink-0"
                disabled={!props.agentsListDirty || props.enablementDisabled}
                onClick={props.onResetAgentsList}
              >
                {t("settings:agents_reset")}
              </Button>
            }
          />
        </SettingsSection>
      </div>
      {signInDialog}
      {addAccountDialog}
    </div>
  );
}

function FoldedGroupTrigger(props: { open: boolean; label: string }) {
  return (
    <CollapsibleTrigger
      className={cn(
        "flex h-7 w-full items-center gap-1.5 px-2 text-left text-ui text-muted-foreground",
        SETTINGS_INSET_RADIUS_CLASS_NAME,
        ELEVATED_HOVER_SURFACE_RAISED_TEXT_CLASS_NAME,
      )}
    >
      <DisclosureChevron open={props.open} className="size-4 shrink-0" />
      <span>{props.label}</span>
    </CollapsibleTrigger>
  );
}
