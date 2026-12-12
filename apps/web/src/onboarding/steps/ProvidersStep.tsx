// FILE: ProvidersStep.tsx
// Purpose: Agents step of the onboarding: one 28px row per runtime in a card, each with exactly
//          one item on a shared right edge (a connected tick, Sign in, Settings, Check again or
//          Set up). Agents that are not installed fold into one line. Turning agents on or off
//          lives in Settings › Providers, not here.
// Layer: Web UI component

import type { ProviderKind } from "@spacevibe/contracts";
import { useEffect, useRef, useState, type ReactNode } from "react";

import { APP_BASE_NAME } from "~/branding";
import { ProviderIcon } from "~/components/ProviderIcon";
import { Button } from "~/components/ui/button";
import { DisclosureRegion } from "~/components/ui/DisclosureRegion";
import { ScrollArea } from "~/components/ui/scroll-area";
import { Tooltip, TooltipPopup, TooltipTrigger } from "~/components/ui/tooltip";
import { useTranslation } from "~/i18n";
import { ArrowUpRightIcon, CheckIcon, TriangleAlertIcon } from "~/lib/icons";
import { cn } from "~/lib/utils";
import { ONBOARDING_CARD_CLASS_NAME } from "../OnboardingScreen";
import type { ProviderDetection } from "../useProviderDetection";
import type { ProviderSetup, ProviderSetupRow } from "../useProviderSetup";

/** The agent suggested first when nothing is installed. */
const SUGGESTED_FIRST_AGENT: ProviderKind = "claudeAgent";

/** Ghost buttons end on the row edge so the card never scrolls sideways. */
const FLUSH_GHOST_CLASS_NAME = "-me-2";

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
        <p className="max-w-64">{props.label}</p>
      </TooltipPopup>
    </Tooltip>
  );
}

/** One muted line that names the folded agents, with Show/Hide on the right edge. */
function FoldLine(props: {
  readonly label: string;
  readonly rows: ReadonlyArray<ProviderSetupRow>;
  readonly open: boolean;
  readonly onToggle: () => void;
}) {
  const { t } = useTranslation();
  const names = props.rows.map((row) => row.descriptor.displayName).join(", ");
  return (
    <div className="flex min-h-7 items-center gap-2 px-2 text-ui-sm text-muted-foreground">
      <span className="min-w-0 flex-1 truncate">
        {props.open ? props.label : t("onboarding:agentsFoldLine", { label: props.label, names })}
      </span>
      <Button
        size="sm"
        variant="ghost"
        className={FLUSH_GHOST_CLASS_NAME}
        aria-expanded={props.open}
        onClick={props.onToggle}
      >
        {props.open ? t("onboarding:agentsHide") : t("onboarding:agentsShow")}
      </Button>
    </div>
  );
}

