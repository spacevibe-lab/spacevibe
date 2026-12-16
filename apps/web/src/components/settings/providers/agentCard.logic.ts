// FILE: agentCard.logic.ts
// Purpose: What an agent card on the Agents page says under the agent's name, which of its
//          accounts get their own row, and where Sign in goes.
// Layer: Settings UI logic
// Exports: agentCardStatus, agentCardAccountLayout, AgentCardTone

import type { ServerProviderStatus } from "@spacevibe/contracts";

import { t } from "~/i18n";

/** The dot before the status; null draws none (checking, or sign-in not checked). */
export type AgentCardTone = "ready" | "warning" | "error";

export function agentCardStatus(
  input: {
    readonly setupStatus: ServerProviderStatus | undefined;
    readonly statusReconciled: boolean;
    readonly hiddenFromPicker: boolean;
    /** Enabled accounts of this agent whose CLI reports no sign-in. */
    readonly accountsNeedingSignIn: number;
    readonly accountCount: number;
    readonly versionLabel: string | null;
  },
  translate: typeof t = t,
): { tone: AgentCardTone | null; text: string } {
  const status = input.setupStatus;
  let tone: AgentCardTone | null;
  let label: string;
  if (!input.statusReconciled || !status) {
    tone = null;
    label = translate("settings:checkingSetup");
  } else if (!status.available) {
    tone = "error";
    label = translate("chat:providerModelPicker_unavailable");
  } else if (status.authStatus === "unauthenticated") {
    tone = "warning";
    label = translate("settings:agents_notSignedIn");
  } else if (status.status !== "ready") {
    tone = "warning";
    label = translate("common:triageOutcome_needsAttention");
  } else if (status.authStatus === "unknown") {
    // Orange stays for what needs the user; an unchecked sign-in does not.
    tone = null;
    label =
      (status.driver ?? status.provider) === "opencode"
        ? translate("settings:agents_signInHandledByOpenCode")
        : translate("settings:agents_signInNotChecked");
  } else {
    tone = "ready";
    label = translate("settings:agents_connected");
  }
  // With several accounts the agent stays usable through the others, so the line names
  // how many need signing in again instead of reading Connected.
  if (input.accountCount > 1 && input.accountsNeedingSignIn > 0 && tone !== "error") {
    tone = "warning";
    label = translate("settings:agents_accountsNeedSignIn", {
      count: input.accountsNeedingSignIn,
    });
  }
  const text = [
    input.hiddenFromPicker ? translate("settings:agents_hiddenFromPicker") : null,
    label,
    input.versionLabel,
  ]
    .filter((part): part is string => Boolean(part))
    .join(" · ");
  return { tone, text };
}

/**
 * Accounts get rows of their own when there are several, or when the only one has
 * something to show (who is signed in, its plan or usage, or that it is off). A lone
 * account that is not signed in has nothing to show, so its Sign in sits on the card.
 */
export function agentCardAccountLayout(input: {
  readonly accounts: ReadonlyArray<{
    readonly enabled: boolean;
    readonly hasDetails: boolean;
    readonly needsSignIn: boolean;
  }>;
}): { showAccountRows: boolean; signInOnCard: boolean } {
  const [only, ...rest] = input.accounts;
  if (!only) return { showAccountRows: false, signInOnCard: false };
  if (rest.length > 0) return { showAccountRows: true, signInOnCard: false };
  const showAccountRows = only.hasDetails || !only.enabled;
  // A drawn row carries its own Sign in; the card offers it only when there is no row.
  return { showAccountRows, signInOnCard: only.needsSignIn && !showAccountRows };
}
