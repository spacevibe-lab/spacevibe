// FILE: GeneralSettingsView.tsx
// Purpose: Settings › General: defaults for new chats, power, time format, and the tours.
// Layer: Settings view
// Exports: GeneralSettingsView, NewThreadsSettingRow

import { type AppSettingsBinding } from "~/appSettings";
import {
  KeepAwakeRow,
  KeepAwakeSettingsSection,
  RemoteAccessKeepAwakeRow,
} from "~/components/KeepAwakeControls";
import { AppTourSettingsRow } from "~/components/settings/AdvancedSettingsPanel";
import { DefaultNewChatAccountRow } from "~/components/settings/accounts/DefaultNewChatAccountRow";
import { SettingResetButton, SettingsSelectControl } from "~/components/settings/SettingControls";
import { SettingsPageBlock } from "~/components/settings/SettingsPageBlock";
import { SettingsRow, SettingsSection } from "~/components/settings/SettingsPanelPrimitives";
import { Button } from "~/components/ui/button";
import { SelectItem } from "~/components/ui/select";
import { useDesktopKeepAwake } from "~/hooks/useDesktopKeepAwake";
import { useKeepAwakeState } from "~/hooks/useKeepAwakeState";
import { useTranslation } from "~/i18n";
import { useOnboardingDialogStore } from "~/onboarding/onboardingDialogStore";

const TIMESTAMP_FORMAT_LABELS = {
  locale: "common:theme_systemDefault",
  "12-hour": "settings:12Hour",
  "24-hour": "settings:timestamp_24hour",
} as const;

/** Where a new chat starts: this folder or a new worktree. Chats draws it on a page too. */
export function NewThreadsSettingRow(props: AppSettingsBinding & { readonly layout?: "page" }) {
  const { settings, defaults, updateSettings } = props;
  const { t } = useTranslation();
  return (
    <SettingsRow
      id="setting-new-threads"
      title="settings:general_newThreads"
      description={
        props.layout === "page"
          ? "settings:chats_newThreadsHint"
          : "settings:pickTheDefaultWorkspaceModeForNewlyCreatedDraft"
      }
      resetAction={
        settings.defaultThreadEnvMode !== defaults.defaultThreadEnvMode ? (
          <SettingResetButton
            label={t("settings:newThreads")}
            onClick={() =>
              updateSettings({
                defaultThreadEnvMode: defaults.defaultThreadEnvMode,
              })
            }
          />
        ) : null
      }
      control={
        <SettingsSelectControl
          value={settings.defaultThreadEnvMode}
          onValueChange={(value) => {
            if (value !== "local" && value !== "worktree") return;
            updateSettings({
              defaultThreadEnvMode: value,
            });
          }}
          ariaLabel={t("settings:general_defaultThreadMode")}
          valueContent={
            settings.defaultThreadEnvMode === "worktree"
              ? t("chat:general_newWorktree")
              : t("computer:worktreeMode_local")
          }
        >
          <SelectItem hideIndicator value="local">
            {t("computer:worktreeMode_local")}
          </SelectItem>
          <SelectItem hideIndicator value="worktree">
            {t("chat:general_newWorktree")}
          </SelectItem>
        </SettingsSelectControl>
      }
    />
  );
}

export function GeneralSettingsView(
  props: AppSettingsBinding & {
    /**
     * "page" draws General's groups on the System page (`settings-pages` switch): General
     * (keep awake, time format) and Getting started. New chats moves to Chats and the
     * remote-access keep-awake to Devices.
     */
    readonly layout?: "page";
  },
) {
  const { layout, ...binding } = props;
  const { settings, defaults, updateSettings } = binding;
  const { t } = useTranslation();
  const keepAwake = useKeepAwakeState();
  const desktopKeepAwake = useDesktopKeepAwake();
  const page = layout === "page";
  const timeFormatRow = (
    <SettingsRow
      id="setting-time-format"
      title="settings:changed_timeFormat"
      description={page ? undefined : "settings:systemDefaultFollowsYourBrowserOrOSClockPreference"}
      resetAction={
        settings.timestampFormat !== defaults.timestampFormat ? (
          <SettingResetButton
            label={t("settings:timeFormat")}
            onClick={() =>
              updateSettings({
                timestampFormat: defaults.timestampFormat,
              })
            }
          />
        ) : null
      }
      control={
        <SettingsSelectControl
          value={settings.timestampFormat}
          onValueChange={(value) => {
            if (value !== "locale" && value !== "12-hour" && value !== "24-hour") {
              return;
            }
            updateSettings({
              timestampFormat: value,
            });
          }}
          ariaLabel={t("settings:timestampFormat")}
          triggerClassName="w-full sm:w-40"
          valueContent={t(TIMESTAMP_FORMAT_LABELS[settings.timestampFormat])}
        >
          <SelectItem hideIndicator value="locale">
            {t(TIMESTAMP_FORMAT_LABELS.locale)}
          </SelectItem>
          <SelectItem hideIndicator value="12-hour">
            {t(TIMESTAMP_FORMAT_LABELS["12-hour"])}
          </SelectItem>
          <SelectItem hideIndicator value="24-hour">
            {t(TIMESTAMP_FORMAT_LABELS["24-hour"])}
          </SelectItem>
        </SettingsSelectControl>
      }
    />
  );
  const welcomeTourRow = (
    <SettingsRow
      id="setting-welcome-tour"
      title="settings:welcomeTour"
      description={page ? undefined : "settings:replayTheFirstRunSetupFeatureTourProviderSelection"}
      control={
        <Button variant="outline" onClick={() => useOnboardingDialogStore.getState().openDialog()}>
          {page ? t("settings:system_replay") : t("settings:openWelcomeTour")}
        </Button>
      }
    />
  );

  if (page) {
    return (
      <>
        <SettingsPageBlock page="system" block="general">
          <SettingsSection title="settings:nav_general" divided={false}>
            <KeepAwakeRow
              layout="page"
              state={keepAwake}
              mode={settings.keepAwakeMode}
              defaultMode={defaults.keepAwakeMode}
              onSelectMode={(keepAwakeMode) => updateSettings({ keepAwakeMode })}
            />
            {timeFormatRow}
          </SettingsSection>
        </SettingsPageBlock>
        <SettingsPageBlock page="system" block="gettingStarted">
          <SettingsSection title="settings:general_gettingStarted" divided={false}>
            {welcomeTourRow}
            <AppTourSettingsRow layout="page" />
          </SettingsSection>
        </SettingsPageBlock>
      </>
    );
  }

  return (
    <div className="space-y-6">
      <SettingsSection title="settings:general_newChats">
        <DefaultNewChatAccountRow
          settings={settings}
          defaults={defaults}
          updateSettings={updateSettings}
        />

        <NewThreadsSettingRow {...binding} />
      </SettingsSection>

      <KeepAwakeSettingsSection
        title="settings:general_power"
        state={keepAwake}
        mode={settings.keepAwakeMode}
        defaultMode={defaults.keepAwakeMode}
        onSelectMode={(keepAwakeMode) => updateSettings({ keepAwakeMode })}
        extraRows={
          desktopKeepAwake.state ? <RemoteAccessKeepAwakeRow keepAwake={desktopKeepAwake} /> : null
        }
      />

      <SettingsSection title="settings:general_time">{timeFormatRow}</SettingsSection>

      <SettingsSection title="settings:general_gettingStarted">
        {welcomeTourRow}
        <AppTourSettingsRow />
      </SettingsSection>
    </div>
  );
}
