// FILE: ProviderAgentDetailFields.tsx
// Purpose: The body of an agent's details: the setup message, docs links, update command
//          or self-managed update, and the provider-wide CLI fields (binary path, config
//          folders, agent switches). Shared by the Agents list row and the Agents page card.
// Layer: Settings UI
// Exports: ProviderAgentDetailFields

import type { ProviderInstanceId, ProviderKind, ServerProviderStatus } from "@spacevibe/contracts";

import type { AppSettings } from "~/appSettings";
import { useTranslation } from "~/i18n";

import { ProviderDocsLinks } from "./ProviderDocsLinks";
import { ProviderInstallFieldControl } from "./ProviderInstallFieldControl";
import {
  isDefaultAccountIdentityField,
  type ProviderInstallSettings,
  type ProviderVisibilityOption,
} from "./providerInstallSettings";
import type { ProviderAgentState } from "./providerAgentState";
import { ProviderUpdateAction } from "./ProviderUpdateAction";

/** Renders a fragment, so the caller's wrapper sets the spacing between the parts. */
export function ProviderAgentDetailFields(props: {
  option: ProviderVisibilityOption;
  config: ProviderInstallSettings | undefined;
  state: ProviderAgentState;
  providerStatus: ServerProviderStatus | undefined;
  settings: AppSettings;
  onUpdate: (provider: ProviderKind, instanceId?: ProviderInstanceId) => void;
  updateSettings: (patch: Partial<AppSettings>) => void;
}) {
  const { t } = useTranslation();
  const title = props.option.title;
  const { state } = props;
  return (
    <>
      {state.setupMessage ? (
        <div className="text-ui leading-snug text-muted-foreground">{state.setupMessage}</div>
      ) : null}
      <ProviderDocsLinks
        docs={props.config?.docs ?? []}
        setupGuide={{ title, href: props.option.setupDocsHref }}
      />
      {state.showProviderUpdateStatus && state.updateAdvisory?.status === "behind_latest" ? (
        <div className="text-ui leading-snug text-muted-foreground">
          {state.updateAdvisory.canUpdate && state.updateAdvisory.updateCommand ? (
            <>
              <span>{t("settings:command")} </span>
              <code className="font-mono">{state.updateAdvisory.updateCommand}</code>
            </>
          ) : (
            t("settings:providers_newerVersionAvailable")
          )}
        </div>
      ) : null}
      {state.showSelfManagedUpdate && props.providerStatus ? (
        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0 text-ui leading-snug text-muted-foreground">
            {title} {t("settings:managesItsOwnReleasesSoSpaceVibeCannotTellWhether")}
          </div>
          <ProviderUpdateAction
            providerStatus={props.providerStatus}
            active={state.updateActive}
            disabled={state.updateActive}
            onUpdate={props.onUpdate}
          />
        </div>
      ) : null}
      {(props.config?.fields ?? [])
        .filter((field) => !isDefaultAccountIdentityField(field))
        .map((field) => (
          <ProviderInstallFieldControl
            key={field.settingsKey}
            field={field}
            settings={props.settings}
            updateSettings={props.updateSettings}
          />
        ))}
    </>
  );
}
