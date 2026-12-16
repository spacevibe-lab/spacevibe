// FILE: BranchToolbar.tsx
// Purpose: Renders the chat thread's compact workspace controls, including the
// local usage popover, inline workspace handoff actions, and runtime access toggle.
import type {
  ProviderKind,
  ProviderModelDescriptor,
  ServerProviderStatus,
  ThreadId,
  RuntimeMode,
} from "@spacevibe/contracts";
import { HandIcon, Key01Icon, LockIcon, UnlockIcon, WorktreeIcon } from "~/lib/icons";
import { NamedIcon } from "~/lib/namedIcons";
import { useCallback, useMemo, useState, type ReactNode } from "react";
import { useAppSettings } from "~/appSettings";

import { newCommandId, cn } from "../lib/utils";
import { readNativeApi } from "../nativeApi";
import { useComposerDraftStore } from "../composerDraftStore";
import { useProviderUsageSummary } from "../hooks/useProviderUsageSummary";
import { resolveThreadEnvironmentPresentation } from "../lib/threadEnvironment";
import { runtimeModePresentation, providerModelSupportsAutoRuntimeMode } from "../lib/runtimeMode";
import { useStore } from "../store";
import {
  createAccountRateLimitThreadsSelector,
  createProjectSelector,
  createThreadShellSettingsSelector,
} from "../storeSelectors";
import {
  EnvMode,
  resolveAssociatedWorktreeMetadataAfterWorkspacePatch,
  resolveDraftEnvModeAfterBranchChange,
  resolveEffectiveEnvMode,
  resolveFixedLocalWorkspacePatch,
} from "./BranchToolbar.logic";
import {
  BranchToolbarBranchSelector,
  type BranchSelectorVariant,
} from "./BranchToolbarBranchSelector";
import { COMPOSER_PICKER_TRIGGER_TEXT_CLASS_NAME } from "./chat/composerPickerStyles";
import {
  COMPOSER_TILE_ICON_CLASS_NAME,
  COMPOSER_TILE_STATIC_CLASS_NAME,
  useComposerTiles,
} from "./chat/composerTiles";
import {
  ENVIRONMENT_ROW_CLASS_NAME,
  ENVIRONMENT_ROW_ICON_CLASS_NAME,
  EnvironmentRowBody,
} from "./chat/environment/EnvironmentRow";
import type { ContextWindowSnapshot } from "../lib/contextWindow";
import { ProviderUsagePanelContent } from "./ProviderUsagePanelContent";
import { ComposerPickerMenuPopup } from "./chat/ComposerPickerMenuPopup";
import { ComposerEnvironmentPicker } from "./chat/ComposerEnvironmentPicker";
import { Button } from "./ui/button";
import { Collapsible, CollapsiblePanel } from "./ui/collapsible";
import { DisclosureChevron } from "./ui/DisclosureChevron";
import { Tooltip, TooltipPopup, TooltipTrigger } from "./ui/tooltip";
import {
  Menu,
  MenuItem,
  MenuRadioGroup,
  MenuRadioItem,
  MenuSeparator,
  MenuTrigger,
} from "./ui/menu";
import type { ThreadWorkspacePatch } from "../types";
import { useTranslation } from "~/i18n";

function WorktreeGlyph({ className }: { className?: string }) {
  return <WorktreeIcon className={className} />;
}

/** The workspace composer's glyph for each permission level: closed, keyed, open. */
function TileRuntimeModeIcon({ mode }: { mode: RuntimeMode }) {
  const className = "size-3.5 shrink-0 opacity-100";
  return mode === "full-access" ? (
    <UnlockIcon className={cn(className, "text-[var(--runtime-full-access-accent)]")} />
  ) : mode === "auto" ? (
    <Key01Icon className={cn(className, "text-muted-foreground")} />
  ) : (
    <LockIcon className={cn(className, "text-muted-foreground")} />
  );
}

