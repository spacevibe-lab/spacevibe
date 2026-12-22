// FILE: UsageLimits.tsx
// Purpose: The Usage page's Limits group: a card per account with a full-width meter per
//          window, the card of a low account edged in the warning colour. Pace, usage lines
//          and banked resets open inside the card. Accounts that could not be read share one card.
//          Two columns fill independently, so card heights never have to match.
// Layer: Web UI
// Exports: UsageLimits

import type { ProviderInstanceOption } from "~/appSettings";
import { ProviderIcon } from "~/components/ProviderIcon";
import { ProviderUsageLineList } from "~/components/ProviderUsageLineList";
import { ProviderUsageResetCredits } from "~/components/ProviderUsageResetCredits";
import { SettingsCard, SettingsSectionShell } from "~/components/settings/SettingsPanelPrimitives";
import { UsageProgressTrack } from "~/components/UsageProgressTrack";
import { Badge } from "~/components/ui/badge";
import { Button } from "~/components/ui/button";
import { DisclosureChevron } from "~/components/ui/DisclosureChevron";
import { DisclosureRegion } from "~/components/ui/DisclosureRegion";
import { Skeleton } from "~/components/ui/skeleton";
import { TriangleAlertIcon } from "~/lib/icons";
import {
  localizedProviderUsageNeedsAuthDetail,
  providerUsagePaceDetails,
  providerUsageProgressTrackProps,
} from "~/lib/providerUsageDisplay";
import { rateLimitWindowDisplayLabel } from "~/lib/rateLimits";
import { cn } from "~/lib/utils";
import { useTranslation } from "~/i18n";
import { Fragment, type ReactNode, useState } from "react";

import { splitLimitColumns, type UsageLimitRow } from "./usageLimits.logic";

const GRID_CLASS_NAME = "grid grid-cols-1 items-start gap-3 @lg/usage:grid-cols-2";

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
  // Held here because a card that changes column remounts.
  const [openIds, setOpenIds] = useState<ReadonlySet<string>>(new Set());
  const toggle = (id: string) =>
    setOpenIds((current) => {
      const next = new Set(current);
      if (!next.delete(id)) next.add(id);
      return next;
    });
  const accounts = props.rows.filter((row) => row.status === "ok");
  const others = props.rows.filter((row) => row.status !== "ok");
  const message = (content: ReactNode) => (
    <SettingsCard divided={false}>
      <div className="flex items-center justify-between gap-3 p-3">{content}</div>
    </SettingsCard>
  );
  const cards = accounts.map((row) => ({
    key: row.instanceId as string,
    // In units of one window meter; the card's head and Details button count as one.
    height: row.windows.length + 1,
    node: (
      <AccountCard
        row={row}
        open={openIds.has(row.instanceId)}
        onToggle={() => toggle(row.instanceId)}
      />
    ),
  }));
  if (others.length > 0) {
    cards.push({
      key: "unread",
      height: others.length,
      node: (
        <SettingsCard divided={false}>
          <div className="flex flex-col gap-3 p-3">
            {others.map((row) => {
              const account = props.signInAccount(row);
              return (
                <UnreadRow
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
            })}
          </div>
        </SettingsCard>
      ),
    });
  }
  const leftCount = splitLimitColumns(cards.map((card) => card.height));
  const columns = [
    { side: "left", cards: cards.slice(0, leftCount) },
    { side: "right", cards: cards.slice(leftCount) },
  ];
  return (
    <SettingsSectionShell title="settings:usagePage_limits">
      {props.loading ? (
        <div className={GRID_CLASS_NAME}>
          {[0, 1].map((index) => (
            <Skeleton key={index} className="h-40 w-full" />
          ))}
        </div>
      ) : props.failed ? (
        message(
          <>
            <span className="text-ui text-foreground">{t("settings:usagePage_loadFailed")}</span>
            <Button variant="outline" size="sm" onClick={props.onRetry}>
              {t("settings:usagePage_tryAgain")}
            </Button>
          </>,
        )
      ) : props.rows.length === 0 ? (
        message(
          <p className="text-ui text-muted-foreground">{t("settings:usagePage_noAccounts")}</p>,
        )
      ) : (
        <div className={GRID_CLASS_NAME}>
          {columns.map((column) => (
            // One column on a narrow lane: the wrappers vanish and the cards keep their order.
            <div
              key={column.side}
              className="contents @lg/usage:flex @lg/usage:min-w-0 @lg/usage:flex-col @lg/usage:gap-3"
            >
              {column.cards.map((card) => (
                <Fragment key={card.key}>{card.node}</Fragment>
              ))}
            </div>
          ))}
        </div>
      )}
    </SettingsSectionShell>
  );
}