/** Rows folded behind one line until the user asks for them. */
function FoldedRows(props: {
  readonly label: string;
  readonly rows: ReadonlyArray<ProviderSetupRow>;
  readonly renderRow: (row: ProviderSetupRow) => ReactNode;
}) {
  const [open, setOpen] = useState(false);
  if (props.rows.length === 0) return null;
  return (
    <>
      <FoldLine
        label={props.label}
        rows={props.rows}
        open={open}
        onToggle={() => setOpen((value) => !value)}
      />
      <DisclosureRegion open={open}>
        <ul className="flex flex-col pb-1">{props.rows.map(props.renderRow)}</ul>
      </DisclosureRegion>
    </>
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
  const { rows } = props.setup;

  // Probe once on entry so a CLI installed while the tour was open shows up.
  const refreshedOnEntryRef = useRef(false);
  useEffect(() => {
    if (refreshedOnEntryRef.current) return;
    refreshedOnEntryRef.current = true;
    void detection.detect({ silent: true });
  }, [detection]);

  const present = rows.filter((row) => row.state !== "not-installed");
  const missing = rows.filter((row) => row.state === "not-installed");

  const endItem = (row: ProviderSetupRow) => {
    switch (row.state) {
      case "connected":
        return (
          <StateIcon label={t("onboarding:statusConnected")}>
            <CheckIcon className="size-4 text-success" aria-hidden />
          </StateIcon>
        );
      case "needs-sign-in":
        return (
          <Button
            size="sm"
            variant="outline"
            disabled={props.signingIn}
            onClick={() => {
              onEngaged();
              props.onSignIn(row.descriptor.kind);
            }}
          >
            {t("chat:providerModelPicker_signIn")}
          </Button>
        );
      case "unavailable":
        return (
          <Button size="sm" variant="outline" onClick={props.onOpenSettings}>
            {t("onboarding:providerSettings")}
          </Button>
        );
      case "check-failed":
        return (
          <Button
            size="sm"
            variant="outline"
            disabled={detection.detecting}
            onClick={() => void detection.detect()}
          >
            {t("onboarding:checkAgain")}
          </Button>
        );
      case "disabled":
        return (
          <span className="text-ui-sm text-muted-foreground">{t("onboarding:statusOff")}</span>
        );
      case "not-installed":
        return (
          <Button
            size="sm"
            variant="ghost"
            className={FLUSH_GHOST_CLASS_NAME}
            render={<a href={row.descriptor.setupDocsHref} target="_blank" rel="noreferrer" />}
          >
            <ArrowUpRightIcon aria-hidden />
            {t("computer:setUp")}
          </Button>
        );
      case "detecting":
        return null;
    }
  };

  const issueOf = (row: ProviderSetupRow) => {
    if (row.state === "unavailable") {
      return {
        word: t("onboarding:rowUnavailable"),
        reason: row.status?.message ?? t("onboarding:statusUnavailable"),
      };
    }
    if (row.state === "check-failed") {
      return { word: t("onboarding:rowNotChecked"), reason: t("onboarding:statusNotChecked") };
    }
    return null;
  };

  const renderRow = (row: ProviderSetupRow) => {
    const dim =
      row.state === "not-installed" || row.state === "disabled" || row.state === "detecting";
    const issue = issueOf(row);
    return (
      <li
        key={row.descriptor.kind}
        className="flex min-h-7 items-center gap-3 rounded-lg px-2"
        aria-busy={row.state === "detecting" || undefined}
      >
        <ProviderIcon
          provider={row.descriptor.kind}
          className={cn("size-4 shrink-0", dim && "opacity-45")}
          aria-hidden
        />
        <span
          className={cn(
            "flex min-w-0 flex-1 items-center gap-1 text-ui font-medium",
            dim ? "text-muted-foreground" : "text-foreground",
          )}
        >
          <span className="truncate">{row.descriptor.displayName}</span>
          {issue ? (
            <>
              <StateIcon label={issue.reason}>
                <TriangleAlertIcon className="size-3.5 text-warning" aria-hidden />
              </StateIcon>
              <span className="shrink-0 text-ui-sm font-normal text-muted-foreground">
                {issue.word}
              </span>
            </>
          ) : null}
        </span>
        <span className="flex min-w-18 shrink-0 items-center justify-end">{endItem(row)}</span>
      </li>
    );
  };

  // Nothing installed: one next step in the card; the other guides stay one line away.
  const lead =
    present.length === 0 && !detection.detecting
      ? (missing.find((row) => row.descriptor.kind === SUGGESTED_FIRST_AGENT) ?? missing[0])
      : undefined;
  if (lead) {
    return (
      <div className={cn(ONBOARDING_CARD_CLASS_NAME, "flex-[0_1_auto]")}>
        <ScrollArea scrollFade className="min-h-0">
          <div className="flex flex-col items-center gap-3 px-4 py-6 text-center">
            <ProviderIcon provider={lead.descriptor.kind} className="size-5" aria-hidden />
            <p className="max-w-[44ch] text-ui text-muted-foreground">
              {t("onboarding:agentsNoneSuggest", {
                agent: lead.descriptor.displayName,
                app: APP_BASE_NAME,
              })}
            </p>
            <Button
              variant="tint"
              render={<a href={lead.descriptor.setupDocsHref} target="_blank" rel="noreferrer" />}
            >
              <ArrowUpRightIcon aria-hidden />
              {t("onboarding:agentsSetUpAgent", { agent: lead.descriptor.displayName })}
            </Button>
          </div>
          <FoldedRows
            label={t("onboarding:agentsOthers")}
            rows={missing.filter((row) => row !== lead)}
            renderRow={renderRow}
          />
        </ScrollArea>
      </div>
    );
  }

  return (
    <div className={cn(ONBOARDING_CARD_CLASS_NAME, "flex-[0_1_auto]")}>
      <ScrollArea scrollFade className="min-h-0">
        <ul className="flex flex-col">{present.map(renderRow)}</ul>
        <FoldedRows label={t("onboarding:notInstalled")} rows={missing} renderRow={renderRow} />
      </ScrollArea>
    </div>
  );
}
