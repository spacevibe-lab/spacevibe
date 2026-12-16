// FILE: useProviderUpdates.ts
// Purpose: Agent CLI updates in Settings: which agents have one waiting, and running one
//          update with its result toast. Shared by Settings › Providers and Overview.
// Layer: Settings hook
// Exports: useOutdatedProviderStatuses, useProviderUpdateRunner

import {
  PROVIDER_DISPLAY_NAMES,
  type ProviderInstanceId,
  type ProviderKind,
  type ServerProviderStatus,
  type ServerSettingsView,
} from "@spacevibe/contracts";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useCallback, useMemo, useRef, useState } from "react";

import type { AppSettings } from "~/appSettings";
import { useTranslation } from "~/i18n";
import { providerStatusInstanceKey } from "~/lib/providerAvailability";
import {
  serverConfigQueryOptions,
  serverQueryKeys,
  serverSettingsQueryOptions,
} from "~/lib/serverReactQuery";
import { ensureNativeApi } from "~/nativeApi";
import { getVisibleProviderUpdateStatuses, withProviderUpdateTimeout } from "~/providerUpdates";

import { toastManager } from "../../ui/toast";
import { providerStatusDisplayName, providerUpdateFailureMessage } from "./providerUpdateLabels";

/**
 * Enabled, unhidden agents whose CLI has a newer version, when update checks are on, and
 * the server settings those checks read (with this window's update-check choice).
 */
export function useOutdatedProviderStatuses(
  settings: Pick<
    AppSettings,
    "enableProviderUpdateChecks" | "hiddenProviders" | "disabledProviders"
  >,
): {
  outdatedProviderStatuses: readonly ServerProviderStatus[];
  providerUpdateServerSettings: ServerSettingsView | null;
} {
  const serverConfigQuery = useQuery(serverConfigQueryOptions());
  const serverSettingsQuery = useQuery(serverSettingsQueryOptions());
  const disabledProviderSet = useMemo(
    () => new Set<ProviderKind>(settings.disabledProviders),
    [settings.disabledProviders],
  );
  const providerUpdateServerSettings = useMemo(
    () =>
      serverSettingsQuery.data
        ? {
            ...serverSettingsQuery.data,
            enableProviderUpdateChecks: settings.enableProviderUpdateChecks,
          }
        : null,
    [serverSettingsQuery.data, settings.enableProviderUpdateChecks],
  );
  const outdatedProviderStatuses = useMemo(
    () =>
      getVisibleProviderUpdateStatuses({
        providers: serverConfigQuery.data?.providers ?? [],
        hiddenProviders: settings.hiddenProviders,
        serverSettings: providerUpdateServerSettings,
      }).filter(
        (status) => !disabledProviderSet.has((status.driver ?? status.provider) as ProviderKind),
      ),
    [
      disabledProviderSet,
      providerUpdateServerSettings,
      serverConfigQuery.data?.providers,
      settings.hiddenProviders,
    ],
  );
  return { outdatedProviderStatuses, providerUpdateServerSettings };
}

/** Runs one agent's CLI update, at most once at a time per account, and reports the result. */
export function useProviderUpdateRunner(): {
  updatingProviders: ReadonlySet<ProviderInstanceId>;
  runProviderUpdate: (provider: ProviderKind, instanceId?: ProviderInstanceId) => Promise<void>;
} {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const [updatingProviders, setUpdatingProviders] = useState<ReadonlySet<ProviderInstanceId>>(
    () => new Set(),
  );
  // Checked and filled synchronously, so a double click cannot start a second update before
  // the state above re-renders the button disabled.
  const inFlightRef = useRef(new Set<ProviderInstanceId>());
  const runProviderUpdate = useCallback(
    async (provider: ProviderKind, instanceId?: ProviderInstanceId) => {
      const targetId = instanceId ?? provider;
      if (inFlightRef.current.has(targetId)) return;
      inFlightRef.current.add(targetId);
      setUpdatingProviders((current) => new Set(current).add(targetId));
      await withProviderUpdateTimeout({
        provider,
        request: ensureNativeApi().server.updateProvider({
          provider,
          ...(instanceId ? { instanceId } : {}),
        }),
      })
        .then((result) => {
          const refreshedProvider = result.providers.find(
            (status) =>
              (status.driver ?? status.provider) === provider &&
              providerStatusInstanceKey(status) === targetId,
          );
          const failureMessage = providerUpdateFailureMessage(refreshedProvider);
          if (failureMessage) {
            const manualCommand = refreshedProvider?.versionAdvisory?.updateCommand?.trim();
            toastManager.add({
              type: "error",
              title: t("settings:couldNotUpdate", {
                value0: refreshedProvider
                  ? providerStatusDisplayName(refreshedProvider)
                  : PROVIDER_DISPLAY_NAMES[provider],
              }),
              description: manualCommand
                ? t("settings:copyTheCommandBelowToUpdateManuallyInA", {
                    value0: failureMessage,
                  })
                : failureMessage,
              ...(manualCommand ? { data: { copyText: manualCommand } } : {}),
            });
            return;
          }
          toastManager.add({
            type: "success",
            title: t("settings:updateFinished", {
              value0: refreshedProvider
                ? providerStatusDisplayName(refreshedProvider)
                : PROVIDER_DISPLAY_NAMES[provider],
            }),
            description: t("settings:newSessionsWillUseTheRefreshedProvider"),
          });
        })
        .catch((error: unknown) => {
          toastManager.add({
            type: "error",
            title: t("settings:couldNotUpdate", { value0: PROVIDER_DISPLAY_NAMES[provider] }),
            description:
              error instanceof Error ? error.message : t("settings:theProviderUpdateFailed"),
          });
        })
        .finally(async () => {
          await queryClient
            .invalidateQueries({ queryKey: serverQueryKeys.config() })
            .catch(() => undefined);
          inFlightRef.current.delete(targetId);
          setUpdatingProviders((current) => {
            const next = new Set(current);
            next.delete(targetId);
            return next;
          });
        });
    },
    [queryClient, t],
  );

  return { updatingProviders, runProviderUpdate };
}
