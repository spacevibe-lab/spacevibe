// FILE: ConnectionsSettingsPanel.tsx
// Purpose: The Connections pane — three tabs: devices that control this computer,
//          computers this one controls, and SSH.
// Layer: Settings UI components
// Exports: ConnectionsSettingsPanel

import { useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import {
  SSH_HOSTS_BETA_FEATURE,
  desktopFlavorFromProtocol,
  isBetaFeatureEnabled,
} from "@spacevibe/shared/betaFeatures";

import { readExecutionContext } from "~/lib/hosts/executionContext";
import { isMacNavigatorPlatform } from "~/lib/utils";
import { SegmentedPicker } from "../SegmentedPicker";
import { Button } from "../ui/button";
import { ConnectionsOtherComputers } from "./ConnectionsOtherComputers";
import { ConnectionsThisComputer } from "./ConnectionsThisComputer";
import { ConnectionsSshHosts } from "./ConnectionsSshHost";
import { SettingsListRow, SettingsSection } from "./SettingsPanelPrimitives";

type ConnectionsTab = "this" | "others" | "ssh";

export function ConnectionsSettingsPanel({ active }: { active: boolean }) {
  const [tab, setTab] = useState<ConnectionsTab>("this");
  const capability = readExecutionContext()?.controller.capabilities;
  if (!active) return null;

  if (capability?.remoteConnections !== true)
    return (
      <SettingsSection title="Connections">
        <SettingsListRow
          title="Unavailable in this build"
          description={
            capability?.remoteUnavailableReason ??
            "Update the local controller to manage remote access."
          }
        />
      </SettingsSection>
    );

  const computerNoun = isMacNavigatorPlatform() ? "Mac" : "computer";
  return (
    <div className="space-y-6">
      <SegmentedPicker<ConnectionsTab>
        ariaLabel="Connections"
        variant="buttons"
        value={tab}
        onValueChange={setTab}
        options={[
          { value: "this", label: `Control this ${computerNoun}` },
          { value: "others", label: "Control other devices" },
          { value: "ssh", label: "SSH" },
        ]}
      />
      <div>
        {tab === "this" ? (
          <ConnectionsThisComputer computerNoun={computerNoun} />
        ) : tab === "others" ? (
          <ConnectionsOtherComputers />
        ) : (
          <ConnectionsSsh />
        )}
      </div>
    </div>
  );
}

function ConnectionsSsh() {
  const navigate = useNavigate();
  const flavor = desktopFlavorFromProtocol(window.location.protocol, import.meta.env.DEV);
  // Remote releases publish no SSH runtime; the server refuses SSH setup there too.
  const showSshSetup =
    !!window.desktopBridge &&
    flavor !== "remote" &&
    isBetaFeatureEnabled(SSH_HOSTS_BETA_FEATURE, flavor);
  return (
    <SettingsSection title="SSH">
      {showSshSetup ? <ConnectionsSshHosts /> : null}
      <SettingsListRow
        title="Link a headless machine"
        description="A machine without a browser prints a short code. Enter it here to link it to your account."
        actions={
          <Button
            size="xs"
            shape="capsule"
            variant="subtle"
            onClick={() => void navigate({ to: "/link" })}
          >
            Enter a code
          </Button>
        }
      />
      <SettingsListRow
        title="Port forwarding"
        description={
          <>
            Start SpaceVibe on the remote machine with{" "}
            <code className="font-mono text-ui-sm text-foreground">--ssh-forward-port</code>, then
            forward that port over SSH. SpaceVibe does not set up SSH keys or routes for you.
          </>
        }
      />
    </SettingsSection>
  );
}
