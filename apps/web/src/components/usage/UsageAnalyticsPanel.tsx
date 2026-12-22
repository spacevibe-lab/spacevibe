// FILE: UsageAnalyticsPanel.tsx
// Purpose: The Usage page's period view: This period (figures that pick the daily chart's
//          measure), Where it
//          went (a share bar by agent, model, project or starter), When you work, and how the
//          numbers are counted. "In SpaceVibe" uses SpaceVibe's own records; "This Mac" /
//          "This Device" also reads Claude Code and Codex session files. Cost is at API
//          rates: the provider's own figure when it reports one, else API list prices.
// Layer: Web UI
// Exports: UsageAnalyticsPanel

import type { StatsUsageAnalyticsScope } from "@spacevibe/contracts";
import { formatCompact, formatNumber } from "~/lib/usageFormatting";
import { useQuery } from "@tanstack/react-query";
import { useRadioGroupKeyboardNav } from "~/hooks/useRadioGroupKeyboardNav";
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
  busiestTimeLabel,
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

const SHADE_STEPS = [100, 72, 52, 38, 28, 20, 14, 10];

/** Steps of one colour, so entries without a colour of their own can still be told apart. */
function shadeOf(color: string, index: number): string {
  return `color-mix(in srgb, ${color} ${SHADE_STEPS[index % SHADE_STEPS.length]}%, transparent)`;
}

