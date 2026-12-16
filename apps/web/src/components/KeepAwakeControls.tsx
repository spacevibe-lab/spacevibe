import type { KeepAwakeMode, ServerKeepAwakeState } from "@spacevibe/contracts";
import type { ReactNode } from "react";

import { useDesktopKeepAwake, type DesktopKeepAwake } from "~/hooks/useDesktopKeepAwake";
import { remoteAccessErrorMessage } from "~/lib/hosts/remoteAccess";
import { localizedKeepAwakeModeOptions, keepAwakeStatusLabel } from "~/lib/keepAwake";
import { SettingResetButton, SettingsSegmentedControl } from "./settings/SettingControls";
import { SettingsRow, SettingsSection } from "./settings/SettingsPanelPrimitives";
import { Switch } from "./ui/switch";
import { toastManager } from "./ui/toast";
import { useTranslation } from "~/i18n";

export function KeepAwakeSettingsSection({
  state,
  mode,
  defaultMode,
  onSelectMode,
  title,
  extraRows,
}: {
  state: ServerKeepAwakeState | null;
  mode: KeepAwakeMode;
  defaultMode: KeepAwakeMode;
  onSelectMode: (mode: KeepAwakeMode) => void;
  /** Section heading key (Settings › General › Power). */
  title: string;
  /** Further power rows in the same card (the desktop's remote-access keep-awake). */
  extraRows?: ReactNode;
}) {
  const { t } = useTranslation();

  if (!state?.available) {
    return extraRows ? <SettingsSection title={t(title)}>{extraRows}</SettingsSection> : null;
  }
  return (
    <SettingsSection title={t(title)}>
      <KeepAwakeRow
        state={state}
        mode={mode}
        defaultMode={defaultMode}
        onSelectMode={onSelectMode}
      />
      {extraRows}
    </SettingsSection>
  );
}

/**
 * Keep computer awake: Always, While agents work or Never. Draws nothing when this computer
 * cannot hold itself awake. On a page its live state is the hint.
 */
export function KeepAwakeRow({
  state,
  mode,
  defaultMode,
  onSelectMode,
  layout,
}: {
  state: ServerKeepAwakeState | null;
  mode: KeepAwakeMode;
  defaultMode: KeepAwakeMode;
  onSelectMode: (mode: KeepAwakeMode) => void;
  layout?: "page";
}) {
  const { t } = useTranslation();
  const options = localizedKeepAwakeModeOptions(t);
  if (!state?.available) return null;
  const status = state.error ?? keepAwakeStatusLabel(state, t);
  return (
    <SettingsRow
      id="setting-keep-computer-awake"
      title={t("settings:keepAwakeTitle")}
      description={layout === "page" ? status : t("settings:keepAwakeDescription")}
      {...(layout === "page" ? {} : { status })}
      resetAction={
        mode !== defaultMode ? (
          <SettingResetButton
            label={t("common:keepComputerAwake2")}
            onClick={() => onSelectMode(defaultMode)}
          />
        ) : null
      }
      control={
        <SettingsSegmentedControl
          value={mode}
          onValueChange={onSelectMode}
          ariaLabel={t("settings:keepAwakeTitle")}
          options={options}
        />
      }
    />
  );
}

/**
 * The desktop app's own keep-awake: stay up while plugged in so devices that control this
 * computer can reach it. Lives next to the agent keep-awake under General › Power.
 */
export function RemoteAccessKeepAwakeRow({ keepAwake }: { keepAwake: DesktopKeepAwake }) {
  const { t } = useTranslation();
  const state = keepAwake.state;
  if (!state) return null;
  return (
    <SettingsRow
      id="setting-stay-awake-for-remote-access"
      title="settings:keepAwake_remoteTitle"
      description="settings:keepAwake_remoteDescription"
      status={state.enabled && state.onBattery ? t("settings:keepAwake_remotePaused") : undefined}
      control={
        <Switch
          checked={state.enabled}
          aria-label={t("settings:keepAwake_remoteTitle")}
          onCheckedChange={(next) =>
            void keepAwake.setEnabled(next).catch((cause: unknown) =>
              toastManager.add({
                type: "error",
                title: t("settings:keepAwake_remoteFailed"),
                description: remoteAccessErrorMessage(
                  cause,
                  t("settings:keepAwake_remoteTryAgain"),
                ),
              }),
            )
          }
        />
      }
    />
  );
}

/**
 * The Devices page's Power group: the remote-access keep-awake, which only matters to a
 * computer that other devices reach. Draws nothing outside the desktop app.
 */
export function RemoteAccessPowerSection() {
  const keepAwake = useDesktopKeepAwake();
  if (!keepAwake.state) return null;
  return (
    <SettingsSection title="settings:general_power" divided={false}>
      <RemoteAccessKeepAwakeRow keepAwake={keepAwake} />
    </SettingsSection>
  );
}
