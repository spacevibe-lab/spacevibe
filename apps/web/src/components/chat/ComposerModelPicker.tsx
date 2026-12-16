// FILE: ComposerModelPicker.tsx
// Purpose: Single composer picker — provider tabs, searchable model rows, starred
//   model + trait presets, and per-trait rows (effort, speed, …) in one panel.
// Layer: Chat composer presentation
// Depends on: the picker's tabs/row/trait-row pieces, composer trait helpers, starred
//   model storage, and shared menu primitives.

import {
  type ModelSlug,
  type ProviderAgentDescriptor,
  type ProviderInstanceId,
  type ProviderKind,
  type ProviderModelDescriptor,
  type ProviderModelOptions,
  type ServerProviderStatus,
  type ThreadId,
} from "@spacevibe/contracts";
import { useDeferredValue, useEffect, useEffectEvent, useRef, useState } from "react";

import { appHistory } from "../../appNavigation";
import { useComposerDraftStore } from "../../composerDraftStore";
import { useStarredModels } from "../../hooks/useStarredModels";
import type { ProviderModelCatalog } from "../../hooks/useProviderModelCatalog";
import {
  buildNextProviderOptions,
  getOmpModelSelectionIssue,
  type ProviderModelOption,
  type ProviderOptions,
} from "../../providerModelOptions";
import { starredModelInstanceId, starredModelSlotKey } from "~/lib/starredModels";
import { ProviderGuidedSignIn } from "../settings/accounts/ProviderGuidedSignIn";
import type { ProviderSignInAccount } from "../settings/accounts/providerAccountShared";
import { Menu } from "../ui/menu";
import { ComposerModelMenuPanel } from "./ComposerModelMenuPanel";
import { ComposerModelPickerTile } from "./ComposerModelPickerRow";
import { ComposerModelMenuTrigger } from "./ComposerModelMenuTrigger";
import {
  buildProviderTabRows,
  buildStarredModelOptionsPatch,
  buildStarredTabRows,
  type ComposerModelPickerRow as PickerRow,
  type ComposerModelPickerTab,
  composerModelDisplayName,
  modelPickerShortcutRowIndex,
  resolveModelMenuDisplayTab,
  resolveStarredTraits,
  STARRED_TAB,
} from "./ComposerModelPicker.logic";
import { resolveComposerModelPickerProviderTabs } from "./ComposerModelPickerTabs";
import {
  getComposerTraitSelection,
  resolveComposerTraitStatusLabel,
  showsComposerFastModeBadge,
} from "./composerTraits";
import type { FastModeNotice } from "~/lib/fastModeState";
import {
  AVAILABLE_PROVIDER_OPTIONS,
  findProviderStatusForInstance,
  type ProviderModelOptionsByProviderInstance,
  type ProviderModelPickerInstance,
  resolveProviderModelLabel,
  resolveVisibleProviderOptions,
} from "./ProviderModelPicker";
import { resolveRuntimeModelDescriptor } from "./runtimeModelCapabilities";
import { useTranslation } from "~/i18n";

export type ComposerModelSelectionOptions = {
  /** Provider options to commit together with the model (starred presets, row effort). */
  modelOptions?: ProviderOptions;
  /** Provider instance (account) the model is committed for. */
  instanceId?: ProviderInstanceId;
};

