// FILE: SettingsResetSection.tsx
// Purpose: System › Reset: the one place that restores every setting on a page, with the
//          count of settings that differ from the defaults.
// Layer: Settings view
// Exports: SettingsResetSection

import { Button } from "~/components/ui/button";
import { SettingsPageBlock } from "~/components/settings/SettingsPageBlock";
import { SettingsRow, SettingsSection } from "~/components/settings/SettingsPanelPrimitives";
import { useTranslation } from "~/i18n";

export function SettingsResetSection(props: {
  readonly changedCount: number;
  readonly onRestore: () => void;
}) {
  const { t } = useTranslation();
  const changed = props.changedCount > 0;
  return (
    <SettingsPageBlock page="system" block="reset">
      <SettingsSection title="settings:system_reset" divided={false}>
        <SettingsRow
          title="settings:system_restoreEverySetting"
          description={
            <>
              {changed
                ? t("settings:system_restoreHint", { count: props.changedCount })
                : t("settings:system_restoreNothingHint")}
            </>
          }
          control={
            <Button size="sm" variant="outline" disabled={!changed} onClick={props.onRestore}>
              {t("settings:system_restore")}
            </Button>
          }
        />
      </SettingsSection>
    </SettingsPageBlock>
  );
}
