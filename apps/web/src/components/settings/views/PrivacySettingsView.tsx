// FILE: PrivacySettingsView.tsx
// Purpose: Settings › Privacy: what SpaceVibe may read on this computer (Safari sign-ins for
//          the in-app browser).
// Layer: Settings view
// Exports: PrivacySettingsView

import { SafariAccessSetupButton, useSafariAccessInfo } from "~/components/SafariAccessOnboarding";
import { SettingsPageBlock } from "~/components/settings/SettingsPageBlock";
import { SettingsRow, SettingsSection } from "~/components/settings/SettingsPanelPrimitives";
import { settingsSectionBlockId } from "~/settingsPages";

export function PrivacySettingsView(props: {
  /** "page": a Privacy group on the System page, drawn only where there is something to set. */
  readonly layout?: "page";
}) {
  if (props.layout === "page") return <PrivacyPageGroup />;
  return (
    <div className="space-y-6">
      <SafariAccessSetupButton />
    </div>
  );
}

function PrivacyPageGroup() {
  const info = useSafariAccessInfo();
  // The anchor renders from the first frame so a `?section=privacy` link finds it while the
  // desktop answers; the block hides itself while it is empty.
  return (
    <SettingsPageBlock page="system" block="privacy" id={settingsSectionBlockId("privacy")}>
      {info?.supported ? (
        <SettingsSection
          title="settings:system_privacy"
          description="settings:system_privacyHint"
          divided={false}
        >
          <SettingsRow
            title="settings:system_safariSignIns"
            description={
              info.fullDiskAccess === "granted"
                ? "settings:system_safariSignInsOn"
                : "settings:system_safariSignInsOff"
            }
            control={<SafariAccessSetupButton />}
          />
        </SettingsSection>
      ) : null}
    </SettingsPageBlock>
  );
}
