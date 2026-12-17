// FILE: githubProvisioningCapability.ts
// Purpose: Whether the connected server can clone a GitHub repository into a new project, for the
//          clone rows of the new-project picker and the send path that runs the clone.
// Layer: Web logic
// Exports: readGitHubProvisioningAvailable, useGitHubProvisioningAvailable

import { WS_GITHUB_PROJECT_PROVISIONING_CAPABILITY } from "@spacevibe/contracts";
import { useSyncExternalStore } from "react";

import { onNativeApiServerCapabilitiesChange, readNativeApiServerCapability } from "../nativeApi";

export function readGitHubProvisioningAvailable(): boolean {
  return readNativeApiServerCapability(WS_GITHUB_PROJECT_PROVISIONING_CAPABILITY);
}

const readServerSnapshot = () => false;

export function useGitHubProvisioningAvailable(): boolean {
  return useSyncExternalStore(
    onNativeApiServerCapabilitiesChange,
    readGitHubProvisioningAvailable,
    readServerSnapshot,
  );
}
