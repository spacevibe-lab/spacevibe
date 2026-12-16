// FILE: useProviderAccountActions.tsx
// Purpose: Adding an account to an agent (the Add account dialog, then sign-in) and
//          importing an existing folder as a new account. One owner serves every agent on a
//          page, so the dialog outlives a card that moves between lists. Shared by the
//          Accounts page card and the Agents page.
// Layer: Settings UI
// Exports: useProviderAccountActions

import {
  PROVIDER_DISPLAY_NAMES,
  type ProviderInstanceConfig,
  type ProviderInstanceConfigMap,
  type ProviderInstanceId,
  type ProviderKind,
} from "@spacevibe/contracts";
import { providerImportedDirectoryConfig } from "@spacevibe/shared/providerInstances";
import { useState, type ReactNode } from "react";

import { getProviderInstanceOptions, type AppSettings } from "~/appSettings";
import { t, useTranslation } from "~/i18n";
import { ensureNativeApi } from "~/nativeApi";

import { toastManager } from "../../ui/toast";
import {
  PROVIDER_VISIBILITY_OPTIONS,
  providerInstanceLaunchConfigFor,
} from "../providers/providerInstallSettings";
import {
  AddProviderAccountDialog,
  type AddProviderAccountConfigField,
  type AddProviderAccountInput,
} from "./AddProviderAccountDialog";
import type { ProviderSignInAccount } from "./providerAccountShared";

// Paths that give a new account its own identity; asked for when adding one.
function providerAccountIdentityFields(
  provider: ProviderKind,
): ReadonlyArray<AddProviderAccountConfigField> {
  if (provider === "codex") {
    return [
      {
        key: "homePath",
        label: t("settings:providers_codexHomePath"),
        placeholder: "~/.codex-work",
        description: t("settings:leaveBlankAndSpaceVibeKeepsThisAccountSSign"),
      },
    ];
  }
  if (provider === "claudeAgent") {
    return [
      {
        key: "configDir",
        label: t("settings:claudeConfigDirectory"),
        placeholder: "~/.claude-work",
        description:
          "Leave blank and SpaceVibe keeps this account's sign-in in its own folder. " +
          "Set a directory to use a Claude config folder you already signed in to.",
      },
    ];
  }
  if (provider === "pi" || provider === "omp") return [];
  return [
    {
      key: "profileDir",
      label: t("settings:profileDirectory"),
      placeholder: t("settings:providerAccountDirectory"),
      description: t("settings:usedAsThisAccountSProviderConfigRootWithout"),
    },
  ];
}