function AccountHead({ row, children }: { row: UsageLimitRow; children?: ReactNode }) {
  return (
    <div className="flex items-center gap-2">
      <ProviderIcon provider={row.provider} className="size-5 shrink-0" />
      <span className="truncate text-ui font-medium text-foreground" title={row.label}>
        {row.label}
      </span>
      {row.plan ? (
        <span className="truncate text-ui-sm text-muted-foreground">{row.plan}</span>
      ) : null}
      <span className="ml-auto flex shrink-0 items-center">{children}</span>
    </div>
  );
}

/** An account that reports no usage: signed out, unavailable or unsupported. */
function UnreadRow({
  row,
  signingIn,
  onSignIn,
}: {
  row: UsageLimitRow;
  signingIn: boolean;
  onSignIn: (() => void) | undefined;
}) {
  const { t } = useTranslation();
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
    <div className="flex flex-col gap-1">
      <AccountHead row={row}>
        {onSignIn ? (
          <Button
            variant="outline"
            size="sm"
            disabled={signingIn}
            aria-label={t("settings:signInTo2", { value0: row.label })}
            onClick={onSignIn}
          >
            {t("chat:providerModelPicker_signIn")}
          </Button>
        ) : (
          <span
            className={cn(
              "text-ui-sm",
              row.status === "error" ? "text-destructive" : "text-muted-foreground",
            )}
          >
            {status}
          </span>
        )}
      </AccountHead>
      {detail ? <span className="text-ui-sm text-muted-foreground">{detail}</span> : null}
    </div>
  );
}

function AccountCard({
  row,
  open,
  onToggle,
}: {
  row: UsageLimitRow;
  open: boolean;
  onToggle: () => void;
}) {
  const { t } = useTranslation();
  const low = row.windows.some((window) => window.remainingTone !== "healthy");
  const paced = row.windows.filter((window) => providerUsagePaceDetails(window));
  const hasDetails = paced.length > 0 || row.usageLines.length > 0 || Boolean(row.resetCredits);

  return (
    <SettingsCard divided={false} className={cn(low && "border-warning/40")}>
      <div className="flex flex-col gap-3 p-3">
        <AccountHead row={row}>
          {low ? (
            <Badge variant="warning" size="sm">
              {t("settings:usagePage_low")}
            </Badge>
          ) : null}
        </AccountHead>
        {row.notice ? (
          <span className="flex items-start gap-1.5 text-ui-sm text-warning">
            <TriangleAlertIcon className="mt-0.5 size-3.5 shrink-0" aria-hidden />
            <span>{row.notice}</span>
          </span>
        ) : null}
        {row.windows.map((window) => {
          const lowWindow = window.remainingTone !== "healthy";
          const runsOut = window.pace?.status === "behind" ? window.pace.etaText : null;
          return (
            <div key={window.id} className="flex flex-col gap-1">
              <div className="flex items-baseline justify-between gap-2">
                <span className="truncate text-ui-sm text-muted-foreground">
                  {rateLimitWindowDisplayLabel(window.label, t)}
                </span>
                <span
                  className={cn(
                    "shrink-0 text-ui font-medium tabular-nums",
                    lowWindow ? "text-warning" : "text-foreground",
                  )}
                >
                  {window.leftText}
                </span>
              </div>
              <UsageProgressTrack
                {...providerUsageProgressTrackProps(window)}
                markerPercent={null}
                className="h-2 bg-foreground/10"
                fillClassName={lowWindow ? "bg-warning" : "bg-muted-foreground"}
              />
              <span className="text-ui-sm tabular-nums text-muted-foreground">
                {window.resetText}
                {runsOut ? (
                  <span className="text-warning">
                    {window.resetText ? " · " : ""}
                    {runsOut}
                  </span>
                ) : null}
              </span>
            </div>
          );
        })}
        {hasDetails || row.windows.length > 0 ? null : (
          <span className="text-ui-sm text-muted-foreground">
            {t("settings:noUsageDataReportedYet")}
          </span>
        )}
        {hasDetails ? (
          <div className="flex flex-col">
            <Button
              variant="ghost"
              size="sm"
              className="-ml-2 self-start text-muted-foreground"
              aria-expanded={open}
              aria-label={t(
                open ? "settings:usagePage_hideDetails" : "settings:usagePage_showDetails",
                { account: row.label },
              )}
              onClick={onToggle}
            >
              <DisclosureChevron open={open} />
              {t("settings:usagePage_details")}
            </Button>
            <DisclosureRegion open={open}>
              <div className="flex flex-col gap-3 pt-2">
                {paced.length > 0 ? (
                  <dl className="flex flex-col gap-1 text-ui-sm tabular-nums">
                    {paced.map((window) => {
                      const pace = providerUsagePaceDetails(window);
                      return (
                        <div key={window.id} className="flex flex-wrap items-center gap-x-2">
                          <dt className="text-muted-foreground">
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
                  <ProviderUsageResetCredits
                    resetCredits={row.resetCredits}
                    className="space-y-0.5"
                  />
                ) : null}
              </div>
            </DisclosureRegion>
          </div>
        ) : null}
      </div>
    </SettingsCard>
  );
}
