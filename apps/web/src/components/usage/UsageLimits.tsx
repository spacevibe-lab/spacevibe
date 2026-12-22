// FILE: UsageLimits.tsx
// Purpose: The Usage page's Limits group: one card, a row per account with a meter per window.
//          Pace, usage lines and banked resets open under a row; an account without a session
//          keeps its row with Sign in.
// Layer: Web UI
// Exports: UsageLimits

import type { ProviderInstanceOption } from "~/appSettings";
import { ProviderIcon } from "~/components/ProviderIcon";
import { ProviderUsageLineList } from "~/components/ProviderUsageLineList";
import { ProviderUsageResetCredits } from "~/components/ProviderUsageResetCredits";
import { SettingsCard, SettingsSectionShell } from "~/components/settings/SettingsPanelPrimitives";
import { UsageLeftMeter } from "~/components/settings/UsageLeftMeter";
import { Button } from "~/components/ui/button";
import { DisclosureChevron } from "~/components/ui/DisclosureChevron";
import { DisclosureRegion } from "~/components/ui/DisclosureRegion";
import { Skeleton } from "~/components/ui/skeleton";
import { TriangleAlertIcon } from "~/lib/icons";
import { providerUsagePaceDetails } from "~/lib/providerUsageDisplay";
import { localizedProviderUsageNeedsAuthDetail } from "~/lib/providerUsageDisplay";
import { rateLimitWindowDisplayLabel } from "~/lib/rateLimits";
import { cn } from "~/lib/utils";
import { useTranslation } from "~/i18n";
import { useState } from "react";

import type { UsageLimitRow } from "./usageLimits.logic";

/** The column the arrow sits in, kept empty on rows without one so the meters line up. */
const DETAILS_SLOT_CLASS_NAME = "size-7 shrink-0";

export function UsageLimits(props: {
  rows: ReadonlyArray<UsageLimitRow>;
  loading: boolean;
  /** The whole request failed and there is nothing to show. */
  failed: boolean;
  onRetry: () => void;
  signInAccount: (row: UsageLimitRow) => ProviderInstanceOption | undefined;
  signingIn: boolean;
  onSignIn: (account: ProviderInstanceOption) => void;
}) {
  const { t } = useTranslation();
  return (
    <SettingsSectionShell title="settings:usagePage_limits">
      <SettingsCard divided={false}>
        <div className="@container flex flex-col gap-3 p-3">
          {props.loading ? (
            [0, 1, 2].map((index) => <Skeleton key={index} className="h-7 w-full" />)
          ) : props.failed ? (
            <div className="flex items-center justify-between gap-3">
              <span className="text-ui text-foreground">{t("settings:usagePage_loadFailed")}</span>
              <Button variant="outline" size="sm" onClick={props.onRetry}>
                {t("settings:usagePage_tryAgain")}
              </Button>
            </div>
          ) : props.rows.length === 0 ? (
            <p className="text-ui text-muted-foreground">{t("settings:usagePage_noAccounts")}</p>
          ) : (
            props.rows.map((row) => {
              const account = props.signInAccount(row);
              return (
                <LimitRow
                  key={row.instanceId}
                  row={row}
                  signingIn={props.signingIn}
                  onSignIn={
                    row.status === "needs-auth" && account
                      ? () => props.onSignIn(account)
                      : undefined
                  }
                />
              );
            })
          )}
        </div>
      </SettingsCard>
    </SettingsSectionShell>
  );
}