export function useProviderAccountActions(input: {
  settings: AppSettings;
  updateSettings: (patch: Partial<AppSettings>) => void;
  startSignIn: (account: ProviderSignInAccount) => Promise<boolean>;
}): {
  /** Opens the Add account dialog on this agent. */
  openAddAccount: (provider: ProviderKind) => void;
  importDirectory: (provider: ProviderKind) => Promise<void>;
  /** Importing a folder needs the desktop app's folder picker. */
  canImportDirectory: boolean;
  /** Why import is off, or what it does for this agent. */
  importDirectoryTitle: (provider: ProviderKind) => string;
  /** Render wherever the caller lays out its content. */
  addAccountDialog: ReactNode;
} {
  const { t } = useTranslation();
  const { settings, updateSettings, startSignIn } = input;
  const allAccounts = getProviderInstanceOptions(settings);
  const [addDialogOpen, setAddDialogOpen] = useState(false);
  const [addDialogProvider, setAddDialogProvider] = useState<ProviderKind>(
    PROVIDER_VISIBILITY_OPTIONS[0]?.provider ?? "codex",
  );

  const updateInstances = (next: Record<string, ProviderInstanceConfig>) => {
    updateSettings({ providerInstances: next as ProviderInstanceConfigMap });
  };
  const addAccount = (account: AddProviderAccountInput) => {
    updateInstances({
      ...settings.providerInstances,
      [account.instanceId]: {
        driver: account.provider,
        ...(account.displayName ? { displayName: account.displayName } : {}),
        ...(account.accentColor ? { accentColor: account.accentColor } : {}),
        enabled: true,
        config: {
          // A new account starts from the provider's own binary and endpoint settings.
          ...providerInstanceLaunchConfigFor(account.provider, settings),
          ...account.config,
        },
      },
    });
    toastManager.add({
      type: "success",
      title: t("settings:accountAdded"),
      description: t("settings:accountWasAdded", {
        value0: PROVIDER_DISPLAY_NAMES[account.provider],
        value1: account.displayName || account.instanceId,
      }),
    });
    // A new account has no sign-in yet unless it points at a folder that already has
    // one, so adding goes straight on to signing in.
    const pointsAtExistingFolder = Object.values(account.config).some(
      (value) => value.trim().length > 0,
    );
    if (!pointsAtExistingFolder) {
      void startSignIn({
        instanceId: account.instanceId as ProviderInstanceId,
        provider: account.provider,
        driver: account.provider,
        label: account.displayName || account.instanceId,
        enabled: true,
        isDefault: false,
        supported: true,
      });
    }
  };
  const nextImportedInstanceId = (provider: ProviderKind) => {
    const prefix = provider === "claudeAgent" ? "claude" : provider;
    const existingIds = new Set(allAccounts.map((option) => String(option.instanceId)));
    let index = 2;
    while (existingIds.has(`${prefix}_${index}`)) index += 1;
    return `${prefix}_${index}`;
  };
  const importDirectory = async (provider: ProviderKind) => {
    const providerLabel = PROVIDER_DISPLAY_NAMES[provider];
    const selectedDirectory = await ensureNativeApi().dialogs.pickFolder();
    if (!selectedDirectory) return;
    // Derived accounts share this namespace with explicit entries. Reusing a
    // derived id would mutate that account instead of creating a new one.
    const instanceId = nextImportedInstanceId(provider);
    const directoryName = selectedDirectory.split(/[\\/]/).findLast(Boolean);
    updateInstances({
      ...settings.providerInstances,
      [instanceId]: {
        driver: provider,
        displayName: directoryName || `${providerLabel} imported`,
        enabled: true,
        config: {
          ...providerInstanceLaunchConfigFor(provider, settings),
          ...providerImportedDirectoryConfig(provider, selectedDirectory),
        },
      },
    });
    toastManager.add({
      type: "success",
      title: t("settings:accountImported", { value0: providerLabel }),
      description: t("settings:spacevibeReferencesTheSelectedDirectoryNoFilesWereMoved"),
    });
  };

  const canImportDirectory = typeof window !== "undefined" && Boolean(window.desktopBridge);
  const disabledProviders = new Set(settings.disabledProviders);
  return {
    openAddAccount: (provider) => {
      setAddDialogProvider(provider);
      setAddDialogOpen(true);
    },
    importDirectory,
    canImportDirectory,
    importDirectoryTitle: (provider) =>
      canImportDirectory
        ? t("settings:useAnExistingDirectoryAsANewAccountWithout", {
            value0: PROVIDER_DISPLAY_NAMES[provider],
          })
        : t("settings:directoryImportIsAvailableInTheSpaceVibeDesktopApp"),
    addAccountDialog: (
      <AddProviderAccountDialog
        open={addDialogOpen}
        onOpenChange={setAddDialogOpen}
        providers={PROVIDER_VISIBILITY_OPTIONS.filter(
          (option) => !disabledProviders.has(option.provider),
        ).map((option) => ({
          provider: option.provider,
          label: option.title,
        }))}
        initialProvider={addDialogProvider}
        // Includes accounts of a missing driver, which the list does not show.
        existingIds={
          new Set([
            ...allAccounts.map((option) => String(option.instanceId)),
            ...Object.keys(settings.providerInstances),
          ])
        }
        configFieldsFor={providerAccountIdentityFields}
        onAdd={addAccount}
      />
    ),
  };
}
