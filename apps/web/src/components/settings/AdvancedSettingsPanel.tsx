// FILE: AdvancedSettingsPanel.tsx
// Purpose: Own advanced settings state and workflows for auth and recovery, plus the
//          keybindings-file, app-tour, and About rows that other settings pages show.
// Layer: Settings UI components
// Exports: AdvancedSettingsPanel, KeybindingsFileSettingsSection, AppTourSettingsRow,
//          AboutSettingsSection

import { FOCUS_RING_CLASS_NAME } from "~/touchTargetStyles";
import { useQuery } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { useCallback, useState } from "react";

import { logoutCurrentBrowserSession } from "~/authLogout";
import { useFeatureTourStore } from "~/featureTour/store";
import { APP_VERSION } from "~/branding";
import { resolveAndPersistPreferredEditor } from "~/editorPreferences";
import { DisclosureChevron } from "~/components/ui/DisclosureChevron";
import { DisclosureRegion } from "~/components/ui/DisclosureRegion";
import { Button } from "~/components/ui/button";
import { toastManager } from "~/components/ui/toast";
import { ensureNativeApi, readNativeApi } from "~/nativeApi";
import { serverAuthSessionQueryOptions, serverConfigQueryOptions } from "~/lib/serverReactQuery";
import { cn } from "~/lib/utils";
import { SETTINGS_INSET_LIST_CLASS_NAME } from "~/settingsPanelStyles";
import { useRecoveryToolsOffered } from "~/hooks/useRecoveryToolsOffered";
import { useStore } from "~/store";
import { useSettingsRestoreSignal } from "./SettingControls";
import { SettingsRow, SettingsSection } from "./SettingsPanelPrimitives";
import { useTranslation } from "~/i18n";

/** The persisted `keybindings.json`, opened in the preferred editor. Shown on Keyboard shortcuts. */
export function KeybindingsFileSettingsSection(props: { resetEpoch: number }) {
  const { t } = useTranslation();
  const configQuery = useQuery(serverConfigQueryOptions());
  const [isOpeningKeybindings, setIsOpeningKeybindings] = useState(false);
  const [openKeybindingsError, setOpenKeybindingsError] = useState<string | null>(null);

  useSettingsRestoreSignal(props.resetEpoch, () => {
    setOpenKeybindingsError(null);
  });

  const keybindingsConfigPath = configQuery.data?.keybindingsConfigPath ?? null;
  const availableEditors = configQuery.data?.availableEditors;

  const openKeybindingsFile = useCallback(() => {
    if (!keybindingsConfigPath) return;
    setOpenKeybindingsError(null);
    setIsOpeningKeybindings(true);
    const editor = resolveAndPersistPreferredEditor(availableEditors ?? []);
    if (!editor) {
      setOpenKeybindingsError(t("settings:common_noAvailableEditors"));
      setIsOpeningKeybindings(false);
      return;
    }
    void ensureNativeApi()
      .shell.openInEditor(keybindingsConfigPath, editor)
      .catch((error) => {
        setOpenKeybindingsError(
          error instanceof Error ? error.message : t("settings:unableToOpenKeybindingsFile"),
        );
      })
      .finally(() => {
        setIsOpeningKeybindings(false);
      });
  }, [availableEditors, keybindingsConfigPath, t]);

  return (
    <SettingsSection title="settings:shortcuts_keybindingsFile">
      <SettingsRow
        id="setting-keybindings"
        title="common:advanced_keybindings"
        description="settings:openThePersistedKeybindingsJsonFileToEditAdvanced"
        status={
          <>
            <span className="block break-all font-mono text-ui-sm text-foreground">
              {keybindingsConfigPath ?? t("settings:advanced_resolvingKeybindingsPath")}
            </span>
            {openKeybindingsError ? (
              <span className="mt-1 block text-destructive">{openKeybindingsError}</span>
            ) : (
              <span className="mt-1 block">{t("settings:advanced_opensInEditor")}</span>
            )}
          </>
        }
        control={
          <Button
            size="xs"
            variant="outline"
            disabled={!keybindingsConfigPath || isOpeningKeybindings}
            onClick={openKeybindingsFile}
          >
            {isOpeningKeybindings
              ? t("settings:advanced_opening")
              : t("settings:advanced_openFile")}
          </Button>
        }
      />
    </SettingsSection>
  );
}