function RuntimeModeMenuItem({
  mode,
  provider,
  icon,
  accent = false,
}: {
  mode: RuntimeMode;
  provider: ProviderKind | undefined;
  icon: ReactNode;
  accent?: boolean;
}) {
  const { t } = useTranslation();
  const tiles = useComposerTiles();
  const presentation = runtimeModePresentation(mode, provider, t, { workspaceComposer: tiles });
  if (tiles) {
    return (
      <MenuRadioItem
        value={mode}
        preserveChildLayout
        closeOnClick
        className="runtime-mode-menu-item data-checked:bg-[var(--color-background-button-secondary-hover)]"
      >
        <span className="grid w-full min-w-0 flex-1 grid-cols-[0.875rem_minmax(0,1fr)] items-start gap-x-2">
          <span className="flex h-5 items-center justify-center">
            <TileRuntimeModeIcon mode={mode} />
          </span>
          <span className="flex min-w-0 flex-col">
            <span>{presentation.label}</span>
            {/* Secondary, not muted: the selected row's fill takes muted text under 4.5:1. */}
            <span className="text-ui-sm leading-snug font-normal text-[var(--color-text-foreground-secondary)]">
              {presentation.description}
            </span>
          </span>
        </span>
      </MenuRadioItem>
    );
  }
  return (
    <MenuRadioItem
      value={mode}
      preserveChildLayout
      closeOnClick
      className={cn(
        "runtime-mode-menu-item data-checked:bg-[var(--color-background-button-secondary-hover)]",
        accent &&
          "text-[var(--runtime-full-access-accent)] data-highlighted:text-[var(--runtime-full-access-accent)]",
      )}
    >
      <span className="grid w-full min-w-0 flex-1 grid-cols-[1.25rem_minmax(0,1fr)] items-start gap-x-3">
        <span className="flex h-5 items-center justify-center">{icon}</span>
        <span className="flex min-w-0 flex-col gap-0.5">
          <span>{presentation.label}</span>
          <span
            className={cn(
              "runtime-mode-menu-description text-ui leading-snug font-normal",
              accent ? "text-current" : "text-muted-foreground",
            )}
          >
            {presentation.description}
          </span>
        </span>
      </span>
    </MenuRadioItem>
  );
}

export interface BranchToolbarProps {
  threadId: ThreadId;
  className?: string;
  onEnvModeChange: (mode: EnvMode) => void;
  envLocked: boolean;
  threadDetailReady: boolean;
  onHandoffToWorktree?: () => void;
  onHandoffToLocal?: () => void;
  handoffBusy?: boolean;
  onCheckoutPullRequestRequest?: (reference: string) => void;
  onComposerFocusRequest?: () => void;
  // `toolbar` renders the compact composer-footer row; `panel` stacks the env and branch
  // pickers as full-width Environment panel rows that open downward.
  variant?: BranchSelectorVariant;
  // Keeps the Local/Worktree control visible while hiding Git-only branch UI for non-repo cwd.
  showBranchSelector?: boolean;
  // The new-chat landing tray swaps the Local/Worktree picker for its own Worktree checkbox.
  showEnvironmentPicker?: boolean;
  // Group-like containers bind the toolbar to one concrete local folder and
  // must not persist project/worktree metadata from branch selector actions.
  fixedLocalWorkspaceCwd?: string | null;
}

export interface RuntimeUsageControlsProps {
  provider?: ProviderKind | undefined;
  runtimeModel?: ProviderModelDescriptor | undefined;
  providerStatus?: ServerProviderStatus | null | undefined;
  runtimeMode?: RuntimeMode | undefined;
  activeRuntimeMode?: RuntimeMode | undefined;
  onRuntimeModeChange?: ((mode: RuntimeMode) => void) | undefined;
  contextWindow?: ContextWindowSnapshot | null | undefined;
  cumulativeCostUsd?: number | null | undefined;
  activeContextWindowLabel?: string | null | undefined;
  pendingContextWindowLabel?: string | null | undefined;
  className?: string | undefined;
  // Force icon-only rendering regardless of container width. Used when the
  // control is relocated outside the composer footer (which provides the
  // @container the responsive sr-only fallback depends on).
  hideLabel?: boolean | undefined;
}

