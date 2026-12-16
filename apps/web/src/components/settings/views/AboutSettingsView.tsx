// FILE: AboutSettingsView.tsx
// Purpose: Settings › About: application version information.
// Layer: Settings view
// Exports: AboutSettingsView

import { AboutSettingsSection } from "~/components/settings/AdvancedSettingsPanel";
import { SettingsPageBlock } from "~/components/settings/SettingsPageBlock";
import { settingsSectionBlockId } from "~/settingsPages";

export function AboutSettingsView(props: {
  /** "page": the About group on the System page. */
  readonly layout?: "page";
}) {
  if (props.layout === "page") {
    return (
      <SettingsPageBlock page="system" block="about" id={settingsSectionBlockId("about")}>
        <AboutSettingsSection layout="page" />
      </SettingsPageBlock>
    );
  }
  return (
    <div className="space-y-6">
      <AboutSettingsSection />
    </div>
  );
}
