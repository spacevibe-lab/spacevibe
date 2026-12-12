// FILE: ProvidersStep.tsx
// Purpose: Agents step of the onboarding: one row per runtime in a card, a state icon with
//          its tooltip, the one action that state needs (sign in, Settings, set up), and an
//          enable switch bound to the server-backed `disabledProviders` setting. A summary
//          line above the rows counts each state.
// Layer: Web UI component

import type { ProviderKind } from "@spacevibe/contracts";
import { useEffect, useRef, type ReactNode } from "react";

import { ProviderIcon } from "~/components/ProviderIcon";
import { Button } from "~/components/ui/button";
import { ScrollArea } from "~/components/ui/scroll-area";
import { Spinner } from "~/components/ui/spinner";
import { Switch } from "~/components/ui/switch";
import { Tooltip, TooltipPopup, TooltipTrigger } from "~/components/ui/tooltip";
import { useTranslation } from "~/i18n";
import { ArrowUpRightIcon, CheckIcon, RefreshCwIcon, TriangleAlertIcon } from "~/lib/icons";
import { cn } from "~/lib/utils";
import type { ProviderSetupState, ProviderSetupSummary } from "../logic";
import { ONBOARDING_CARD_CLASS_NAME } from "../OnboardingScreen";
import type { ProviderDetection } from "../useProviderDetection";
import type { ProviderSetup } from "../useProviderSetup";

/** A state shown as an icon; its tooltip and accessible name carry the word. */
function StateIcon(props: { readonly label: string; readonly children: ReactNode }) {
  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <span
            role="img"
            aria-label={props.label}
            tabIndex={0}
            className="inline-flex size-6 items-center justify-center rounded-md outline-none"
          />
        }
      >
        {props.children}
      </TooltipTrigger>
      <TooltipPopup>
        <p>{props.label}</p>
      </TooltipPopup>
    </Tooltip>
  );
}

function warn(text: string) {
  return (
    <span className="inline-flex items-center gap-1 text-warning">
      <TriangleAlertIcon className="size-3.5" aria-hidden />
      {text}
    </span>
  );
}

export function ProvidersSummary(props: { readonly summary: ProviderSetupSummary }) {
  const { t } = useTranslation();
  const { summary } = props;
  if (summary.detecting > 0) {
    return (
      <span className="inline-flex items-center gap-1">
        <Spinner className="size-3.5" aria-hidden />
        {t("onboarding:summaryChecking", { count: summary.enabled })}
      </span>
    );
  }
  return (
    <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
      {summary.connected > 0 ? (
        <span className="inline-flex items-center gap-1 text-success">
          <CheckIcon className="size-3.5" aria-hidden />
          {t("onboarding:summaryConnected", { count: summary.connected })}
        </span>
      ) : null}
      {summary.needsSignIn > 0
        ? warn(t("onboarding:summaryNeedSignIn", { count: summary.needsSignIn }))
        : null}
      {summary.unavailable > 0
        ? warn(t("onboarding:summaryUnavailable", { count: summary.unavailable }))
        : null}
      {summary.checkFailed > 0
        ? warn(t("onboarding:summaryNotChecked", { count: summary.checkFailed }))
        : null}
      {summary.notInstalled > 0 ? (
        <span>{t("onboarding:summaryNotInstalled", { count: summary.notInstalled })}</span>
      ) : null}
    </span>
  );
}

