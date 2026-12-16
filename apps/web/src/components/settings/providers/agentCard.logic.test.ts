import type { ServerProviderStatus } from "@spacevibe/contracts";
import { describe, expect, it } from "vitest";

import { agentCardAccountLayout, agentCardStatus } from "./agentCard.logic";

const translate = ((key: string, options?: { count?: number }) =>
  options?.count === undefined ? key : `${key}:${options.count}`) as never;

function status(patch: Partial<ServerProviderStatus>): ServerProviderStatus {
  return {
    provider: "codex",
    status: "ready",
    available: true,
    authStatus: "authenticated",
    checkedAt: "2026-12-16T00:00:00.000Z",
    ...patch,
  } as ServerProviderStatus;
}

const base = {
  statusReconciled: true,
  hiddenFromPicker: false,
  accountsNeedingSignIn: 0,
  accountCount: 1,
  versionLabel: "v1.2.3",
};

describe("agentCardStatus", () => {
  it("reads Connected with a green dot and the version", () => {
    expect(agentCardStatus({ ...base, setupStatus: status({}) }, translate)).toEqual({
      tone: "ready",
      text: "settings:agents_connected · v1.2.3",
    });
  });

  it("keeps the version when the agent is not signed in", () => {
    expect(
      agentCardStatus(
        { ...base, setupStatus: status({ authStatus: "unauthenticated" }) },
        translate,
      ),
    ).toEqual({ tone: "warning", text: "settings:agents_notSignedIn · v1.2.3" });
  });

  it("draws no dot while checking or when sign-in is not checked", () => {
    expect(agentCardStatus({ ...base, setupStatus: undefined }, translate).tone).toBeNull();
    const opencode = agentCardStatus(
      { ...base, setupStatus: status({ provider: "opencode", authStatus: "unknown" }) },
      translate,
    );
    expect(opencode).toEqual({
      tone: null,
      text: "settings:agents_signInHandledByOpenCode · v1.2.3",
    });
  });

  it("names accounts that need sign-in when the agent has several", () => {
    expect(
      agentCardStatus(
        { ...base, setupStatus: status({}), accountCount: 2, accountsNeedingSignIn: 1 },
        translate,
      ),
    ).toEqual({ tone: "warning", text: "settings:agents_accountsNeedSignIn:1 · v1.2.3" });
  });

  it("leads with Hidden from picker and keeps an unavailable agent red", () => {
    expect(
      agentCardStatus(
        {
          ...base,
          setupStatus: status({ available: false }),
          hiddenFromPicker: true,
          accountCount: 2,
          accountsNeedingSignIn: 1,
          versionLabel: null,
        },
        translate,
      ),
    ).toEqual({
      tone: "error",
      text: "settings:agents_hiddenFromPicker · chat:providerModelPicker_unavailable",
    });
  });
});

describe("agentCardAccountLayout", () => {
  const account = { enabled: true, hasDetails: true, needsSignIn: false };

  it("shows rows for several accounts and keeps Sign in on each row", () => {
    expect(
      agentCardAccountLayout({ accounts: [account, { ...account, needsSignIn: true }] }),
    ).toEqual({ showAccountRows: true, signInOnCard: false });
  });

  it("puts a lone account's Sign in on the card when it has nothing to show", () => {
    expect(
      agentCardAccountLayout({
        accounts: [{ enabled: true, hasDetails: false, needsSignIn: true }],
      }),
    ).toEqual({ showAccountRows: false, signInOnCard: true });
  });

  it("keeps a lone account's Sign in on its row when the row is drawn", () => {
    expect(
      agentCardAccountLayout({
        accounts: [{ enabled: true, hasDetails: true, needsSignIn: true }],
      }),
    ).toEqual({ showAccountRows: true, signInOnCard: false });
  });

  it("shows a lone account that is signed in or off", () => {
    expect(agentCardAccountLayout({ accounts: [account] }).showAccountRows).toBe(true);
    expect(
      agentCardAccountLayout({
        accounts: [{ enabled: false, hasDetails: false, needsSignIn: false }],
      }).showAccountRows,
    ).toBe(true);
    expect(agentCardAccountLayout({ accounts: [] })).toEqual({
      showAccountRows: false,
      signInOnCard: false,
    });
  });
});
