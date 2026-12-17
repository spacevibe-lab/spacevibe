// FILE: AboutSettingsView.tsx
// Purpose: System › About: the application version.
// Layer: Settings view
// Exports: AboutSettingsView

import { AboutSettingsSection } from "~/components/settings/AdvancedSettingsPanel";
import { SettingsPageBlock } from "~/components/settings/SettingsPageBlock";
import { settingsSectionBlockId } from "~/settingsPages";

export function AboutSettingsView() {
  return (
    <SettingsPageBlock page="system" block="about" id={settingsSectionBlockId("about")}>
      <AboutSettingsSection />
    </SettingsPageBlock>
  );
}