type ComposerModelPickerProps = {
  provider: ProviderKind;
  model: ModelSlug;
  lockedProvider: ProviderKind | null;
  providers?: ReadonlyArray<ServerProviderStatus>;
  modelOptionsByProvider: Record<ProviderKind, ReadonlyArray<ProviderModelOption>>;
  loadingModelProviders?: Partial<Record<ProviderKind, boolean>>;
  onRefreshModels?: ProviderModelCatalog["refreshModels"];
  discoveryErrorsByProvider?: Partial<Record<ProviderKind, string | undefined>>;
  hiddenProviders?: ReadonlyArray<ProviderKind>;
  providerOrder?: ReadonlyArray<ProviderKind>;
  providerInstances?: ReadonlyArray<ProviderModelPickerInstance>;
  selectedProviderInstanceId?: ProviderInstanceId;
  modelOptionsByProviderInstance?: ProviderModelOptionsByProviderInstance;
  // Narrow-composer degradation: the account name collapses to its dot and the
  // context-window label ("1M") hides; both remain available to assistive tech.
  // The model and effort names always stay.
  collapseAccountName?: boolean;
  hideContextWindowLabel?: boolean;
  contextWindowLabel?: string | null;
  // Set when the thread's provider reported that the requested fast mode is not serving.
  fastModeNotice?: FastModeNotice | null;
  disabled?: boolean;
  // Ignored: the model menu always renders the segmented effort bar. Callers still pass it
  // until the composer cut-over removes the setting.
  effortControl?: "menu" | "slider";
  onProviderModelChange: (
    provider: ProviderKind,
    model: ModelSlug,
    options?: ComposerModelSelectionOptions,
  ) => void;
  onSelectionCommitted?: () => void;

  threadId: ThreadId;
  runtimeModel?: ProviderModelDescriptor | undefined;
  runtimeModelsByProvider?: Partial<
    Record<ProviderKind, ReadonlyArray<ProviderModelDescriptor> | null | undefined>
  >;
  runtimeModelsByProviderInstance?: Partial<
    Record<ProviderInstanceId, ReadonlyArray<ProviderModelDescriptor>>
  >;
  runtimeAgents?: ReadonlyArray<ProviderAgentDescriptor> | null | undefined;
  modelOptions: ProviderModelOptions[ProviderKind] | undefined;
  prompt: string;
  onPromptChange: (prompt: string) => void;

  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  shortcutLabel?: string | null;
};

