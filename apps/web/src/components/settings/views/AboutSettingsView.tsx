// FILE: AboutSettingsView.tsx
// Purpose: Settings › About: application version information.
// Layer: Settings view
// Exports: AboutSettingsView

import { AboutSettingsSection } from "~/components/settings/AdvancedSettingsPanel";

export function AboutSettingsView() {
  return (
    <div className="space-y-6">
      <AboutSettingsSection />
    </div>
  );
}
