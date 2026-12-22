// FILE: UsageAnalyticsPanel.tsx
// Purpose: The Usage page's period view: This period (figures and the daily chart), Where it
//          went (agents, models, projects, who started the turn), When you work, and how the
//          numbers are counted. "In SpaceVibe" uses SpaceVibe's own records; "This Mac" /
//          "This Device" also reads Claude Code and Codex session files. Cost is at API
//          rates: the provider's own figure when it reports one, else API list prices.
// Layer: Web UI
// Exports: UsageAnalyticsPanel

import type { StatsUsageAnalyticsScope } from "@spacevibe/contracts";
import { formatCompact, formatNumber } from "~/lib/usageFormatting";
import { useQuery } from "@tanstack/react-query";
import { type ReactNode, useMemo, useState } from "react";

import { ChatBubbleIcon, ChevronDownIcon, FolderIcon } from "~/lib/icons";
import { serverUsageAnalyticsQueryOptions } from "~/lib/serverReactQuery";
import { cn } from "~/lib/utils";
import { useTranslation } from "~/i18n";
import { ProviderIcon } from "../ProviderIcon";
import { SettingsSegmentedControl } from "../settings/SettingControls";
import { SettingsCard, SettingsSectionShell } from "../settings/SettingsPanelPrimitives";
import { Button } from "../ui/button";
import { DisclosureChevron } from "../ui/DisclosureChevron";
import { DisclosureRegion } from "../ui/DisclosureRegion";
import { ComposerPickerMenuPopup } from "../chat/ComposerPickerMenuPopup";
import { Menu, MenuRadioGroup, MenuRadioItem, MenuTrigger } from "../ui/menu";
import { Skeleton } from "../ui/skeleton";
import { ChartLegend, DailyBarChart, RhythmChart } from "./UsageAnalyticsCharts";
import {
  buildUsageAnalyticsView,
  localDayKey,
  percentChange,
  PROVIDER_SERIES_COLOR,
  providerLabel,
  usageAnalyticsDeviceScopeLabels,
  type UsageAnalyticsMetric,
  type UsageAnalyticsProvider,
  type UsageAnalyticsProviderTotal,
  type UsageAnalyticsRange,
  type UsageAnalyticsView,
  type UsageAnalyticsWindow,
  usageAnalyticsWindow,
} from "./usageAnalytics.logic";

type Breakdown = "agents" | "models" | "projects" | "started";

const CARD_BODY_CLASS_NAME = "flex flex-col gap-3 p-3";
const HINT_CLASS_NAME = "text-ui-sm text-muted-foreground";

const USD = new Intl.NumberFormat(undefined, {
  style: "currency",
  currency: "USD",
  currencyDisplay: "narrowSymbol",
});

const RANGES: ReadonlyArray<UsageAnalyticsRange> = ["7d", "30d", "90d", "1y"];

/** The server request for a window: it includes the period before, when fetched. */
function analyticsRequest(window: UsageAnalyticsWindow, scope: StatsUsageAnalyticsScope) {
  return {
    from: (window.previousFrom ?? window.from).toISOString(),
    to: window.to.toISOString(),
    scope,
  };
}

function formatUsd(value: number): string {
  return USD.format(value);
}

/** Axis and tooltip money: whole dollars once amounts are large. */
function formatUsdShort(value: number): string {
  if (value >= 1000) return `$${formatCompact(value)}`;
  if (value >= 10) return `$${Math.round(value)}`;
  return USD.format(value);
}

function formatTokens(value: number): string {
  return formatCompact(value);
}

/** A share of the total, hidden where the row has no room; the percent stays. */
function ShareBar(props: { share: number }) {
  return (
    <span className="hidden h-1 w-30 shrink-0 overflow-hidden rounded-full bg-foreground/10 @lg/usage:block">
      <span
        className="block h-full bg-muted-foreground"
        style={{ width: `${Math.max(0, Math.min(100, props.share))}%` }}
      />
    </span>
  );
}

/** The provider's icon; a neutral dot when the provider is unknown. */
function ProviderMark(props: { provider: UsageAnalyticsProvider }) {
  return props.provider === "unknown" ? (
    <span
      className="size-2 shrink-0 rounded-full"
      style={{ background: PROVIDER_SERIES_COLOR.unknown }}
    />
  ) : (
    <ProviderIcon provider={props.provider} className="size-5 shrink-0" />
  );
}

function percentOf(part: number, total: number): number {
  return total > 0 ? Math.round((part / total) * 1000) / 10 : 0;
}

function formatRowCost(value: number | null): string {
  return value ? formatUsd(value) : "—";
}