export function ComposerModelPicker(props: ComposerModelPickerProps) {
  const { t } = useTranslation();

  const { onOpenChange, onRefreshModels, open, lockedProvider, threadId } = props;
  const [uncontrolledOpen, setUncontrolledOpen] = useState(false);
  const isMenuOpen = open ?? uncontrolledOpen;
  const activeProvider = lockedProvider ?? props.provider;
  const { starredModels, toggleStarredModel, unstarModel } = useStarredModels();
  const instancesFor = (provider: ProviderKind): ReadonlyArray<ProviderModelPickerInstance> =>
    (props.providerInstances ?? []).filter((instance) => instance.provider === provider);
  const selectedInstanceIdFor = (provider: ProviderKind): ProviderInstanceId => {
    const instances = instancesFor(provider);
    if (
      provider === props.provider &&
      props.selectedProviderInstanceId !== undefined &&
      instances.some((instance) => instance.instanceId === props.selectedProviderInstanceId)
    ) {
      return props.selectedProviderInstanceId;
    }
    return (
      instances.find((instance) => instance.isDefault)?.instanceId ??
      instances[0]?.instanceId ??
      provider
    );
  };
  const activeInstanceId = selectedInstanceIdFor(activeProvider);

  // A locked thread can only ever run its own account's presets, and a preset of a
  // removed or disabled account cannot run at all.
  const knownInstances = props.providerInstances;
  const usableStarredModels = starredModels.filter((entry) => {
    if (lockedProvider !== null && entry.provider !== lockedProvider) return false;
    const instanceId = starredModelInstanceId(entry);
    const status = findProviderStatusForInstance({
      providers: props.providers,
      provider: entry.provider,
      instanceId,
    });
    if (status?.enabled === false) return false;
    if (knownInstances?.some((instance) => instance.instanceId === instanceId && !instance.enabled))
      return false;
    if (lockedProvider !== null && instanceId !== activeInstanceId) return false;
    return (
      instanceId === entry.provider ||
      knownInstances === undefined ||
      knownInstances.some(
        (instance) => instance.instanceId === instanceId && instance.enabled !== false,
      )
    );
  });

  const [tab, setTab] = useState<ComposerModelPickerTab>(activeInstanceId);
  const [query, setQuery] = useState("");
  const normalizedQuery = useDeferredValue(query).trim().toLowerCase();
  const searchInputRef = useRef<HTMLInputElement | null>(null);

  // A model picked while the panel stays open (slider mode) still owes the composer its
  // focus hand-off; it is paid when the panel finally closes.
  const selectionCommittedWhileOpenRef = useRef(false);
  const setMenuOpen = (nextOpen: boolean) => {
    if (open === undefined) {
      setUncontrolledOpen(nextOpen);
    }
    onOpenChange?.(nextOpen);
    if (!nextOpen && selectionCommittedWhileOpenRef.current) {
      selectionCommittedWhileOpenRef.current = false;
      props.onSelectionCommitted?.();
    }
  };

  // The model menu's rail is walked with the arrow keys, so search takes focus on open only.
  useEffect(() => {
    if (!isMenuOpen) return;
    const frame = requestAnimationFrame(() => searchInputRef.current?.focus());
    return () => cancelAnimationFrame(frame);
  }, [isMenuOpen]);

  // Options a provider's models would run with: the composer's own for the selected
  // provider, otherwise that provider's draft / sticky selection.
  const draftSelectionByProvider = useComposerDraftStore(
    (store) => store.draftsByThreadId[threadId]?.modelSelectionByProvider,
  );
  const stickySelectionByProvider = useComposerDraftStore(
    (store) => store.stickyModelSelectionByProvider,
  );
  const providerOptionsFor = (provider: ProviderKind): ProviderOptions | undefined =>
    provider === props.provider
      ? props.modelOptions
      : (draftSelectionByProvider?.[provider]?.options ??
        stickySelectionByProvider[provider]?.options);
  const promptFor = (provider: ProviderKind) => (provider === props.provider ? props.prompt : "");
  const runtimeModelsFor = (provider: ProviderKind, instanceId: string) =>
    provider === "codex"
      ? (props.runtimeModelsByProviderInstance?.[instanceId as ProviderInstanceId] ??
        (instanceId === activeInstanceId ? props.runtimeModelsByProvider?.codex : undefined))
      : props.runtimeModelsByProvider?.[provider];
  const traitSelectionFor = (provider: ProviderKind, model: string, instanceId: string) =>
    getComposerTraitSelection(
      provider,
      model,
      promptFor(provider),
      providerOptionsFor(provider),
      resolveRuntimeModelDescriptor({
        provider,
        model,
        runtimeModels: runtimeModelsFor(provider, instanceId),
      }),
      t,
    );

  const modelLabel = resolveProviderModelLabel({
    provider: props.provider,
    lockedProvider,
    model: props.model,
    modelOptionsByProvider: props.modelOptionsByProvider,
    modelOptionsByProviderInstance: props.modelOptionsByProviderInstance,
    selectedProviderInstanceId: props.selectedProviderInstanceId,
  });
  const modelSelectionIssue =
    activeProvider === "omp"
      ? getOmpModelSelectionIssue(
          props.model,
          props.modelOptionsByProviderInstance?.[activeInstanceId] ??
            props.modelOptionsByProvider.omp,
        )
      : null;
  const currentTraitSelection = getComposerTraitSelection(
    props.provider,
    props.model,
    props.prompt,
    props.modelOptions,
    props.runtimeModel,
    t,
  );

  const visibleProviderOptions = resolveVisibleProviderOptions({
    provider: props.provider,
    lockedProvider,
    providers: props.providers,
    hiddenProviders: props.hiddenProviders,
    providerOrder: props.providerOrder,
  }).filter((option) => lockedProvider === null || option.value === lockedProvider);
  // An enabled provider awaiting setup keeps its tab; a disabled provider is
  // managed through the recovery list in Settings instead.
  const activeProviderStatus = findProviderStatusForInstance({
    providers: props.providers,
    provider: activeProvider,
    instanceId: activeInstanceId,
  });
  const activeProviderOption =
    activeProviderStatus?.enabled === false
      ? undefined
      : AVAILABLE_PROVIDER_OPTIONS.find((option) => option.value === activeProvider);
  const providerTabs = resolveComposerModelPickerProviderTabs({
    options:
      activeProviderOption &&
      !visibleProviderOptions.some((option) => option.value === activeProvider)
        ? [activeProviderOption, ...visibleProviderOptions]
        : visibleProviderOptions,
    providers: props.providers,
    providerInstances: props.providerInstances,
    lockedInstanceId: lockedProvider !== null ? activeInstanceId : null,
  });
  const activeProviderTab = providerTabs.find(
    (providerTab) => providerTab.instanceId === activeInstanceId,
  );
  // Reset to the fastest starting point on every open: presets when the user has any,
  // unless the composer's own account is waiting to be set up.
  const [wasMenuOpen, setWasMenuOpen] = useState(isMenuOpen);
  if (wasMenuOpen !== isMenuOpen) {
    setWasMenuOpen(isMenuOpen);
    if (isMenuOpen) {
      setTab(
        usableStarredModels.length > 0 && !activeProviderTab?.setupMessage
          ? STARRED_TAB
          : (activeProviderTab?.instanceId ?? providerTabs[0]?.instanceId ?? STARRED_TAB),
      );
      setQuery("");
    }
  }

  const modelOptionsFor = (
    provider: ProviderKind,
    instanceId: string,
  ): ReadonlyArray<ProviderModelOption> =>
    props.modelOptionsByProviderInstance?.[instanceId as ProviderInstanceId] ??
    props.modelOptionsByProvider[provider];

  // Starred presets mix accounts, so each names its own once a provider has several.
  const accountLabelFor = (instanceId: string) => {
    const account = (props.providerInstances ?? []).find(
      (instance) => instance.instanceId === instanceId,
    );
    if (!account) return undefined;
    const hasSiblingAccounts = instancesFor(account.provider).some(
      (instance) => instance.instanceId !== instanceId && instance.enabled,
    );
    return hasSiblingAccounts || !account.isDefault ? account.label : undefined;
  };

  const rowsForTab = (
    target: ComposerModelPickerTab,
    account: (typeof providerTabs)[number] | null,
  ) =>
    account === null
      ? target === STARRED_TAB
        ? buildStarredTabRows({
            starredModels: usableStarredModels,
            modelOptionsFor,
            accountLabelFor,
            providerLabelFor: (provider: ProviderKind) =>
              AVAILABLE_PROVIDER_OPTIONS.find((option) => option.value === provider)?.label,
            query: normalizedQuery,
            current: {
              provider: activeProvider,
              instanceId: activeInstanceId,
              model: props.model,
              ...resolveStarredTraits(currentTraitSelection),
            },
            effortLevelsFor: (provider, model, instanceId) =>
              traitSelectionFor(provider, model, instanceId).effortLevels,
            supportsUltrafastFor: (model, instanceId) =>
              resolveRuntimeModelDescriptor({
                provider: "codex",
                model,
                runtimeModels: runtimeModelsFor("codex", instanceId),
              })?.supportsUltrafastMode === true,
          })
        : []
      : account.setupMessage
        ? []
        : buildProviderTabRows({
            provider: account.provider,
            instanceId: account.instanceId,
            options: modelOptionsFor(account.provider, account.instanceId),
            query: normalizedQuery,
            selectedModel: account.instanceId === activeInstanceId ? props.model : null,
          });

  // The rail leaves out the sibling accounts a locked thread can never open.
  const railTabs =
    lockedProvider !== null
      ? providerTabs.filter((providerTab) => providerTab.instanceId === activeInstanceId)
      : providerTabs;
  // The menu searches every agent at once; the rail counts each one's matches.
  const searchRowsByTab =
    normalizedQuery.length > 0
      ? new Map<ComposerModelPickerTab, PickerRow[]>([
          [STARRED_TAB, rowsForTab(STARRED_TAB, null)],
          ...railTabs.map(
            (providerTab) =>
              [
                providerTab.instanceId,
                providerTab.blocked ? [] : rowsForTab(providerTab.instanceId, providerTab),
              ] as const,
          ),
        ])
      : null;
  const matchCountFor = searchRowsByTab
    ? (target: ComposerModelPickerTab) => searchRowsByTab.get(target)?.length ?? 0
    : null;
  const shownTab = matchCountFor
    ? resolveModelMenuDisplayTab({
        tab,
        order: [...railTabs.map((providerTab) => providerTab.instanceId), STARRED_TAB],
        countFor: matchCountFor,
      })
    : tab;

  // A tab that is no longer offered falls back to the first visible account.
  const openProviderTab = railTabs.find((providerTab) => providerTab.instanceId === shownTab);
  const tabAccount = shownTab === STARRED_TAB ? null : (openProviderTab ?? railTabs[0] ?? null);
  const setupMessage = shownTab === STARRED_TAB ? null : (tabAccount?.setupMessage ?? null);
  // Load only the accounts represented in Starred, after the picker opens.
  const starredAccounts =
    isMenuOpen && shownTab === STARRED_TAB
      ? providerTabs.filter(
          (account) =>
            !account.blocked &&
            !account.setupMessage &&
            usableStarredModels.some(
              (entry) =>
                entry.provider === account.provider &&
                starredModelInstanceId(entry) === account.instanceId,
            ),
        )
      : [];

  // Signing in stays in the composer: the same isolated login Settings runs. It mounts
  // beside the menu, which closes as soon as the sign-in window takes focus.
  const [signInAccount, setSignInAccount] = useState<ProviderSignInAccount | null>(null);

  const openProviderSettings = () => {
    setMenuOpen(false);
    appHistory.push("/settings?section=providers");
  };

  const rows =
    setupMessage !== null
      ? []
      : tabAccount === null
        ? rowsForTab(STARRED_TAB, null)
        : rowsForTab(tabAccount.instanceId, tabAccount);
  const starredModelSlots = new Set(starredModels.map(starredModelSlotKey));

  // Commit a row: `patch` carries the traits to apply on top of the provider's options.
  // `keepOpen` leaves the panel up so the footer slider can tune the model just picked.
  const commitRow = (
    row: PickerRow,
    model: ModelSlug,
    patch: Record<string, unknown>,
    keepOpen = false,
  ) => {
    // A starred preset restores its own account; other rows run in their tab's account.
    const instanceId = (
      row.preset ? starredModelInstanceId(row.preset) : (row.instanceId ?? row.provider)
    ) as ProviderInstanceId;
    if (Object.keys(patch).length > 0) {
      props.onProviderModelChange(row.provider, model, {
        modelOptions: buildNextProviderOptions(
          row.provider,
          providerOptionsFor(row.provider),
          patch,
        ),
        instanceId,
      });
    } else {
      props.onProviderModelChange(row.provider, model, { instanceId });
    }
    if (keepOpen) {
      selectionCommittedWhileOpenRef.current = true;
      setMenuOpen(true);
      return;
    }
    selectionCommittedWhileOpenRef.current = false;
    setMenuOpen(false);
    props.onSelectionCommitted?.();
  };

  const selectRow = (row: PickerRow) => {
    if (props.disabled) return;
    const model = row.selectableModel;
    if (model === null) return;

    const selection = traitSelectionFor(row.provider, model, row.instanceId ?? row.provider);
    // Switching to a model with an effort ladder keeps the
    // panel open so the footer can adjust its effort, including after a preset is applied.
    // Picking the current selection again is the "done" gesture.
    const keepOpen = !row.selected && selection.effortLevels.length > 0;
    commitRow(
      row,
      model,
      row.preset
        ? buildStarredModelOptionsPatch({ provider: row.provider, selection, starred: row.preset })
        : {},
      keepOpen,
    );
  };

  // mod+1…9 picks a visible row. Registered on window capture because thread-jump
  // owns the same chord globally (the sidebar yields while this picker is open).
  const onShortcutKeyDown = useEffectEvent((event: KeyboardEvent) => {
    const rowIndex = modelPickerShortcutRowIndex(event);
    if (rowIndex === null) return;
    event.preventDefault();
    event.stopPropagation();
    const row = rows[rowIndex];
    if (row) selectRow(row);
  });
  useEffect(() => {
    if (!isMenuOpen) return;
    const listener = (event: KeyboardEvent) => onShortcutKeyDown(event);
    window.addEventListener("keydown", listener, { capture: true });
    return () => window.removeEventListener("keydown", listener, { capture: true });
  }, [isMenuOpen]);

  const isTabLoading =
    tabAccount !== null &&
    setupMessage === null &&
    (props.loadingModelProviders?.[tabAccount.provider] ?? false) &&
    rows.length === 0;
  const discoveryError =
    tabAccount === null ? undefined : props.discoveryErrorsByProvider?.[tabAccount.provider];

  const trigger = (
    <ComposerModelMenuTrigger
      provider={activeProvider}
      accountLabel={activeProviderTab?.name ? activeProviderTab.label : null}
      // The default account is implied; only another one is worth the room.
      accountName={activeProviderTab?.dotted ? activeProviderTab.name : null}
      accountAccentColor={activeProviderTab?.accentColor}
      modelLabel={composerModelDisplayName(activeProvider, modelLabel)}
      statusLabel={resolveComposerTraitStatusLabel(currentTraitSelection, t)}
      contextWindowLabel={activeProvider === "claudeAgent" ? props.contextWindowLabel : null}
      showsFastBadge={showsComposerFastModeBadge(currentTraitSelection)}
      showsUltrafastBadge={currentTraitSelection.ultrafastModeEnabled}
      fastModeNotice={activeProvider === "claudeAgent" ? props.fastModeNotice : null}
      collapseAccountName={props.collapseAccountName}
      hideContextWindowLabel={props.hideContextWindowLabel}
      disabled={props.disabled}
      isMenuOpen={isMenuOpen}
      shortcutLabel={props.shortcutLabel}
    />
  );
  // Rendered by the menu root, so it survives the popup closing.
  const guidedSignIn = signInAccount ? (
    <ProviderGuidedSignIn
      key={String(signInAccount.instanceId)}
      account={signInAccount}
      onClosed={() => setSignInAccount(null)}
    />
  ) : null;

  const backgroundAccounts = isMenuOpen
    ? (searchRowsByTab
        ? railTabs.filter((account) => !account.blocked && !account.setupMessage)
        : starredAccounts
      ).filter((account) => account.instanceId !== tabAccount?.instanceId)
    : [];
  return (
    <Menu
      open={isMenuOpen}
      onOpenChange={(nextOpen) => setMenuOpen(props.disabled ? false : nextOpen)}
    >
      {trigger}
      <ComposerModelMenuPanel
        tab={shownTab === STARRED_TAB ? STARRED_TAB : (tabAccount?.instanceId ?? STARRED_TAB)}
        account={tabAccount}
        providerTabs={railTabs}
        onTabChange={setTab}
        onAddProviders={lockedProvider === null ? openProviderSettings : undefined}
        query={query}
        onQueryChange={setQuery}
        searchInputRef={searchInputRef}
        matchCountFor={matchCountFor}
        totalMatches={
          searchRowsByTab
            ? [...searchRowsByTab.values()].reduce((sum, matches) => sum + matches.length, 0)
            : 0
        }
        rows={rows}
        onSelectFirst={() => {
          const firstRow = rows[0];
          if (firstRow) selectRow(firstRow);
        }}
        renderTile={(row, shortcutHint) => (
          <ComposerModelPickerTile
            key={row.key}
            row={row}
            shortcutHint={shortcutHint}
            providerOptions={providerOptionsFor(row.provider)}
            runtimeModels={runtimeModelsFor(row.provider, row.instanceId ?? row.provider)}
            prompt={promptFor(row.provider)}
            starredModelSlots={starredModelSlots}
            onSelect={selectRow}
            onToggleStar={toggleStarredModel}
            onUnstarModel={unstarModel}
          />
        )}
        loading={isTabLoading}
        setupMessage={setupMessage}
        discoveryError={discoveryError}
        selectionIssue={modelSelectionIssue}
        onSignIn={(account) => {
          setMenuOpen(false);
          setSignInAccount({
            provider: account.provider,
            instanceId: account.instanceId,
            label: account.label,
          });
        }}
        onOpenProviderSetup={openProviderSettings}
        onRefreshModels={onRefreshModels}
        backgroundAccounts={backgroundAccounts}
        footer={{
          provider: props.provider,
          providerInstanceId: props.selectedProviderInstanceId,
          threadId,
          model: props.model,
          runtimeModel: props.runtimeModel,
          runtimeAgents: props.runtimeAgents,
          modelOptions: props.modelOptions,
          prompt: props.prompt,
          onPromptChange: props.onPromptChange,
          fastModeNotice: props.provider === "claudeAgent" ? props.fastModeNotice : null,
        }}
      />
      {guidedSignIn}
    </Menu>
  );
}