export function RuntimeUsageControls({
  provider,
  runtimeModel,
  providerStatus,
  runtimeMode,
  activeRuntimeMode,
  onRuntimeModeChange,
  className,
  hideLabel: hideLabelProp,
}: RuntimeUsageControlsProps) {
  const { t } = useTranslation();
  const tiles = useComposerTiles();
  const [menuOpen, setMenuOpen] = useState(false);

  const autoModeAvailable =
    provider !== undefined &&
    providerModelSupportsAutoRuntimeMode(provider, runtimeModel, providerStatus);
  const runtimePresentation = runtimeModePresentation(
    runtimeMode ?? "approval-required",
    provider,
    t,
    { workspaceComposer: tiles },
  );
  const runtimeModePending = activeRuntimeMode !== undefined && activeRuntimeMode !== runtimeMode;
  const pendingDescription = runtimeModePending
    ? t("common:appliesNextTurnThisTurnStillUses", {
        value0: runtimeModePresentation(activeRuntimeMode, provider, t).label,
      })
    : "";
  const hideLabel = hideLabelProp ?? false;
  const tileLabel = runtimeModePending
    ? t("common:permissionsTooltipNextTurn", { value0: runtimePresentation.label })
    : t("common:permissionsTooltip", { value0: runtimePresentation.label });
  return (
    <div className={cn("flex items-center gap-1.5 text-muted-foreground", className)}>
      {runtimeMode && onRuntimeModeChange ? (
        <Menu {...(tiles ? { onOpenChange: setMenuOpen } : {})}>
          {tiles ? (
            <Tooltip>
              <TooltipTrigger
                render={
                  <MenuTrigger
                    render={
                      <Button
                        size="icon-sm"
                        variant="tile"
                        className={COMPOSER_TILE_ICON_CLASS_NAME}
                        aria-label={tileLabel}
                        data-composer-permission-tile={runtimeMode}
                      />
                    }
                  />
                }
              >
                <TileRuntimeModeIcon mode={runtimeMode} />
                {runtimeModePending ? (
                  <span
                    aria-hidden="true"
                    data-composer-permission-pending=""
                    className="absolute top-1 right-1 size-1.5 rounded-full bg-[var(--runtime-full-access-accent)]"
                  />
                ) : null}
              </TooltipTrigger>
              {menuOpen ? null : (
                <TooltipPopup side="top" sideOffset={6} variant="picker">
                  {tileLabel}
                </TooltipPopup>
              )}
            </Tooltip>
          ) : (
            <MenuTrigger
              render={
                <Button
                  size="sm"
                  variant="chrome"
                  className={cn(
                    "min-w-0 shrink-0 justify-start gap-1.5 whitespace-nowrap px-2 [&_svg]:mx-0 sm:px-2.5",
                    COMPOSER_PICKER_TRIGGER_TEXT_CLASS_NAME,
                    // Neutral label; only the shield carries the level's colour.
                    "text-[var(--color-text-foreground)]",
                  )}
                  title={t("common:clickToChangePermissions", {
                    value0: runtimePresentation.label,
                    value1: runtimePresentation.description,
                    value2: pendingDescription,
                  })}
                />
              }
            >
              <span className="inline-flex items-center gap-1.5">
                {runtimeMode === "full-access" ? (
                  <NamedIcon
                    name="shield-access"
                    className="size-3.5 shrink-0 text-[var(--runtime-full-access-accent)]"
                  />
                ) : runtimeMode === "auto" ? (
                  <NamedIcon
                    name="shield-code"
                    className="size-3.5 shrink-0 text-muted-foreground"
                  />
                ) : (
                  <HandIcon className="size-3.5 shrink-0 text-muted-foreground" />
                )}
                <span className={cn("truncate", hideLabel ? "sr-only" : "@max-[480px]:sr-only")}>
                  {runtimePresentation.label}
                  {runtimeModePending ? t("common:nextTurn") : ""}
                </span>
              </span>
            </MenuTrigger>
          )}
          <ComposerPickerMenuPopup
            align="start"
            side="top"
            className={
              tiles
                ? "runtime-mode-menu !w-[min(20rem,92vw)] !min-w-[min(20rem,92vw)]"
                : "runtime-mode-menu w-[26rem] min-w-[26rem]"
            }
          >
            <MenuRadioGroup
              className="flex flex-col gap-1"
              value={runtimeMode}
              onValueChange={(value) => {
                if (
                  !value ||
                  (value !== "full-access" && value !== "auto" && value !== "approval-required") ||
                  (value === "auto" && !autoModeAvailable) ||
                  value === runtimeMode
                ) {
                  return;
                }
                onRuntimeModeChange(value);
              }}
            >
              <RuntimeModeMenuItem
                mode="approval-required"
                provider={provider}
                icon={<HandIcon className="size-4 shrink-0" />}
              />
              {autoModeAvailable ? (
                <RuntimeModeMenuItem
                  mode="auto"
                  provider={provider}
                  icon={<NamedIcon name="shield-code" className="size-4 shrink-0" />}
                />
              ) : null}
              <RuntimeModeMenuItem
                mode="full-access"
                provider={provider}
                accent
                icon={<NamedIcon name="shield-access" className="size-4 shrink-0" />}
              />
            </MenuRadioGroup>
          </ComposerPickerMenuPopup>
        </Menu>
      ) : null}
    </div>
  );
}