export function UsageAnalyticsPanel({
  initialScope = "spacevibe",
}: {
  initialScope?: StatsUsageAnalyticsScope;
} = {}) {
  const [range, setRange] = useState<UsageAnalyticsRange>("30d");
  const [metricChoice, setMetricChoice] = useState<UsageAnalyticsMetric | null>(null);
  const [scope, setScope] = useState<StatsUsageAnalyticsScope>(initialScope);
  const deviceScope = usageAnalyticsDeviceScopeLabels();
  const todayKey = localDayKey(new Date());
  // Recomputed once a day so the query keys stay stable within a day.
  const windows = useMemo(() => {
    const noon = new Date(`${todayKey}T12:00:00`);
    return new Map(RANGES.map((option) => [option, usageAnalyticsWindow(option, noon)]));
  }, [todayKey]);
  const window = windows.get(range) ?? usageAnalyticsWindow(range, new Date());
  const query = useQuery(serverUsageAnalyticsQueryOptions(analyticsRequest(window, scope)));
  // While a new period loads, the previous result stays on screen with its own
  // window, so its numbers are never laid over the new period's days.
  const data = query.data;
  const dataWindow = useMemo(() => {
    if (!data) return window;
    return (
      [...windows.values()].find((candidate) => {
        const request = analyticsRequest(candidate, data.scope);
        return request.from === data.from && request.to === data.to;
      }) ?? window
    );
  }, [data, window, windows]);
  const view = useMemo(
    () => (data ? buildUsageAnalyticsView(data, dataWindow) : null),
    [data, dataWindow],
  );
  const loadingNewPeriod = query.isPlaceholderData;
  const metric: UsageAnalyticsMetric =
    metricChoice ?? (view && view.totals.costUsd > 0 ? "cost" : "tokens");

  const [by, setBy] = useState<Breakdown>("agents");

  const metricControl = (
    <SettingsSegmentedControl<UsageAnalyticsMetric>
      ariaLabel="Metric"
      value={metric}
      onValueChange={setMetricChoice}
      options={[
        { value: "cost", label: "Cost" },
        { value: "tokens", label: "Tokens" },
      ]}
    />
  );
  const scopeLabel = scope === "mac" ? deviceScope.pickerLabel : "In SpaceVibe";
  const controls = (
    <div className="flex flex-wrap items-center justify-end gap-x-4 gap-y-2 pb-1">
      {metricControl}
      <SettingsSegmentedControl<UsageAnalyticsRange>
        ariaLabel="Period"
        value={range}
        onValueChange={setRange}
        options={RANGES.map((value) => ({ value, label: value }))}
      />
      <Menu>
        <MenuTrigger
          render={
            <Button
              variant="ghost"
              size="sm"
              className="text-muted-foreground"
              aria-label={`Usage scope: ${scopeLabel}`}
            />
          }
        >
          {scopeLabel}
          <ChevronDownIcon className="size-3.5" />
        </MenuTrigger>
        <ComposerPickerMenuPopup align="end">
          <MenuRadioGroup
            value={scope}
            onValueChange={(value) => setScope(value as StatsUsageAnalyticsScope)}
          >
            <MenuRadioItem value="spacevibe">In SpaceVibe</MenuRadioItem>
            <MenuRadioItem value="mac">{deviceScope.pickerLabel}</MenuRadioItem>
          </MenuRadioGroup>
        </ComposerPickerMenuPopup>
      </Menu>
    </div>
  );

  const empty =
    view !== null &&
    view.totals.tokens === 0 &&
    view.totals.costUsd === 0 &&
    view.totals.turns === 0;
  const period = (content: ReactNode) => (
    <SettingsSectionShell title="settings:usagePage_thisPeriod" action={controls}>
      <SettingsCard divided={false}>
        <div className={CARD_BODY_CLASS_NAME}>{content}</div>
      </SettingsCard>
    </SettingsSectionShell>
  );

  if (query.isError && !view) {
    return period(
      <div className="flex items-center justify-between gap-3">
        <span className="text-ui text-foreground">Couldn’t load usage</span>
        <Button variant="outline" size="sm" onClick={() => void query.refetch()}>
          Try again
        </Button>
      </div>,
    );
  }
  if (!view) {
    return period(
      <div role="status" aria-label="Loading usage…" className="flex flex-col gap-3">
        <Skeleton className="h-10 w-full" />
        <Skeleton className="h-40 w-full" />
      </div>,
    );
  }
  if (empty) {
    return period(
      <div className="flex flex-col">
        <span className="text-ui font-medium text-foreground">No usage in this period</span>
        <span className="text-ui text-muted-foreground">
          {scope === "mac"
            ? `Chats in SpaceVibe and Claude Code or Codex sessions on ${deviceScope.inlineLabel} show up here.`
            : "Chats you run in SpaceVibe show up here as they use tokens."}
        </span>
      </div>,
    );
  }
  return (
    <div
      aria-busy={loadingNewPeriod}
      className={cn(
        "flex flex-col gap-6 transition-opacity duration-150",
        loadingNewPeriod && "opacity-50",
      )}
    >
      <UsageAnalyticsBody
        view={view}
        metric={metric}
        rangeDays={dataWindow.days.length}
        deviceScopeInlineLabel={deviceScope.inlineLabel}
        by={by}
        onByChange={setBy}
        period={period}
      />
    </div>
  );
}