export function ProvidersStep(props: {
  readonly detection: ProviderDetection;
  readonly setup: ProviderSetup;
  readonly onSignIn: (provider: ProviderKind) => void;
  readonly signingIn: boolean;
  /** Opens Settings for an agent that is installed but unusable. */
  readonly onOpenSettings: () => void;
  /** The user made a choice here; the first-run gate must not auto-close the tour. */
  readonly onEngaged: () => void;
}) {
  const { t } = useTranslation();
  const { detection, onEngaged } = props;
  const { rows, summary, setProviderDisabled } = props.setup;

  // Probe once on entry so a CLI installed while the tour was open shows up.
  const refreshedOnEntryRef = useRef(false);
  useEffect(() => {
    if (refreshedOnEntryRef.current) return;
    refreshedOnEntryRef.current = true;
    void detection.detect({ silent: true });
  }, [detection]);

  const stateIcon = (state: ProviderSetupState, message: string | undefined) => {
    switch (state) {
      case "connected":
        return (
          <StateIcon label={t("onboarding:statusConnected")}>
            <CheckIcon className="size-4 text-success" aria-hidden />
          </StateIcon>
        );
      case "needs-sign-in":
        return (
          <StateIcon label={t("onboarding:statusNeedsSignIn")}>
            <TriangleAlertIcon className="size-4 text-warning" aria-hidden />
          </StateIcon>
        );
      case "unavailable":
        return (
          <StateIcon label={message ?? t("onboarding:statusUnavailable")}>
            <TriangleAlertIcon className="size-4 text-warning" aria-hidden />
          </StateIcon>
        );
      case "check-failed":
        return (
          <StateIcon label={t("onboarding:statusNotChecked")}>
            <TriangleAlertIcon className="size-4 text-warning" aria-hidden />
          </StateIcon>
        );
      case "detecting":
        return (
          <StateIcon label={t("onboarding:statusChecking")}>
            <Spinner className="size-4 text-muted-foreground" aria-hidden />
          </StateIcon>
        );
      case "not-installed":
        return (
          <span className="text-ui-sm text-muted-foreground">{t("onboarding:notInstalled")}</span>
        );
      case "disabled":
        return (
          <span className="text-ui-sm text-muted-foreground">{t("onboarding:statusOff")}</span>
        );
    }
  };

  return (
    <div className={cn(ONBOARDING_CARD_CLASS_NAME, "flex-[0_1_auto]")}>
      <div className="flex min-h-8 shrink-0 items-center justify-between gap-2 ps-2 text-ui-sm font-medium text-muted-foreground">
        <span aria-live="polite">
          <ProvidersSummary summary={summary} />
        </span>
        <Button
          size="sm"
          variant="ghost"
          disabled={detection.detecting}
          onClick={() => void detection.detect()}
        >
          <RefreshCwIcon aria-hidden />
          {t("onboarding:reDetect")}
        </Button>
      </div>
      <ScrollArea scrollFade className="min-h-0">
        <ul className="flex flex-col pb-2">
          {rows.map(({ descriptor, status, state }) => {
            const enabled = state !== "disabled";
            const installed = status?.available === true;
            // A switch only means something for a CLI on this machine: missing agents
            // read as off and cannot be switched on until they are installed.
            const switchable =
              installed ||
              state === "disabled" ||
              state === "check-failed" ||
              state === "unavailable";
            const dim = state === "not-installed" || state === "disabled" || state === "detecting";
            const switchId = `onboarding-provider-${descriptor.kind}`;
            return (
              <li
                key={descriptor.kind}
                className="flex min-h-9 items-center gap-3 rounded-md px-2 py-1"
              >
                <ProviderIcon
                  provider={descriptor.kind}
                  className={cn("size-5 shrink-0", dim && "opacity-45")}
                  aria-hidden
                />
                <label
                  htmlFor={switchable ? switchId : undefined}
                  className={cn(
                    "min-w-0 flex-1 truncate text-ui font-medium",
                    dim ? "text-muted-foreground" : "text-foreground",
                    switchable && "cursor-pointer",
                  )}
                >
                  {descriptor.displayName}
                </label>
                {stateIcon(state, status?.message)}
                {state === "needs-sign-in" ? (
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={props.signingIn}
                    onClick={() => {
                      onEngaged();
                      props.onSignIn(descriptor.kind);
                    }}
                  >
                    {t("chat:providerModelPicker_signIn")}
                  </Button>
                ) : null}
                {state === "unavailable" ? (
                  <Button size="sm" variant="outline" onClick={props.onOpenSettings}>
                    {t("onboarding:providerSettings")}
                  </Button>
                ) : null}
                {state === "not-installed" ? (
                  <Button
                    size="sm"
                    variant="ghost"
                    render={<a href={descriptor.setupDocsHref} target="_blank" rel="noreferrer" />}
                  >
                    <ArrowUpRightIcon aria-hidden />
                    {t("computer:setUp")}
                  </Button>
                ) : null}
                {switchable ? (
                  <Switch
                    id={switchId}
                    checked={enabled}
                    aria-label={t(
                      enabled ? "settings:disableProvider" : "settings:enableProvider",
                      { provider: descriptor.displayName },
                    )}
                    onCheckedChange={(checked) => {
                      onEngaged();
                      setProviderDisabled(descriptor.kind, !checked);
                    }}
                  />
                ) : (
                  <span aria-hidden className="w-10 shrink-0 sm:w-8" />
                )}
              </li>
            );
          })}
        </ul>
      </ScrollArea>
    </div>
  );
}
