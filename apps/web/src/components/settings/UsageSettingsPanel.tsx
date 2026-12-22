// FILE: UsageSettingsPanel.tsx
// Purpose: The Usage pane holds settings only; the numbers live on the Usage page it links to.
// Layer: Settings UI components
// Exports: UsageSettingsPanel

import { useNavigate } from "@tanstack/react-router";
import { type ReactNode } from "react";

import { Button } from "~/components/ui/button";
import { useTranslation } from "~/i18n";

import { ProviderUsageSettingsPanel } from "./ProviderUsageSettingsPanel";
import { SettingsCard, SettingsListRow } from "./SettingsPanelPrimitives";

export function UsageSettingsPanel({
  overviewExtra,
}: {
  /** Settings that react to limits (warnings, auto-resume). */
  overviewExtra?: ReactNode;
}) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  return (
    <div className="space-y-6">
      <SettingsCard divided={false}>
        <SettingsListRow
          title={t("settings:usagePage_settingsRow")}
          description={t("settings:usagePage_openDescription")}
          actions={
            <Button variant="outline" size="sm" onClick={() => void navigate({ to: "/usage" })}>
              {t("settings:usagePage_open")}
            </Button>
          }
        />
      </SettingsCard>
      <ProviderUsageSettingsPanel />
      {overviewExtra}
    </div>
  );
}