function UsageAnalyticsBody(props: {
  view: UsageAnalyticsView;
  metric: UsageAnalyticsMetric;
  rangeDays: number;
  deviceScopeInlineLabel: string;
  by: Breakdown;
  onByChange: (by: Breakdown) => void;
  period: (content: ReactNode) => ReactNode;
}) {
  const { view, metric } = props;
  const [hidden, setHidden] = useState<ReadonlySet<UsageAnalyticsProvider>>(() => new Set());
  const { t } = useTranslation();
  const [howOpen, setHowOpen] = useState(false);
  const format = metric === "cost" ? formatUsdShort : formatTokens;
  const valueOf = (amount: { tokens: number; costUsd: number }) =>
    metric === "cost" ? amount.costUsd : amount.tokens;
  const total = valueOf(view.totals);
  const providers = view.providers.filter((provider) => valueOf(provider) > 0);
  const legendProviders = providers.map((provider) => provider.provider);
  const seriesProviders = legendProviders.filter((provider) => !hidden.has(provider));
  const toggleProvider = (provider: UsageAnalyticsProvider) =>
    setHidden((current) => {
      const next = new Set(current);
      if (next.has(provider)) next.delete(provider);
      else next.add(provider);
      return next;
    });
  const peakDay = view.days.reduce<(typeof view.days)[number] | null>(
    (best, day) => (!best || valueOf(day) > valueOf(best) ? day : best),
    null,
  );
  const providerNames = (source: UsageAnalyticsProviderTotal["costSource"]) =>
    view.providers
      .filter(
        (provider) =>
          provider.costSource === source &&
          (provider.tokens > 0 || provider.costUsd > 0) &&
          provider.provider !== "unknown",
      )
      .map((provider) => providerLabel(provider.provider))
      .join(", ");
  const reportedNames = providerNames("reported");
  const estimatedNames = providerNames("estimated");
  // Providers with unpriced tokens are explained by the notes about those tokens.
  const tokenOnlyNames = view.providers
    .filter(
      (provider) =>
        provider.costSource === null &&
        provider.tokens > 0 &&
        provider.provider !== "unknown" &&
        !view.unpriced.providers.has(provider.provider),
    )
    .map((provider) => providerLabel(provider.provider))
    .join(", ");
  const pricesUpdated = view.pricing.fetchedAt
    ? new Date(view.pricing.fetchedAt).toLocaleDateString(undefined, {
        month: "short",
        day: "numeric",
      })
    : null;
  const originTotal = view.origins.user + view.origins.automation + view.origins.agent;
  // Ranked by the metric on screen, so "Cost" shows the most expensive first.
  const byMetric = <T extends { tokens: number; costUsd: number }>(left: T, right: T) =>
    valueOf(right) - valueOf(left) || right.tokens - left.tokens;
  const models = view.models.toSorted(byMetric);
  const projects = view.projects.filter((project) => valueOf(project) > 0).toSorted(byMetric);
  const originTotalShown = originTotal > 0;
  // Never an empty card: without origins the tab is not offered.
  const by = props.by === "started" && !originTotalShown ? "agents" : props.by;
  const peak =
    peakDay && valueOf(peakDay) > 0
      ? `Peak day ${peakDay.date.toLocaleDateString(undefined, { month: "short", day: "numeric" })}, ${format(valueOf(peakDay))}${metric === "tokens" ? " tokens" : ""}.`
      : null;
  // Claude Code deletes old session files, so an earlier period on this Mac can look
  // emptier than it was.
  const change =
    view.scope === "mac"
      ? null
      : percentChange(total, view.previous ? valueOf(view.previous) : null);
  const cost = {
    value: formatUsd(view.totals.costUsd),
    label: "API cost",
    detail:
      view.totals.turns > 0
        ? `${formatUsd(view.totals.costUsd / view.totals.turns)} per turn`
        : "No turns",
  };
  const tokens = {
    value: formatTokens(view.totals.tokens),
    label: "tokens",
    detail: `${formatTokens(view.activeDays ? view.totals.tokens / view.activeDays : 0)} per active day`,
  };
  const figures = [
    ...(metric === "cost" ? [cost, tokens] : [tokens, cost]),
    {
      value: formatNumber(view.totals.turns),
      label: "turns",
      detail: `${formatNumber(view.totals.failedTurns)} ended in error`,
    },
    { value: `${view.activeDays} of ${props.rangeDays}`, label: "active days", detail: null },
  ];

  const rows: ReadonlyArray<BreakdownRow> =
    by === "agents"
      ? providers.toSorted(byMetric).map((provider) => ({
          key: provider.provider,
          icon: <ProviderMark provider={provider.provider} />,
          name: providerLabel(provider.provider),
          turns: provider.turns,
          tokens: provider.tokens,
          costUsd: provider.costUsd,
        }))
      : by === "models"
        ? models.slice(0, 12).map((model) => ({
            key: `${model.provider}-${model.model}`,
            icon: <ProviderMark provider={model.provider} />,
            name: model.model,
            turns: model.turns,
            tokens: model.tokens,
            costUsd: model.costUsd,
          }))
        : by === "projects"
          ? projects.slice(0, 8).map((project) => ({
              key: project.projectId ?? "chats",
              icon: project.projectId ? (
                <FolderIcon className="size-4 shrink-0 text-muted-foreground" />
              ) : (
                <ChatBubbleIcon className="size-4 shrink-0 text-muted-foreground" />
              ),
              name: project.projectId ? project.title : t("settings:usagePage_noProject"),
              turns: project.turns,
              tokens: project.tokens,
              costUsd: project.costUsd,
            }))
          : (
              [
                ["user", "You"],
                ["agent", "Other agents"],
                ["automation", "Automations"],
              ] as const
            ).map(([origin, label]) => ({
              key: origin,
              icon: null,
              name: label,
              turns: null,
              tokens: view.origins[origin],
              costUsd: null,
            }));
  // Origins carry tokens only.
  const byTokens = by === "started" || metric === "tokens";
  const rowValue = (row: BreakdownRow) => (byTokens ? row.tokens : (row.costUsd ?? 0));
  const rowTotal =
    by === "agents"
      ? total
      : by === "models"
        ? models.reduce((sum, model) => sum + valueOf(model), 0)
        : by === "projects"
          ? projects.reduce((sum, project) => sum + valueOf(project), 0)
          : originTotal;

  return (
    <div className="flex flex-col gap-6">
      {props.period(
        <>
          <dl className="grid grid-cols-2 gap-3 @lg/usage:grid-cols-4">
            {figures.map((figure) => (
              <div key={figure.label} className="flex min-w-0 flex-col-reverse justify-end">
                {figure.detail ? (
                  <dd className={cn(HINT_CLASS_NAME, "order-first truncate")}>{figure.detail}</dd>
                ) : null}
                <dt className={HINT_CLASS_NAME}>{figure.label}</dt>
                <dd className="truncate text-ui-lg font-medium tabular-nums text-foreground">
                  {figure.value}
                </dd>
              </div>
            ))}
          </dl>
          <DailyBarChart
            days={view.days}
            providers={seriesProviders}
            metric={metric}
            format={format}
            height={160}
          />
          <ChartLegend providers={legendProviders} hidden={hidden} onToggle={toggleProvider} />
          <p className={HINT_CLASS_NAME}>
            {[
              metric === "cost" ? "At API rates, not what plans bill." : null,
              peak,
              metric === "tokens"
                ? `${percentOf(view.totals.cacheReadTokens, view.totals.tokens)}% of tokens were read from cache.`
                : null,
              change === null
                ? null
                : `${change >= 0 ? "↑" : "↓"} ${Math.abs(change)}% vs previous period.`,
            ]
              .filter(Boolean)
              .join(" ")}
          </p>
        </>,
      )}

      <SettingsSectionShell
        title="settings:usagePage_whereItWent"
        action={
          <div className="pb-1">
            <SettingsSegmentedControl<Breakdown>
              ariaLabel="Group by"
              value={by}
              onValueChange={props.onByChange}
              options={[
                { value: "agents", label: "Agents" },
                { value: "models", label: "Models" },
                { value: "projects", label: "Projects" },
                ...(originTotalShown ? [{ value: "started" as const, label: "Started by" }] : []),
              ]}
            />
          </div>
        }
      >
        <SettingsCard divided={false}>
          <div className={CARD_BODY_CLASS_NAME}>
            {rows.map((row) => {
              const share = percentOf(rowValue(row), rowTotal);
              return (
                <div key={row.key} className="flex items-center gap-3">
                  {row.icon}
                  <div className="flex min-w-0 flex-1 flex-col">
                    <span className="truncate text-ui text-foreground" title={row.name}>
                      {row.name}
                    </span>
                    {row.turns === null ? null : (
                      <span className={cn(HINT_CLASS_NAME, "truncate tabular-nums")}>
                        {formatNumber(row.turns)} turns ·{" "}
                        {byTokens
                          ? formatRowCost(row.costUsd)
                          : `${formatTokens(row.tokens)} tokens`}
                      </span>
                    )}
                  </div>
                  <ShareBar share={share} />
                  <span className="w-32 shrink-0 text-right text-ui tabular-nums text-foreground">
                    {byTokens ? formatTokens(row.tokens) : formatRowCost(row.costUsd)} · {share}%
                  </span>
                </div>
              );
            })}
            {by === "started" ? (
              <p className={HINT_CLASS_NAME}>
                Tokens only: cost and turns are not split by who started the turn.
                {view.scope === "mac" ? " Counts SpaceVibe chats only." : ""}
              </p>
            ) : null}
          </div>
        </SettingsCard>
      </SettingsSectionShell>

      <SettingsSectionShell title="settings:usagePage_whenYouWork">
        <SettingsCard divided={false}>
          <div className={CARD_BODY_CLASS_NAME}>
            <RhythmChart rhythm={view.rhythm} format={formatTokens} />
            <p className={HINT_CLASS_NAME}>Tokens by weekday and hour, in your time.</p>
          </div>
        </SettingsCard>
      </SettingsSectionShell>

      <div className="flex flex-col items-start">
        <Button
          variant="ghost"
          size="sm"
          className="text-muted-foreground"
          aria-expanded={howOpen}
          onClick={() => setHowOpen((value) => !value)}
        >
          <DisclosureChevron open={howOpen} />
          How these numbers are counted
        </Button>
        <DisclosureRegion open={howOpen}>
          <ul className="flex list-disc flex-col gap-1 pt-1 pr-2 pl-8 text-ui-sm text-muted-foreground marker:text-muted-foreground">
            <li>
              Cost is at API rates. A subscription bills its own price, which can be much less.
            </li>
            {reportedNames ? <li>{reportedNames}: cost as the provider reported it.</li> : null}
            {estimatedNames ? (
              <li>
                {estimatedNames}: no cost reported, so its tokens are priced at API list prices
                {pricesUpdated ? ` (LiteLLM, updated ${pricesUpdated})` : ""}.
              </li>
            ) : null}
            {view.unpriced.tokens > 0 ? (
              <li>
                {view.pricing.status === "unavailable"
                  ? "API prices could not be downloaded"
                  : `${view.unpriced.models.join(", ") || "Some models"} ${view.unpriced.models.length === 1 ? "has" : "have"} no API list price`}
                , so {formatTokens(view.unpriced.tokens)} tokens have no cost.
              </li>
            ) : null}
            {view.unpriced.unsplitTokens > 0 ? (
              <li>
                {formatTokens(view.unpriced.unsplitTokens)} tokens from deleted or older chats have
                no input/output split, so they have no cost.
              </li>
            ) : null}
            {tokenOnlyNames ? <li>{tokenOnlyNames}: tokens only, no cost.</li> : null}
            {view.unavailableProviders.length > 0 ? (
              <li>
                {view.unavailableProviders.map((provider) => providerLabel(provider)).join(", ")}{" "}
                ran turns without reporting token usage.
              </li>
            ) : null}
            {view.scope === "mac" && view.sessionFileProviders.length > 0 ? (
              <li>
                {view.sessionFileProviders.map((provider) => providerLabel(provider)).join(", ")}:
                every session on {props.deviceScopeInlineLabel}, read from their own session files.
                Other providers: chats run in SpaceVibe.
              </li>
            ) : (
              <li>
                Only chats run in SpaceVibe are counted. Deleted chats keep the turns you started.
              </li>
            )}
            {view.scope === "mac" && view.sessionFileProviders.includes("claudeAgent") ? (
              <li>
                Claude Code deletes session files after 30 days unless set otherwise, so older
                Claude usage may be missing.
              </li>
            ) : null}
            <li>{t("settings:usagePage_limitsSource")}</li>
          </ul>
        </DisclosureRegion>
      </div>
    </div>
  );
}

interface BreakdownRow {
  readonly key: string;
  readonly icon: ReactNode;
  readonly name: string;
  readonly turns: number | null;
  readonly tokens: number;
  readonly costUsd: number | null;
}
