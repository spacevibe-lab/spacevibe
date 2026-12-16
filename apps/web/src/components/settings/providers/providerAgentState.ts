// FILE: providerAgentState.ts
// Purpose: What one agent's row or card shows about its setup, picker visibility and CLI
//          version: the labels, the update button, and the setup message. Shared by the
//          Agents list row and the Agents page card so both read a status the same way.
// Layer: Settings UI logic
// Exports: providerAgentState, ProviderAgentState, ProviderAgentStateInput

import type {
  ProviderInstanceId,
  ProviderKind,
  ServerProviderStatus,
  ServerSettings,
} from "@spacevibe/contracts";

import type { AppSettings } from "~/appSettings";
import { t } from "~/i18n";
import { providerStatusInstanceKey } from "~/lib/providerAvailability";
import {
  isProviderLatestVersionKnowable,
  isProviderUpdateActive,
  shouldOfferProviderUpdateAction,
  shouldPromptProviderUpdate,
  shouldShowProviderUpdateStatus,
} from "~/providerUpdates";

import {
  formatProviderVersion,
  providerUpdateStatusLabel,
  providerVersionLabel,
} from "./providerUpdateLabels";

export interface ProviderAgentStateInput {
  readonly provider: ProviderKind;
  readonly settings: Pick<AppSettings, "enableProviderUpdateChecks">;
  readonly hiddenProviderSet: ReadonlySet<ProviderKind>;
  readonly serverSettings: Pick<
    ServerSettings,
    "providers" | "providerInstances" | "enableProviderUpdateChecks"
  > | null;
  /** The provider's best usable status across its accounts; drives setup and the picker. */
  readonly setupStatus: ServerProviderStatus | undefined;
  /** The default instance's status; drives the CLI version and updates. */
  readonly providerStatus: ServerProviderStatus | undefined;
  readonly statusReconciled: boolean;
  readonly updatingProviders: ReadonlySet<ProviderInstanceId>;
}

export interface ProviderAgentState {
  readonly isChecking: boolean;
  readonly isAvailable: boolean;
  readonly isShownInPicker: boolean;
  readonly showProviderUpdateStatus: boolean;
  readonly updateAdvisory: ServerProviderStatus["versionAdvisory"];
  /** "Current 1.2.3", "1.2.3 → 1.3.0" and the like; null when there is nothing to say. */
  readonly providerUpdateLabel: string | null;
  /** The card's version: "v1.2.3", "v1.2.3 → v1.3.0" or the update in progress. */
  readonly versionLabel: string | null;
  readonly updateActive: boolean;
  readonly showUpdateButton: boolean;
  /** Self-updating CLIs never report a latest version, so their update stays in the details. */
  readonly showSelfManagedUpdate: boolean;
  readonly setupMessage: string | null;
}

export function providerAgentState(
  input: ProviderAgentStateInput,
  translate: typeof t = t,
): ProviderAgentState {
  const isChecking = !input.statusReconciled || input.setupStatus === undefined;
  const isAvailable = input.setupStatus?.available === true;
  const isShownInPicker = isAvailable && !input.hiddenProviderSet.has(input.provider);

  const providerStatus = input.providerStatus;
  const showProviderUpdateStatus = providerStatus
    ? shouldShowProviderUpdateStatus({
        provider: providerStatus,
        hiddenProviderSet: input.hiddenProviderSet,
        serverSettings: input.serverSettings,
      })
    : false;
  const updateAdvisory = providerStatus?.versionAdvisory;
  const providerUpdateSuppressed =
    updateAdvisory?.status === "behind_latest" && !showProviderUpdateStatus;
  const currentProviderVersion = formatProviderVersion(providerStatus?.version);
  const providerUpdateLabel = providerStatus
    ? !input.settings.enableProviderUpdateChecks
      ? currentProviderVersion
        ? translate("settings:current", { value0: currentProviderVersion })
        : null
      : providerUpdateSuppressed
        ? null
        : providerUpdateStatusLabel(providerStatus)
    : null;
  // The card keeps the version when an update is not shown, as it does when not signed in.
  const versionLabel = providerStatus
    ? !input.settings.enableProviderUpdateChecks || providerUpdateSuppressed
      ? currentProviderVersion
      : providerVersionLabel(providerStatus)
    : null;
  const updateActive = Boolean(
    (providerStatus && isProviderUpdateActive(providerStatus)) ||
    input.updatingProviders.has(
      providerStatus ? providerStatusInstanceKey(providerStatus) : input.provider,
    ),
  );
  const showUpdateButton = providerStatus
    ? shouldPromptProviderUpdate(providerStatus) &&
      (showProviderUpdateStatus || updateAdvisory?.status === "unknown")
    : false;
  const showSelfManagedUpdate = providerStatus
    ? shouldOfferProviderUpdateAction(providerStatus) &&
      !isProviderLatestVersionKnowable(providerStatus)
    : false;
  const setupStatus = input.setupStatus;
  const setupMessage =
    input.statusReconciled &&
    setupStatus?.message &&
    (setupStatus.status !== "ready" || setupStatus.authStatus !== "authenticated")
      ? setupStatus.message
      : null;

  return {
    isChecking,
    isAvailable,
    isShownInPicker,
    showProviderUpdateStatus,
    updateAdvisory,
    providerUpdateLabel,
    versionLabel,
    updateActive,
    showUpdateButton,
    showSelfManagedUpdate,
    setupMessage,
  };
}