function LimitRow({
  row,
  signingIn,
  onSignIn,
}: {
  row: UsageLimitRow;
  signingIn: boolean;
  onSignIn: (() => void) | undefined;
}) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const icon = <ProviderIcon provider={row.provider} className="size-5 shrink-0" />;

  if (row.status !== "ok") {
    const status =
      row.status === "needs-auth"
        ? t("settings:providerUsage_needsAuth")
        : row.status === "error"
          ? t("chat:providerModelPicker_unavailable")
          : t("chat:providerUsage_unsupported");
    const detail =
      row.detail ??
      (row.status === "needs-auth"
        ? localizedProviderUsageNeedsAuthDetail(row.provider, t)
        : undefined);
    return (
      <div className="flex items-center gap-3">
        {icon}
        <div className="flex min-w-0 flex-1 flex-col">
          <span className="truncate text-ui font-medium text-foreground" title={row.label}>
            {row.label}
          </span>
          <span
            className={cn(
              "text-ui-sm",
              row.status === "error" ? "text-destructive" : "text-muted-foreground",
            )}
          >
            {status}
          </span>
          {detail ? <span className="text-ui-sm text-muted-foreground">{detail}</span> : null}
        </div>
        {onSignIn ? (
          <Button
            variant="outline"
            size="sm"
            className="shrink-0"
            disabled={signingIn}
            aria-label={t("settings:signInTo2", { value0: row.label })}
            onClick={onSignIn}
          >
            {t("chat:providerModelPicker_signIn")}
          </Button>
        ) : null}
      </div>
    );
  }

  const paced = row.windows.filter((window) => providerUsagePaceDetails(window));
  const hasDetails = paced.length > 0 || row.usageLines.length > 0 || Boolean(row.resetCredits);
  const hasData = hasDetails || row.windows.length > 0;

  return (
    <div className="flex flex-col">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        {icon}
        <div className="flex min-w-0 flex-1 basis-32 flex-col">
          <span className="truncate text-ui font-medium text-foreground" title={row.label}>
            {row.label}
          </span>
          {row.plan ? (
            <span className="truncate text-ui-sm text-muted-foreground">{row.plan}</span>
          ) : null}
          {row.notice ? (
            <span className="flex items-start gap-1.5 text-ui-sm text-warning">
              <TriangleAlertIcon className="mt-0.5 size-3.5 shrink-0" aria-hidden />
              <span>{row.notice}</span>
            </span>
          ) : null}
        </div>
        <div className="ml-auto flex items-center gap-3">
          <div className="flex flex-col gap-1">
            {row.windows.map((window) => {
              const label = rateLimitWindowDisplayLabel(window.label, t);
              const pace = window.pace?.status === "behind" ? window.pace : null;
              return (
                <div key={window.id} className="flex flex-col">
                  <div className="flex flex-wrap items-center justify-end gap-x-2">
                    <span
                      className="w-12 @md:w-20 truncate text-right text-ui-sm text-muted-foreground"
                      title={label}
                    >
                      {label}
                    </span>
                    <UsageLeftMeter row={window} />
                    <span className="@md:w-28 truncate text-ui-sm tabular-nums text-muted-foreground">
                      {window.resetText}
                    </span>
                  </div>
                  {pace ? (
                    <span className="text-right @md:pl-22 @md:text-left text-ui-sm tabular-nums text-warning">
                      {[pace.amountText, pace.etaText].filter(Boolean).join(" · ")}
                    </span>
                  ) : null}
                </div>
              );
            })}
            {hasData ? null : (
              <span className="text-ui-sm text-muted-foreground">
                {t("settings:noUsageDataReportedYet")}
              </span>
            )}
          </div>
          {hasDetails ? (
            <Button
              variant="ghost"
              size="icon-sm"
              className={cn(DETAILS_SLOT_CLASS_NAME, "text-muted-foreground")}
              aria-expanded={open}
              aria-label={t(
                open ? "settings:usagePage_hideDetails" : "settings:usagePage_showDetails",
                { account: row.label },
              )}
              onClick={() => setOpen((value) => !value)}
            >
              <DisclosureChevron open={open} />
            </Button>
          ) : (
            <span className={DETAILS_SLOT_CLASS_NAME} />
          )}
        </div>
      </div>
      {hasDetails ? (
        <DisclosureRegion open={open}>
          <div className="mt-2 mr-10 ml-8 flex flex-col gap-3 rounded-lg bg-foreground/[0.02] px-3 py-2">
            {paced.length > 0 ? (
              <dl className="flex flex-col gap-1 text-ui-sm tabular-nums">
                {paced.map((window) => {
                  const pace = providerUsagePaceDetails(window);
                  return (
                    <div key={window.id} className="flex items-center gap-2">
                      <dt className="w-20 shrink-0 text-muted-foreground">
                        {rateLimitWindowDisplayLabel(window.label, t)}
                      </dt>
                      <dd className="text-foreground">{pace?.amountText}</dd>
                      <dd className="ml-auto text-muted-foreground">{pace?.etaText}</dd>
                    </div>
                  );
                })}
              </dl>
            ) : null}
            {row.usageLines.length > 0 ? (
              <ProviderUsageLineList lines={row.usageLines} surface="detail" />
            ) : null}
            {row.resetCredits ? (
              <ProviderUsageResetCredits resetCredits={row.resetCredits} className="space-y-0.5" />
            ) : null}
          </div>
        </DisclosureRegion>
      ) : null}
    </div>
  );
}
