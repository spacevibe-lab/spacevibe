// FILE: AgentCard.tsx
// Purpose: One agent on the Agents page: logo, name, status with its CLI version, Sign in
//          or Update, the "…" menu (model picker, order, add or import an account, turn
//          off), its accounts with a usage meter per window, and the details with the
//          agent's own CLI fields.
// Layer: Settings UI
// Exports: AgentCard, SortableAgentCard, AgentCardProps

import {
  PROVIDER_DISPLAY_NAMES,
  type ProviderInstanceId,
  type ProviderKind,
  type ServerProviderStatus,
  type ServerProviderUsageSnapshot,
  type ServerSettings,
} from "@spacevibe/contracts";
import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import type { CSSProperties, ReactNode } from "react";

import type { AppSettings, ProviderInstanceOption } from "~/appSettings";
import { useTranslation } from "~/i18n";
import { DragHandleIcon, EllipsisIcon, HiddenIcon, PlusIcon } from "~/lib/icons";
import { rateLimitWindowDisplayLabel } from "~/lib/rateLimits";
import { cn } from "~/lib/utils";
import { providerAccountAnchorId, providerAccountsSectionId } from "~/settingsNavigation";
import {
  SETTINGS_CARD_CLASS_NAME,
  SETTINGS_CARD_ROW_TITLE_CLASS_NAME,
  SETTINGS_INSET_RADIUS_CLASS_NAME,
} from "~/settingsPanelStyles";
import { ELEVATED_HOVER_SURFACE_RAISED_TEXT_CLASS_NAME } from "~/surfaceStyles";
import { FOCUS_RING_CLASS_NAME } from "~/touchTargetStyles";

import { ComposerPickerMenuPopup } from "../../chat/ComposerPickerMenuPopup";
import { ProviderIcon } from "../../ProviderIcon";
import { Button } from "../../ui/button";
import { Collapsible, CollapsiblePanel, CollapsibleTrigger } from "../../ui/collapsible";
import { DisclosureChevron } from "../../ui/DisclosureChevron";
import { IconButton } from "../../ui/icon-button";
import { Menu, MenuCheckboxItem, MenuItem, MenuGroup, MenuTrigger } from "../../ui/menu";
import { ProviderInstanceStatusLine } from "../accounts/ProviderAccountsList";
import { providerAccountRowModel } from "../accounts/providerAccountRowModel";
import {
  ACCOUNT_STATUS_DOT_CLASS_NAME,
  providerInstanceUpdater,
  type ProviderSignInAccount,
} from "../accounts/providerAccountShared";
import { UsageLeftMeter } from "../UsageLeftMeter";
import { agentCardAccountLayout, agentCardStatus } from "./agentCard.logic";
import { ProviderAgentDetailFields } from "./ProviderAgentDetailFields";
import { providerAgentState } from "./providerAgentState";
import type { ProviderInstallSettings, ProviderVisibilityOption } from "./providerInstallSettings";
import { ProviderUpdateAction } from "./ProviderUpdateAction";

export interface AgentCardProps {
  option: ProviderVisibilityOption;
  config: ProviderInstallSettings | undefined;
  settings: AppSettings;
  hiddenProviderSet: ReadonlySet<ProviderKind>;
  serverSettings: Pick<
    ServerSettings,
    "providers" | "providerInstances" | "enableProviderUpdateChecks"
  > | null;
  /** The provider's best usable status across its accounts; drives setup and the picker. */
  setupStatus: ServerProviderStatus | undefined;
  /** The default instance's status; drives the CLI version and updates. */
  providerStatus: ServerProviderStatus | undefined;
  statusReconciled: boolean;
  updatingProviders: ReadonlySet<ProviderInstanceId>;
  /** This agent's accounts; empty when the agent has no accounts to manage here. */
  accounts: ReadonlyArray<ProviderInstanceOption>;
  /** Whether accounts can be added to this agent here. */
  accountsManaged: boolean;
  statusByInstance: ReadonlyMap<string, ServerProviderStatus>;
  usageByInstance: ReadonlyMap<string, ServerProviderUsageSnapshot>;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  enablementDisabled: boolean;
  onDisable: () => void;
  onHiddenChange: (hidden: boolean) => void;
  /** Null when the card has no place in the order (an agent that is not installed). */
  onMove: ((direction: -1 | 1) => void) | null;
  canMoveUp: boolean;
  canMoveDown: boolean;
  onUpdate: (provider: ProviderKind, instanceId?: ProviderInstanceId) => void;
  onOpenAccount: (instanceId: string) => void;
  /** Sign-in and adding accounts are owned by the page, so a card can move between lists. */
  startSignIn: (account: ProviderSignInAccount) => Promise<boolean>;
  startingSignIn: boolean;
  onAddAccount: () => void;
  onImportDirectory: () => void;
  canImportDirectory: boolean;
  importDirectoryTitle: string;
  updateSettings: (patch: Partial<AppSettings>) => void;
}