/** Replays the feature tour. Shown under General › Getting started. */
export function AppTourSettingsRow(props: { readonly layout?: "page" }) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const page = props.layout === "page";
  return (
    <SettingsRow
      id="setting-app-tour"
      title="settings:appTour"
      description={page ? undefined : "settings:appTourDescription"}
      control={
        <Button
          size="sm"
          variant="outline"
          onClick={() => {
            // The tour points at the workspace's sidebar and rail, so leave Settings
            // first; the chat sidebar is not mounted here.
            void navigate({ to: "/" }).then(() => useFeatureTourStore.getState().open());
          }}
        >
          {page ? t("settings:system_start") : t("settings:replayAppTour")}
        </Button>
      }
    />
  );
}

/** Application version information. Shown on the About page. */
export function AboutSettingsSection(props: { readonly layout?: "page" }) {
  return (
    <SettingsSection
      title="settings:advanced_about"
      {...(props.layout === "page" ? { divided: false } : {})}
    >
      <SettingsRow
        id="setting-version"
        title="settings:advanced_version"
        description="settings:advanced_versionDescription"
        control={
          <code className="text-ui leading-snug font-medium text-muted-foreground">
            {APP_VERSION}
          </code>
        }
      />
    </SettingsSection>
  );
}

export function AdvancedSettingsPanel(props: {
  active: boolean;
  resetEpoch: number;
  /** "page": the System page's Repair group, shown only when a repair action applies. */
  layout?: "page";
}) {
  const { t } = useTranslation();

  const authSessionQuery = useQuery(serverAuthSessionQueryOptions());
  const syncServerReadModel = useStore((store) => store.syncServerReadModel);
  const shouldOfferRecoveryTools = useRecoveryToolsOffered();

  const [isRepairingLocalState, setIsRepairingLocalState] = useState(false);
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const [showRecoveryTools, setShowRecoveryTools] = useState(false);

  useSettingsRestoreSignal(props.resetEpoch, () => {
    setShowRecoveryTools(false);
  });

  const repairLocalState = useCallback(async () => {
    if (isRepairingLocalState) return;
    const api = readNativeApi() ?? ensureNativeApi();
    const confirmed = await api.dialogs.confirm(
      [
        "Repair local state?",
        "This rebuilds local project indexes and refreshes project snapshots.",
        "It keeps existing chats in place, but it may take a moment.",
      ].join("\n"),
    );
    if (!confirmed) return;

    setIsRepairingLocalState(true);
    await api.orchestration
      .repairState()
      .then((snapshot) => {
        syncServerReadModel(snapshot);
        toastManager.add({
          type: "success",
          title: t("settings:localStateRepaired"),
          description: t("settings:projectIndexesWereRebuiltWithoutClearingExistingChats"),
        });
      })
      .catch((error: unknown) => {
        toastManager.add({
          type: "error",
          title: t("settings:advanced_repairFailed"),
          description:
            error instanceof Error ? error.message : t("settings:unableToRepairLocalState"),
        });
      })
      .finally(() => {
        setIsRepairingLocalState(false);
      });
  }, [isRepairingLocalState, syncServerReadModel, t]);

  const logoutCurrentSession = useCallback(async () => {
    if (isLoggingOut) return;
    const api = readNativeApi() ?? ensureNativeApi();
    setIsLoggingOut(true);
    const result = await logoutCurrentBrowserSession({
      confirm: () => api.dialogs.confirm(t("settings:signOutThisBrowserItsSessionAndEveryLive")),
      logout: () => api.server.logoutAuthSession(),
      navigate: (path) => window.location.assign(path),
      onError: (error) =>
        toastManager.add({
          type: "error",
          title: t("settings:signOutFailed"),
          description:
            error instanceof Error ? error.message : t("settings:unableToRevokeThisSession"),
        }),
    });
    if (result !== "redirecting") setIsLoggingOut(false);
  }, [isLoggingOut, t]);

  if (!props.active) return null;

  const page = props.layout === "page";
  // A page row's buttons share the 28px of its other rows; the legacy panel keeps its own.
  const rowButtonSize = page ? "sm" : "xs";
  const authenticated = authSessionQuery.data?.authenticated === true;
  const thisBrowserRow = authenticated ? (
    <SettingsRow
      id="setting-this-browser"
      title="settings:thisBrowser"
      description="settings:revokeThisBrowserSessionAndCloseEveryLiveSpaceVibe"
      status={`Authenticated as ${authSessionQuery.data?.role ?? "client"}.`}
      control={
        <Button
          size={rowButtonSize}
          variant="destructive-outline"
          disabled={isLoggingOut}
          onClick={() => void logoutCurrentSession()}
        >
          {isLoggingOut ? t("settings:signingOut") : t("settings:signOut")}
        </Button>
      }
    />
  ) : null;
  const recoveryToolsRow = (
    <SettingsRow
      id="setting-recovery-tools"
      title="settings:advanced_recoveryTools"
      description="settings:advanced_recoveryToolsDescription"
      // On a page the row shows only when it applies, so it needs no reason.
      status={
        page
          ? undefined
          : shouldOfferRecoveryTools
            ? "Visible because projects exist but no chat history is currently available."
            : "Shown automatically only when recovery actions are relevant."
      }
      control={
        <Button
          size={rowButtonSize}
          variant="outline"
          disabled={!shouldOfferRecoveryTools || isRepairingLocalState}
          onClick={() => void repairLocalState()}
        >
          {isRepairingLocalState
            ? t("settings:advanced_repairing")
            : t("settings:advanced_repairState")}
        </Button>
      }
    >
      {shouldOfferRecoveryTools ? (
        <div className="mt-3 border-t border-border pt-3">
          <button
            type="button"
            className={cn(
              "flex w-full items-center justify-between rounded-sm text-left",
              FOCUS_RING_CLASS_NAME,
            )}
            aria-expanded={showRecoveryTools}
            onClick={() => setShowRecoveryTools((current) => !current)}
          >
            <span className="text-ui leading-snug font-medium text-muted-foreground">
              {t("settings:advanced_whatThisDoes")}
            </span>
            <DisclosureChevron
              open={showRecoveryTools}
              className="size-4 shrink-0 text-muted-foreground"
            />
          </button>
          <DisclosureRegion
            open={showRecoveryTools}
            contentClassName={cn(
              "mt-3 px-3 py-3 text-ui leading-snug text-muted-foreground",
              SETTINGS_INSET_LIST_CLASS_NAME,
            )}
          >
            <div>{t("settings:advanced_recoveryDetail")}</div>
          </DisclosureRegion>
        </div>
      ) : null}
    </SettingsRow>
  );

  if (page) {
    // One Repair group on System, drawn only where one of its rows applies.
    if (!thisBrowserRow && !shouldOfferRecoveryTools) return null;
    return (
      <SettingsSection title="settings:system_repair" divided={false}>
        {thisBrowserRow}
        {shouldOfferRecoveryTools ? recoveryToolsRow : null}
      </SettingsSection>
    );
  }

  return (
    <div className="space-y-6">
      {thisBrowserRow ? (
        <SettingsSection title="settings:session">{thisBrowserRow}</SettingsSection>
      ) : null}

      <SettingsSection title="settings:advanced_developerTools">{recoveryToolsRow}</SettingsSection>
    </div>
  );
}