export default function BranchToolbar({
  threadId,
  className,
  onEnvModeChange,
  envLocked,
  threadDetailReady,
  onHandoffToWorktree,
  onHandoffToLocal,
  handoffBusy: handoffBusyProp,
  onCheckoutPullRequestRequest,
  onComposerFocusRequest,
  variant: variantProp,
  showBranchSelector: showBranchSelectorProp,
  showEnvironmentPicker: showEnvironmentPickerProp,
  fixedLocalWorkspaceCwd,
}: BranchToolbarProps) {
  const { t } = useTranslation();
  const composerTiles = useComposerTiles();

  const handoffBusy = handoffBusyProp ?? false;
  const variant = variantProp ?? "toolbar";
  const showBranchSelector = showBranchSelectorProp ?? true;
  const showEnvironmentPicker = showEnvironmentPickerProp ?? true;
  const isPanel = variant === "panel";
  // The workspace composer reads branch first, then where the chat runs, and lays both
  // tiles out in its own wrapping row.
  const tiles = composerTiles && !isPanel;
  const setThreadWorkspaceAction = useStore((store) => store.setThreadWorkspace);
  const draftThread = useComposerDraftStore((store) => store.getDraftThread(threadId));
  const setDraftThreadContext = useComposerDraftStore((store) => store.setDraftThreadContext);
  const [rateLimitThreadsSelector] = useState(() => createAccountRateLimitThreadsSelector());
  const threads = useStore(rateLimitThreadsSelector);
  const { settings } = useAppSettings();

  // Settings and session only, never the transcript: subscribing to the whole thread
  // re-rendered the toolbar for every streamed token.
  const serverThread = useStore(
    useMemo(() => createThreadShellSettingsSelector(threadId), [threadId]),
  );
  const serverThreadSession = useStore((state) => state.threadSessionById?.[threadId] ?? null);
  const activeProjectId = serverThread?.projectId ?? draftThread?.projectId ?? null;
  const activeProject = useStore(
    useMemo(() => createProjectSelector(activeProjectId), [activeProjectId]),
  );
  const hasServerThread = serverThread !== undefined;
  const activeThreadId = serverThread?.id ?? (draftThread ? threadId : undefined);
  const activeThreadBranch = hasServerThread
    ? (serverThread.branch ?? null)
    : (draftThread?.branch ?? null);
  const activeWorktreePath = hasServerThread
    ? (serverThread.worktreePath ?? null)
    : (draftThread?.worktreePath ?? null);
  const activeWorkingDirectory = hasServerThread
    ? (serverThread.workingDirectory ?? null)
    : (draftThread?.workingDirectory ?? null);
  const activeProvider =
    serverThreadSession?.provider ?? serverThread?.modelSelection.provider ?? null;
  const usesFixedLocalWorkspace = fixedLocalWorkspaceCwd !== undefined;
  const branchCwd = usesFixedLocalWorkspace
    ? fixedLocalWorkspaceCwd
    : (activeWorktreePath ?? activeWorkingDirectory ?? activeProject?.cwd ?? null);
  const branchProjectCwd = usesFixedLocalWorkspace ? branchCwd : (activeProject?.cwd ?? null);
  const effectiveEnvMode = resolveEffectiveEnvMode({
    activeWorktreePath,
    hasServerThread,
    draftThreadEnvMode: draftThread?.envMode,
    serverThreadEnvMode: serverThread?.envMode,
  });
  const environmentPresentation = resolveThreadEnvironmentPresentation({
    envMode: effectiveEnvMode,
    worktreePath: activeWorktreePath,
  });

  const setThreadWorkspace = useCallback(
    (patch: ThreadWorkspacePatch) => {
      if (!activeThreadId) return;
      if (usesFixedLocalWorkspace) {
        const nextWorkspace = resolveFixedLocalWorkspacePatch({
          currentWorkingDirectory: activeWorkingDirectory,
          patch,
        });
        const nextWorkingDirectory = nextWorkspace.workingDirectory ?? null;
        if (nextWorkingDirectory === activeWorkingDirectory) {
          return;
        }

        const api = readNativeApi();
        if (serverThreadSession && api) {
          void api.orchestration
            .dispatchCommand({
              type: "thread.session.stop",
              commandId: newCommandId(),
              threadId: activeThreadId,
              createdAt: new Date().toISOString(),
            })
            .catch(() => undefined);
        }
        if (api && hasServerThread) {
          void api.orchestration.dispatchCommand({
            type: "thread.meta.update",
            commandId: newCommandId(),
            threadId: activeThreadId,
            ...nextWorkspace,
          });
        }
        if (hasServerThread) {
          setThreadWorkspaceAction(activeThreadId, nextWorkspace);
          return;
        }
        setDraftThreadContext(threadId, nextWorkspace);
        return;
      }

      const branch = patch.branch !== undefined ? patch.branch : activeThreadBranch;
      const worktreePath =
        patch.worktreePath !== undefined ? patch.worktreePath : activeWorktreePath;
      const nextEnvMode =
        patch.envMode !== undefined ? patch.envMode : worktreePath ? "worktree" : effectiveEnvMode;
      const nextAssociatedWorktree = resolveAssociatedWorktreeMetadataAfterWorkspacePatch({
        branch,
        worktreePath,
        existingAssociatedWorktreePath: serverThread?.associatedWorktreePath ?? null,
        existingAssociatedWorktreeBranch: serverThread?.associatedWorktreeBranch ?? null,
        existingAssociatedWorktreeRef: serverThread?.associatedWorktreeRef ?? null,
        ...(patch.associatedWorktreePath !== undefined
          ? { patchAssociatedWorktreePath: patch.associatedWorktreePath }
          : {}),
        ...(patch.associatedWorktreeBranch !== undefined
          ? { patchAssociatedWorktreeBranch: patch.associatedWorktreeBranch }
          : {}),
        ...(patch.associatedWorktreeRef !== undefined
          ? { patchAssociatedWorktreeRef: patch.associatedWorktreeRef }
          : {}),
      });
      const api = readNativeApi();
      // If the effective cwd is about to change, stop the running session so the
      // next message creates a new one with the correct cwd.
      if (serverThreadSession && worktreePath !== activeWorktreePath && api) {
        void api.orchestration
          .dispatchCommand({
            type: "thread.session.stop",
            commandId: newCommandId(),
            threadId: activeThreadId,
            createdAt: new Date().toISOString(),
          })
          .catch(() => undefined);
      }
      if (api && hasServerThread) {
        void api.orchestration.dispatchCommand({
          type: "thread.meta.update",
          commandId: newCommandId(),
          threadId: activeThreadId,
          envMode: nextEnvMode,
          branch,
          worktreePath,
          associatedWorktreePath: nextAssociatedWorktree.associatedWorktreePath,
          associatedWorktreeBranch: nextAssociatedWorktree.associatedWorktreeBranch,
          associatedWorktreeRef: nextAssociatedWorktree.associatedWorktreeRef,
        });
      }
      if (hasServerThread) {
        setThreadWorkspaceAction(activeThreadId, {
          envMode: nextEnvMode,
          branch,
          worktreePath,
          ...nextAssociatedWorktree,
        });
        return;
      }
      const nextDraftEnvMode = resolveDraftEnvModeAfterBranchChange({
        nextWorktreePath: worktreePath,
        currentWorktreePath: activeWorktreePath,
        effectiveEnvMode,
      });
      setDraftThreadContext(threadId, {
        branch,
        worktreePath,
        envMode: nextDraftEnvMode,
      });
    },
    [
      activeThreadId,
      activeThreadBranch,
      activeWorkingDirectory,
      serverThreadSession,
      activeWorktreePath,
      hasServerThread,
      setThreadWorkspaceAction,
      serverThread?.associatedWorktreePath,
      serverThread?.associatedWorktreeBranch,
      serverThread?.associatedWorktreeRef,
      setDraftThreadContext,
      threadId,
      effectiveEnvMode,
      usesFixedLocalWorkspace,
    ],
  );

  const canHandoffToWorktree = Boolean(
    !usesFixedLocalWorkspace &&
    hasServerThread &&
    envLocked &&
    !activeWorktreePath &&
    effectiveEnvMode === "local",
  );
  const canHandoffToLocal = Boolean(
    !usesFixedLocalWorkspace && hasServerThread && activeWorktreePath,
  );
  const canSwitchToWorktree = Boolean(
    !usesFixedLocalWorkspace && !envLocked && !activeWorktreePath && effectiveEnvMode === "local",
  );
  const canSwitchToLocal = Boolean(
    !usesFixedLocalWorkspace && !envLocked && effectiveEnvMode === "worktree",
  );
  const showEnvPicker = effectiveEnvMode === "local" || canSwitchToLocal;

  const usageSummary = useProviderUsageSummary({
    provider: activeProvider,
    threads,
    codexHomePath: settings.codexHomePath || null,
    fetchOpenUsageData: false,
  });
  const [rateLimitsOpen, setRateLimitsOpen] = useState(true);

  if (!activeThreadId || !activeProject) return null;

  const environmentControl = !showEnvironmentPicker ? null : showEnvPicker ? (
    <ComposerEnvironmentPicker
      environmentPresentation={environmentPresentation}
      onEnvModeChange={onEnvModeChange}
      canSwitchToWorktree={canSwitchToWorktree}
      canHandoffToLocal={canHandoffToLocal}
      canHandoffToWorktree={canHandoffToWorktree}
      onHandoffToLocal={onHandoffToLocal}
      onHandoffToWorktree={onHandoffToWorktree}
      handoffBusy={handoffBusy}
      isPanel={isPanel}
    >
      {/* Rate limits are noise while drafting a new chat — no session has run yet. */}
      {hasServerThread ? (
        <>
          <MenuSeparator />

          <Collapsible open={rateLimitsOpen} onOpenChange={setRateLimitsOpen}>
            <MenuItem closeOnClick={false} onClick={() => setRateLimitsOpen((open) => !open)}>
              <NamedIcon name="clock" className="size-3.5 text-muted-foreground" />
              <span className="min-w-0 flex-1 truncate">{t("common:rateLimitsRemaining")}</span>
              <DisclosureChevron open={rateLimitsOpen} className="text-muted-foreground" />
            </MenuItem>
            <CollapsiblePanel>
              <ProviderUsagePanelContent
                provider={activeProvider}
                rateLimits={usageSummary.rateLimits}
                usageLines={usageSummary.usageLines}
                notice={usageSummary.usageNotice}
                isLoading={usageSummary.isLoading}
                resetCredits={usageSummary.resetCredits}
                resetCreditsSurface="popover"
                learnMoreHref={usageSummary.learnMoreHref}
                showTitle={false}
                showLearnMore={true}
                className="px-2 pb-1 pt-1"
              />
            </CollapsiblePanel>
          </Collapsible>
        </>
      ) : null}
    </ComposerEnvironmentPicker>
  ) : isPanel ? (
    <div className={cn(ENVIRONMENT_ROW_CLASS_NAME, "cursor-default hover:bg-transparent")}>
      <EnvironmentRowBody
        icon={<WorktreeGlyph className={ENVIRONMENT_ROW_ICON_CLASS_NAME} />}
        label={environmentPresentation.shortLabel}
      />
    </div>
  ) : tiles ? (
    <span data-composer-run-in="" className={cn(COMPOSER_TILE_STATIC_CLASS_NAME, "shrink-0")}>
      <WorktreeGlyph className="size-3.5 text-muted-foreground" />
      {environmentPresentation.shortLabel}
    </span>
  ) : (
    <span className="inline-flex items-center gap-2 px-1.5 text-ui-sm font-normal text-muted-foreground">
      <WorktreeGlyph className="size-3.5" />
      {environmentPresentation.shortLabel}
    </span>
  );

  return (
    <div
      className={cn(
        isPanel
          ? "flex w-full flex-col gap-0.5"
          : tiles
            ? "contents"
            : "mx-auto flex w-full items-center justify-between px-3 pb-1.5 pt-1",
        !tiles && className,
      )}
    >
      <div
        className={
          isPanel
            ? "flex flex-col gap-0.5"
            : tiles
              ? "contents"
              : "flex w-full min-w-0 items-center gap-2"
        }
      >
        {tiles ? null : environmentControl}

        {showBranchSelector ? (
          /* ChatView stays mounted while the route switches threads. Reset the selector's
             optimistic checkout state at that boundary so a previous thread cannot paint its
             branch while the new thread's workspace query is resolving. */
          <BranchToolbarBranchSelector
            key={threadId}
            activeProjectCwd={branchProjectCwd ?? activeProject.cwd}
            activeThreadBranch={activeThreadBranch}
            activeWorktreePath={activeWorktreePath}
            branchCwd={branchCwd}
            effectiveEnvMode={effectiveEnvMode}
            envLocked={envLocked}
            hasServerThread={hasServerThread}
            isThreadSettled={serverThread?.settledAt != null || !threadDetailReady}
            onSetThreadWorkspace={setThreadWorkspace}
            variant={variant}
            {...(onCheckoutPullRequestRequest ? { onCheckoutPullRequestRequest } : {})}
            {...(onComposerFocusRequest ? { onComposerFocusRequest } : {})}
          />
        ) : null}
        {tiles ? environmentControl : null}
      </div>
    </div>
  );
}