/** The provider's icon; a neutral dot when the provider is unknown. */
function ProviderMark(props: { provider: UsageAnalyticsProvider }) {
  // The unknown provider's colour dot is already beside it.
  return props.provider === "unknown" ? null : (
    <ProviderIcon provider={props.provider} className="size-3.5 shrink-0" />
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

  const scopeLabel = scope === "mac" ? deviceScope.pickerLabel : "In SpaceVibe";
  const controls = (
    <div className="flex flex-wrap items-center justify-end gap-x-4 gap-y-2 pb-1">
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
        onMetricChange={setMetricChoice}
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
  onMetricChange: (metric: UsageAnalyticsMetric) => void;
  by: Breakdown;
  onByChange: (by: Breakdown) => void;
  period: (content: ReactNode) => ReactNode;
}) {
  const { view, metric } = props;
  const [hidden, setHidden] = useState<ReadonlySet<UsageAnalyticsProvider>>(() => new Set());
  const { t } = useTranslation();
  const [howOpen, setHowOpen] = useState(false);
  const metricItemProps = useRadioGroupKeyboardNav<UsageAnalyticsMetric>({
    values: ["cost", "tokens"],
    value: metric,
    onValueChange: props.onMetricChange,
  });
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
  const shownValue = (day: (typeof view.days)[number]) =>
    seriesProviders.reduce((sum, provider) => {
      const amount = day.byProvider[provider];
      return sum + (amount ? valueOf(amount) : 0);
    }, 0);
  const peakDay = view.days.reduce<(typeof view.days)[number] | null>(
    (best, day) => (!best || shownValue(day) > shownValue(best) ? day : best),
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
  const busiest = busiestTimeLabel(view.rhythm);
  // Per day of the period, over the providers the chart shows.
  const average =
    view.days.reduce((sum, day) => sum + shownValue(day), 0) / Math.max(1, view.days.length);
  // Never an empty card: without origins the tab is not offered.
  const by = props.by === "started" && !originTotalShown ? "agents" : props.by;
  const peak =
    peakDay && shownValue(peakDay) > 0
      ? `Peak day ${peakDay.date.toLocaleDateString(undefined, { month: "short", day: "numeric" })}, ${format(shownValue(peakDay))}${metric === "tokens" ? " tokens" : ""}.`
      : null;
  // Claude Code deletes old session files, so an earlier period on this Mac can look
  // emptier than it was.
  const change =
    view.scope === "mac"
      ? null
      : percentChange(total, view.previous ? valueOf(view.previous) : null);
  const cost = {
    metric: "cost" as const,
    value: formatUsd(view.totals.costUsd),
    label: "API cost",
    detail:
      view.totals.turns > 0
        ? `${formatUsd(view.totals.costUsd / view.totals.turns)} per turn`
        : "No turns",
  };
  const tokens = {
    metric: "tokens" as const,
    value: formatTokens(view.totals.tokens),
    label: "tokens",
    detail: `${formatTokens(view.activeDays ? view.totals.tokens / view.activeDays : 0)} per active day`,
  };
  const figures = [
    cost,
    tokens,
    {
      metric: null,
      value: formatNumber(view.totals.turns),
      label: "turns",
      detail: `${formatNumber(view.totals.failedTurns)} ended in error`,
    },
    {
      metric: null,
      value: `${view.activeDays} of ${props.rangeDays}`,
      label: "active days",
      detail: null,
    },
  ];

  const rows: ReadonlyArray<BreakdownRow> =
    by === "agents"
      ? providers.toSorted(byMetric).map((provider) => ({
          key: provider.provider,
          icon: <ProviderMark provider={provider.provider} />,
          color: PROVIDER_SERIES_COLOR[provider.provider],
          name: providerLabel(provider.provider),
          turns: provider.turns,
          tokens: provider.tokens,
          costUsd: provider.costUsd,
        }))
      : by === "models"
        ? models.slice(0, 12).map((model, index, listed) => ({
            key: `${model.provider}-${model.model}`,
            icon: <ProviderMark provider={model.provider} />,
            // A provider's second model steps down from its colour, its third further.
            color: shadeOf(
              PROVIDER_SERIES_COLOR[model.provider],
              listed.slice(0, index).filter((other) => other.provider === model.provider).length,
            ),
            name: model.model,
            turns: model.turns,
            tokens: model.tokens,
            costUsd: model.costUsd,
          }))
        : by === "projects"
          ? projects.slice(0, 8).map((project, index) => ({
              key: project.projectId ?? "chats",
              color: shadeOf("var(--foreground)", index),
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
            ).map(([origin, label], index) => ({
              key: origin,
              color: shadeOf("var(--foreground)", index),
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

  // Rows past the listed few still take their part of the bar.
  const unlisted = percentOf(
    rowTotal - rows.reduce((sum, row) => sum + rowValue(row), 0),
    rowTotal,
  );

  const figureTile = (figure: (typeof figures)[number]) => {
    const choice = figure.metric;
    const content = (
      <>
        <span className={HINT_CLASS_NAME}>{figure.label}</span>
        <span className="max-w-full truncate text-ui-xl font-medium tabular-nums text-foreground">
          {figure.value}
        </span>
        <span className={cn(HINT_CLASS_NAME, "max-w-full truncate")}>{figure.detail}</span>
      </>
    );
    const className = "flex min-w-0 flex-col items-start rounded-lg p-2 text-left";
    return choice ? (
      <button
        key={figure.label}
        type="button"
        role="radio"
        aria-checked={metric === choice}
        className={cn(
          className,
          "cursor-pointer outline-hidden transition-colors focus-visible:ring-2 focus-visible:ring-ring",
          metric === choice ? "bg-foreground/[0.07]" : "hover:bg-foreground/[0.04]",
        )}
        onClick={() => props.onMetricChange(choice)}
        {...metricItemProps(choice)}
      >
        {content}
      </button>
    ) : (
      <div key={figure.label} className={className}>
        {content}
      </div>
    );
  };

  return (
    <div className="flex flex-col gap-6">
      {props.period(
        <>
          {/* Cost and tokens pick what the chart and Where it went measure. */}
          <div className="grid grid-cols-2 gap-1 @lg/usage:grid-cols-4">
            {/* `contents` keeps the two choices in the grid while grouping only them. */}
            <div role="radiogroup" aria-label="Metric" className="contents">
              {figures.filter((figure) => figure.metric !== null).map(figureTile)}
            </div>
            {figures.filter((figure) => figure.metric === null).map(figureTile)}
          </div>
          <DailyBarChart
            days={view.days}
            providers={seriesProviders}
            metric={metric}
            format={format}
            height={210}
            average={average}
          />
          <div className="flex flex-wrap items-center justify-between gap-2">
            <ChartLegend providers={legendProviders} hidden={hidden} onToggle={toggleProvider} />
            {average > 0 ? (
              <span className={cn(HINT_CLASS_NAME, "flex items-center gap-2 tabular-nums")}>
                <span aria-hidden className="w-4 border-t border-dashed border-muted-foreground" />
                avg {format(average)} a day
              </span>
            ) : null}
          </div>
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
            <div aria-hidden className="flex h-7 gap-0.5 overflow-hidden rounded-lg">
              {rows
                .filter((row) => rowValue(row) > 0)
                .map((row) => (
                  // Grown by share, not by amount: flex only fills the bar once grow sums past 1.
                  <span
                    key={row.key}
                    className="min-w-0.5 basis-0"
                    style={{ flexGrow: percentOf(rowValue(row), rowTotal), background: row.color }}
                  />
                ))}
              {unlisted > 0 ? (
                <span className="basis-0 bg-foreground/[0.06]" style={{ flexGrow: unlisted }} />
              ) : null}
            </div>
            <ul className="grid grid-cols-1 gap-3 @sm/usage:grid-cols-2 @lg/usage:grid-cols-3">
              {rows.map((row) => {
                const share = percentOf(rowValue(row), rowTotal);
                return (
                  <li key={row.key} className="flex min-w-0 flex-col">
                    <span className="flex min-w-0 items-center gap-2">
                      <span
                        aria-hidden
                        className="size-2.5 shrink-0 rounded-full"
                        style={{ background: row.color }}
                      />
                      {row.icon}
                      <span className="truncate text-ui text-foreground" title={row.name}>
                        {row.name}
                      </span>
                    </span>
                    <span className="truncate text-ui-lg font-medium tabular-nums text-foreground">
                      {byTokens ? formatTokens(row.tokens) : formatRowCost(row.costUsd)}
                    </span>
                    <span className={cn(HINT_CLASS_NAME, "tabular-nums")}>
                      {[
                        `${share}%`,
                        row.turns === null ? null : `${formatNumber(row.turns)} turns`,
                        row.turns === null
                          ? null
                          : byTokens
                            ? formatRowCost(row.costUsd)
                            : `${formatTokens(row.tokens)} tokens`,
                      ]
                        .filter(Boolean)
                        .join(" · ")}
                    </span>
                  </li>
                );
              })}
            </ul>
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
            {busiest ? <p className="text-ui-lg font-medium text-foreground">{busiest}</p> : null}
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
  readonly color: string;
  readonly name: string;
  readonly turns: number | null;
  readonly tokens: number;
  readonly costUsd: number | null;
}