/** A card in the sortable list: the grip shows beside the card on hover. */
export function SortableAgentCard(props: AgentCardProps) {
  const { t } = useTranslation();
  const {
    attributes,
    listeners,
    setActivatorNodeRef,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: props.option.provider });
  return (
    <AgentCard
      {...props}
      drag={{
        setNodeRef,
        style: { transform: CSS.Translate.toString(transform), transition },
        isDragging,
        handle: (
          <button
            type="button"
            ref={setActivatorNodeRef}
            className={cn(
              "absolute top-3.5 -left-7 inline-flex size-6 cursor-grab touch-none items-center justify-center text-muted-foreground opacity-0 group-hover/agent:opacity-100 focus-visible:opacity-100 active:cursor-grabbing",
              isDragging && "opacity-100",
              FOCUS_RING_CLASS_NAME,
              ELEVATED_HOVER_SURFACE_RAISED_TEXT_CLASS_NAME,
              SETTINGS_INSET_RADIUS_CLASS_NAME,
            )}
            aria-label={t("workspace:reorder", { value0: props.option.title })}
            {...attributes}
            {...listeners}
          >
            <DragHandleIcon className="size-4" />
          </button>
        ),
      }}
    />
  );
}

export function AgentCard(
  props: AgentCardProps & {
    drag?: {
      setNodeRef: (node: HTMLElement | null) => void;
      style: CSSProperties;
      isDragging: boolean;
      handle: ReactNode;
    };
  },
) {
  const { t } = useTranslation();
  const provider = props.option.provider;
  const title = props.option.title;
  const state = providerAgentState(
    {
      provider,
      settings: props.settings,
      hiddenProviderSet: props.hiddenProviderSet,
      serverSettings: props.serverSettings,
      setupStatus: props.setupStatus,
      providerStatus: props.providerStatus,
      statusReconciled: props.statusReconciled,
      updatingProviders: props.updatingProviders,
    },
    t,
  );
  const updateInstance = providerInstanceUpdater(props.settings, props.updateSettings);

  const accounts = props.accounts.map((account) => {
    const model = providerAccountRowModel(
      { account, statusByInstance: props.statusByInstance, usageByInstance: props.usageByInstance },
      t,
    );
    // An account nobody named carries the agent's name, which the card already shows, so
    // it goes by who is signed in instead.
    const unnamed = account.label === PROVIDER_DISPLAY_NAMES[provider];
    return {
      ...model,
      account,
      name: unnamed && model.identity ? model.identity : account.label,
      detailIdentity: unnamed && model.identity ? null : model.identity,
      hasDetails: Boolean(model.identity || model.planName || model.usageRows.length > 0),
    };
  });
  const layout = agentCardAccountLayout({
    accounts: accounts.map(({ account, hasDetails, needsSignIn }) => ({
      enabled: account.enabled,
      hasDetails,
      needsSignIn,
    })),
  });
  const status = agentCardStatus(
    {
      setupStatus: props.setupStatus,
      statusReconciled: props.statusReconciled,
      hiddenFromPicker: props.hiddenProviderSet.has(provider),
      accountsNeedingSignIn: accounts.filter((entry) => entry.needsSignIn).length,
      accountCount: accounts.length,
      versionLabel: state.versionLabel,
    },
    t,
  );
  const loneAccount = accounts.length === 1 ? accounts[0] : undefined;
  // Only Codex picks a default account per agent; others have no default to name.
  const showDefault = provider === "codex" && accounts.length > 1;

  return (
    <div
      ref={props.drag?.setNodeRef}
      style={props.drag?.style}
      id={providerAccountsSectionId(provider)}
      className={cn("group/agent relative scroll-mt-24", props.drag?.isDragging && "z-10")}
    >
      {props.drag?.handle}
      {/* A lone account drawn without a row keeps its anchor, so a link to it lands here. */}
      {loneAccount && !layout.showAccountRows ? (
        <span
          aria-hidden
          id={providerAccountAnchorId(loneAccount.instanceId)}
          className="absolute top-0 scroll-mt-24"
        />
      ) : null}
      <Collapsible open={props.open} onOpenChange={props.onOpenChange}>
        <div
          className={cn(
            SETTINGS_CARD_CLASS_NAME,
            "flex flex-col gap-2 p-3",
            props.drag?.isDragging && "opacity-80 shadow-lg",
          )}
        >
          <div className="flex items-center justify-between gap-3">
            <div className="flex min-w-0 items-center gap-2.5">
              <ProviderIcon provider={provider} className="size-5 shrink-0" />
              <div className="flex min-w-0 flex-col">
                <span className={cn(SETTINGS_CARD_ROW_TITLE_CLASS_NAME, "truncate")}>{title}</span>
                <span className="flex min-w-0 items-center gap-1.5 text-ui-sm text-muted-foreground">
                  {props.hiddenProviderSet.has(provider) ? (
                    <HiddenIcon aria-hidden className="size-3 shrink-0" />
                  ) : null}
                  {status.tone ? (
                    <span
                      aria-hidden
                      className={cn(
                        "size-1.5 shrink-0 rounded-full",
                        ACCOUNT_STATUS_DOT_CLASS_NAME[status.tone],
                      )}
                    />
                  ) : null}
                  <span className="truncate">{status.text}</span>
                </span>
              </div>
            </div>
            <div className="flex shrink-0 items-center gap-1">
              {layout.signInOnCard && loneAccount ? (
                <Button
                  type="button"
                  variant="secondary"
                  className="mr-1"
                  disabled={props.startingSignIn}
                  aria-label={t("settings:signInTo2", { value0: loneAccount.account.label })}
                  onClick={() => void props.startSignIn(loneAccount.account)}
                >
                  {t("chat:providerModelPicker_signIn")}
                </Button>
              ) : null}
              {state.showUpdateButton && props.providerStatus ? (
                <ProviderUpdateAction
                  providerStatus={props.providerStatus}
                  active={state.updateActive}
                  disabled={state.updateActive}
                  onUpdate={props.onUpdate}
                  size="default"
                  variant="secondary"
                />
              ) : null}
              <Menu>
                <MenuTrigger
                  render={
                    <IconButton
                      label={t("settings:agents_moreOptions", { name: title })}
                      className="text-muted-foreground"
                    >
                      <EllipsisIcon className="size-4" />
                    </IconButton>
                  }
                />
                <ComposerPickerMenuPopup align="end" side="bottom" className="min-w-52">
                  <MenuGroup>
                    <MenuCheckboxItem
                      variant="switch"
                      checked={state.isShownInPicker}
                      disabled={state.isChecking || !state.isAvailable}
                      onCheckedChange={(checked) => props.onHiddenChange(!checked)}
                    >
                      {t("settings:providers_showInModelPicker")}
                    </MenuCheckboxItem>
                    {props.onMove ? (
                      <>
                        <MenuItem disabled={!props.canMoveUp} onClick={() => props.onMove?.(-1)}>
                          {t("settings:agents_moveUp")}
                        </MenuItem>
                        <MenuItem disabled={!props.canMoveDown} onClick={() => props.onMove?.(1)}>
                          {t("settings:agents_moveDown")}
                        </MenuItem>
                      </>
                    ) : null}
                    {props.accountsManaged ? (
                      <>
                        <MenuGroup>
                          {loneAccount && !layout.showAccountRows ? (
                            <MenuItem onClick={() => props.onOpenAccount(loneAccount.instanceId)}>
                              {t("settings:accounts_openAccount", { value0: loneAccount.name })}
                            </MenuItem>
                          ) : null}
                          <MenuItem onClick={props.onAddAccount}>
                            {t("settings:agents_addAccountMenu")}
                          </MenuItem>
                          <MenuItem
                            disabled={!props.canImportDirectory}
                            title={props.importDirectoryTitle}
                            onClick={props.onImportDirectory}
                          >
                            {t("settings:agents_importDirectoryMenu")}
                          </MenuItem>
                        </MenuGroup>
                      </>
                    ) : null}
                  </MenuGroup>
                  <MenuGroup>
                    <MenuItem disabled={props.enablementDisabled} onClick={props.onDisable}>
                      {t("settings:agents_turnOff")}
                    </MenuItem>
                  </MenuGroup>
                </ComposerPickerMenuPopup>
              </Menu>
              <CollapsibleTrigger
                render={
                  <IconButton
                    label={t("settings:agents_showDetails", { name: title })}
                    className="text-muted-foreground"
                  >
                    <DisclosureChevron open={props.open} className="size-4" />
                  </IconButton>
                }
              />
            </div>
          </div>

          {layout.showAccountRows ? (
            <div
              role="list"
              aria-label={t("settings:accounts2", { value0: title })}
              className="flex flex-col gap-1"
            >
              {accounts.map((entry) => (
                <div
                  key={entry.instanceId}
                  id={providerAccountAnchorId(entry.instanceId)}
                  role="listitem"
                  className={cn(
                    "flex scroll-mt-24 items-center justify-between gap-4 py-2 pr-0 pl-7.5",
                    !entry.account.enabled && "opacity-60",
                  )}
                >
                  <div className="flex min-w-0 flex-col">
                    <button
                      type="button"
                      aria-label={t("settings:select", { value0: entry.account.label })}
                      className={cn(
                        SETTINGS_CARD_ROW_TITLE_CLASS_NAME,
                        "min-w-0 cursor-pointer truncate rounded-sm text-left outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--color-border-focus)]",
                      )}
                      onClick={() => props.onOpenAccount(entry.instanceId)}
                    >
                      {entry.name}
                    </button>
                    {entry.detailIdentity ||
                    entry.planName ||
                    (showDefault && entry.account.isDefault) ? (
                      <span className="truncate text-ui-sm text-muted-foreground">
                        {[
                          entry.detailIdentity,
                          entry.planName,
                          showDefault && entry.account.isDefault
                            ? t("settings:agents_default")
                            : null,
                        ]
                          .filter(Boolean)
                          .join(" · ")}
                      </span>
                    ) : null}
                    {entry.status.tone !== "ready" ? (
                      <ProviderInstanceStatusLine status={entry.status} />
                    ) : null}
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    {entry.needsSignIn ? (
                      <Button
                        type="button"
                        variant="secondary"
                        disabled={props.startingSignIn}
                        aria-label={t("settings:signInTo2", { value0: entry.account.label })}
                        onClick={() => void props.startSignIn(entry.account)}
                      >
                        {t("chat:providerModelPicker_signIn")}
                      </Button>
                    ) : entry.usageRows.length > 0 ? (
                      <div className="flex shrink-0 flex-col gap-1">
                        {entry.usageRows.map((row) => (
                          <div key={row.id} className="flex items-center justify-end gap-2">
                            <span
                              title={rateLimitWindowDisplayLabel(row.label, t)}
                              className="max-w-24 truncate text-right text-ui-sm text-muted-foreground"
                            >
                              {rateLimitWindowDisplayLabel(row.label, t)}
                            </span>
                            <UsageLeftMeter row={row} />
                          </div>
                        ))}
                      </div>
                    ) : null}
                    <Menu>
                      <MenuTrigger
                        render={
                          <IconButton
                            label={t("settings:agents_accountOptions", { name: entry.name })}
                            className="text-muted-foreground"
                          >
                            <EllipsisIcon className="size-4" />
                          </IconButton>
                        }
                      />
                      <ComposerPickerMenuPopup align="end" side="bottom" className="min-w-44">
                        <MenuItem onClick={() => props.onOpenAccount(entry.instanceId)}>
                          {t("settings:accounts_openAccount", { value0: entry.name })}
                        </MenuItem>
                        <MenuItem
                          onClick={() =>
                            updateInstance(entry.account.instanceId, {
                              enabled: !entry.account.enabled,
                            })
                          }
                        >
                          {entry.account.enabled
                            ? t("settings:agents_turnOff")
                            : t("settings:agents_turnOn")}
                        </MenuItem>
                      </ComposerPickerMenuPopup>
                    </Menu>
                  </div>
                </div>
              ))}
            </div>
          ) : null}

          <CollapsiblePanel>
            <div className="space-y-3 pt-1 pr-1 pb-1 pl-7.5">
              <ProviderAgentDetailFields
                option={props.option}
                config={props.config}
                state={state}
                providerStatus={props.providerStatus}
                settings={props.settings}
                onUpdate={props.onUpdate}
                updateSettings={props.updateSettings}
              />
            </div>
          </CollapsiblePanel>

          {props.accountsManaged && accounts.length > 1 ? (
            <div className="pl-6">
              <Button type="button" size="sm" variant="ghost" onClick={props.onAddAccount}>
                <PlusIcon className="size-3.5" />
                {t("settings:addAccount")}
              </Button>
            </div>
          ) : null}
        </div>
      </Collapsible>
    </div>
  );
}
