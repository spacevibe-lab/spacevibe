// FILE: UsageAnalyticsCharts.tsx
// Purpose: The Usage page's charts as hand-drawn SVG and HTML: a daily stacked bar
//          chart and a weekday-by-hour grid. Both share one hover tooltip; the daily
//          chart has a provider legend, which hides or shows series.
// Layer: Web presentation
// Exports: ChartLegend, ChartTooltip, DailyBarChart, RhythmChart

import { type ReactNode, useState } from "react";

import { useContainerSize } from "~/hooks/useContainerSize";
import { cn } from "~/lib/utils";
import {
  clockLabel,
  PROVIDER_SERIES_COLOR,
  providerLabel,
  type UsageAnalyticsDay,
  type UsageAnalyticsMetric,
  type UsageAnalyticsProvider,
} from "./usageAnalytics.logic";

// Charts draw at their measured pixel width so labels keep their real size; this is
// the width used before the first measurement.
const DEFAULT_VIEW_WIDTH = 800;
const MIN_VIEW_WIDTH = 240;
const PLOT_LEFT = 44;
const PLOT_TOP = 8;
const AXIS_GAP = 22;

type Format = (value: number) => string;

/** 1, 2 or 5 times a power of ten, at or above `value`. */
function niceCeiling(value: number): number {
  if (!(value > 0)) return 1;
  const power = 10 ** Math.floor(Math.log10(value));
  for (const step of [1, 2, 5, 10]) {
    if (step * power >= value) return step * power;
  }
  return 10 * power;
}

function amountOf(
  value: { tokens: number; costUsd: number } | undefined,
  metric: UsageAnalyticsMetric,
): number {
  if (!value) return 0;
  return metric === "cost" ? value.costUsd : value.tokens;
}

function dayLabel(date: Date): string {
  return date.toLocaleDateString(undefined, { month: "short", day: "numeric" });
}

function longDayLabel(date: Date): string {
  return date.toLocaleDateString(undefined, { weekday: "short", month: "short", day: "numeric" });
}

/** Indexes of the days that get an x-axis label: first, last, and a few between. */
function labelIndexes(count: number): number[] {
  if (count <= 1) return [0];
  const marks = Math.min(5, count);
  return [
    ...new Set(
      Array.from({ length: marks }, (_, i) => Math.round((i * (count - 1)) / (marks - 1))),
    ),
  ];
}

// ── Shared pieces ──────────────────────────────────────────────────────

export interface ChartTooltipRow {
  readonly key: string;
  readonly label: string;
  readonly value: string;
  readonly color?: string;
}

/**
 * The hover card every chart uses. `left` is a CSS length inside the chart's
 * positioned wrapper; past the middle it opens to the left so it never clips.
 */
export function ChartTooltip(props: {
  left: string;
  top?: number;
  flip: boolean;
  title: string;
  rows: ReadonlyArray<ChartTooltipRow>;
  total?: { readonly label: string; readonly value: string };
}) {
  return (
    <div
      role="tooltip"
      className={cn(
        "pointer-events-none absolute z-10 w-52 rounded-lg border bg-popover px-3 py-2.5 shadow-md",
        props.flip ? "-translate-x-[calc(100%+10px)]" : "translate-x-2.5",
      )}
      style={{ left: props.left, top: props.top ?? 4 }}
    >
      <div className="pb-1.5 text-ui-sm font-medium text-foreground">{props.title}</div>
      {props.rows.length > 0 ? (
        <div className="space-y-1">
          {props.rows.map((row) => (
            <div key={row.key} className="flex items-center gap-2 text-ui-sm">
              {row.color ? (
                <span className="size-2 shrink-0 rounded-[2px]" style={{ background: row.color }} />
              ) : null}
              <span className="flex-1 truncate text-muted-foreground">{row.label}</span>
              <span className="tabular-nums text-foreground">{row.value}</span>
            </div>
          ))}
        </div>
      ) : null}
      {props.total ? (
        <div className="mt-1.5 flex justify-between border-t pt-1.5 text-ui-sm font-medium text-foreground">
          <span>{props.total.label}</span>
          <span className="tabular-nums">{props.total.value}</span>
        </div>
      ) : null}
    </div>
  );
}

/** Provider legend; each entry hides or shows that provider's series in the charts. */
export function ChartLegend(props: {
  providers: ReadonlyArray<UsageAnalyticsProvider>;
  hidden: ReadonlySet<UsageAnalyticsProvider>;
  onToggle: (provider: UsageAnalyticsProvider) => void;
}) {
  return (
    <div className="flex flex-wrap items-center gap-1">
      {props.providers.map((provider) => {
        const shown = !props.hidden.has(provider);
        return (
          <button
            key={provider}
            type="button"
            aria-pressed={shown}
            title={shown ? `Hide ${providerLabel(provider)}` : `Show ${providerLabel(provider)}`}
            onClick={() => props.onToggle(provider)}
            className={cn(
              "flex h-6 items-center gap-1.5 rounded-md px-1.5 text-ui-sm transition-colors hover:bg-foreground/[0.05] focus-visible:ring-1 focus-visible:ring-ring focus-visible:outline-none",
              shown
                ? "text-muted-foreground"
                : "text-[var(--color-text-foreground-tertiary)] line-through",
            )}
          >
            <span
              className={cn("size-2 rounded-full", !shown && "opacity-40")}
              style={{ background: PROVIDER_SERIES_COLOR[provider] }}
            />
            {providerLabel(provider)}
          </button>
        );
      })}
    </div>
  );
}

function dayTooltipRows(
  day: UsageAnalyticsDay,
  providers: ReadonlyArray<UsageAnalyticsProvider>,
  metric: UsageAnalyticsMetric,
  format: Format,
): ChartTooltipRow[] {
  return providers
    .filter((provider) => amountOf(day.byProvider[provider], metric) > 0)
    .map((provider) => ({
      key: provider,
      label: providerLabel(provider),
      value: format(amountOf(day.byProvider[provider], metric)),
      color: PROVIDER_SERIES_COLOR[provider],
    }));
}

function ChartFrame(props: {
  width: number;
  height: number;
  max: number;
  format: Format;
  children: ReactNode;
  xLabels: ReadonlyArray<{ x: number; text: string; anchor: "start" | "middle" | "end" }>;
}) {
  const bottom = props.height - AXIS_GAP;
  return (
    <svg
      viewBox={`0 0 ${props.width} ${props.height}`}
      className="block h-auto w-full overflow-visible"
      role="presentation"
    >
      {[0, 0.5, 1].map((fraction) => {
        const y = bottom - fraction * (bottom - PLOT_TOP);
        return (
          <g key={fraction}>
            <line
              x1={PLOT_LEFT}
              x2={props.width - 4}
              y1={y}
              y2={y}
              className={fraction === 0 ? "stroke-border" : "stroke-border/60"}
              strokeWidth={1}
            />
            <text
              x={PLOT_LEFT - 8}
              y={y + 4}
              textAnchor="end"
              className="fill-muted-foreground text-ui-2xs tabular-nums"
            >
              {fraction === 0 ? "0" : props.format(props.max * fraction)}
            </text>
          </g>
        );
      })}
      {props.children}
      {props.xLabels.map((label) => (
        <text
          key={`${label.x}-${label.text}`}
          x={label.x}
          y={props.height - 4}
          textAnchor={label.anchor}
          className="fill-muted-foreground text-ui-2xs"
        >
          {label.text}
        </text>
      ))}
    </svg>
  );
}

function xAxisLabels(
  days: ReadonlyArray<UsageAnalyticsDay>,
  xAt: (index: number) => number,
): Array<{ x: number; text: string; anchor: "start" | "middle" | "end" }> {
  const indexes = labelIndexes(days.length);
  return indexes.map((index, position) => ({
    x: xAt(index),
    text: days[index] ? dayLabel(days[index].date) : "",
    anchor: position === 0 ? "start" : position === indexes.length - 1 ? "end" : "middle",
  }));
}

/** Invisible full-height columns, one per day, that report which day the pointer is over. */
function HoverColumns(props: {
  count: number;
  left: (index: number) => number;
  width: number;
  height: number;
  onHover: (index: number) => void;
}) {
  return Array.from({ length: props.count }, (_, index) => (
    <rect
      // Days are positional: the column index is the day.
      key={index}
      x={props.left(index)}
      y={PLOT_TOP}
      width={props.width}
      height={props.height}
      fill="transparent"
      onMouseEnter={() => props.onHover(index)}
    />
  ));
}

/** The chart wrapper's element and the width to draw at, in pixels. */
function useChartWidth(fallback: number | undefined) {
  const [element, setElement] = useState<HTMLDivElement | null>(null);
  const size = useContainerSize(element);
  const width = Math.max(MIN_VIEW_WIDTH, Math.round(size?.width ?? fallback ?? DEFAULT_VIEW_WIDTH));
  return { ref: setElement, width };
}

// ── Charts ─────────────────────────────────────────────────────────────

interface DayChartProps {
  days: ReadonlyArray<UsageAnalyticsDay>;
  providers: ReadonlyArray<UsageAnalyticsProvider>;
  metric: UsageAnalyticsMetric;
  format: Format;
  /** Width before the first measurement, in pixels. */
  width?: number;
  /** Drawing height in pixels. */
  height?: number;
  /** Draws a dashed line at this value, in the chart's own units. */
  average?: number;
}

export function DailyBarChart(props: DayChartProps) {
  const { ref, width } = useChartWidth(props.width);
  const height = props.height ?? 220;
  const [hovered, setHovered] = useState<number | null>(null);
  const bottom = height - AXIS_GAP;
  const plotHeight = bottom - PLOT_TOP;
  const dayTotal = (day: UsageAnalyticsDay) =>
    props.providers.reduce(
      (sum, provider) => sum + amountOf(day.byProvider[provider], props.metric),
      0,
    );
  const max = niceCeiling(Math.max(0, ...props.days.map(dayTotal)));
  const step = (width - 4 - PLOT_LEFT) / Math.max(1, props.days.length);
  const barWidth = Math.max(1, step * 0.78);
  const hoveredDay = hovered === null ? null : props.days[hovered];

  return (
    <div ref={ref} className="relative" onMouseLeave={() => setHovered(null)}>
      <ChartFrame
        width={width}
        height={height}
        max={max}
        format={props.format}
        xLabels={xAxisLabels(props.days, (index) => PLOT_LEFT + index * step + step / 2)}
      >
        {props.days.map((day, index) => {
          const x = PLOT_LEFT + index * step + (step - barWidth) / 2;
          let y = bottom;
          return (
            <g key={day.key} opacity={hovered !== null && hovered !== index ? 0.45 : 1}>
              {/* Largest provider at the bottom of every stack. */}
              {props.providers.map((provider) => {
                const h = (amountOf(day.byProvider[provider], props.metric) / max) * plotHeight;
                if (h < 0.5) return null;
                y -= h;
                return (
                  <rect
                    key={provider}
                    x={x}
                    y={y}
                    width={barWidth}
                    height={Math.max(0.5, h - 1)}
                    rx={Math.min(2, barWidth / 3)}
                    style={{ fill: PROVIDER_SERIES_COLOR[provider] }}
                  />
                );
              })}
            </g>
          );
        })}
        {props.average !== undefined && props.average > 0 ? (
          <line
            x1={PLOT_LEFT}
            x2={width - 4}
            y1={bottom - (Math.min(props.average, max) / max) * plotHeight}
            y2={bottom - (Math.min(props.average, max) / max) * plotHeight}
            className="stroke-muted-foreground"
            strokeDasharray="4 3"
            strokeWidth={1}
            pointerEvents="none"
          />
        ) : null}
        <HoverColumns
          count={props.days.length}
          left={(index) => PLOT_LEFT + index * step}
          width={step}
          height={plotHeight}
          onHover={setHovered}
        />
      </ChartFrame>
      {hoveredDay && hovered !== null ? (
        <ChartTooltip
          left={`${((PLOT_LEFT + (hovered + 0.5) * step) / width) * 100}%`}
          flip={hovered > props.days.length / 2}
          title={longDayLabel(hoveredDay.date)}
          rows={dayTooltipRows(hoveredDay, props.providers, props.metric, props.format)}
          total={{ label: "Total", value: props.format(dayTotal(hoveredDay)) }}
        />
      ) : null}
    </div>
  );
}

const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const HOURS = Array.from({ length: 24 }, (_, hour) => hour);
const RHYTHM_ROW_PX = 22;
const HOUR_LABELS = ["12 am", "6 am", "12 pm", "6 pm"];
/** Cell shades by share of the busiest hour. */
const RHYTHM_SHADES = ["bg-foreground/[0.05]", "bg-info/30", "bg-info/55", "bg-info"] as const;

function rhythmShade(share: number): string {
  if (share <= 0) return RHYTHM_SHADES[0];
  if (share <= 1 / 3) return RHYTHM_SHADES[1];
  return RHYTHM_SHADES[share <= 2 / 3 ? 2 : 3];
}

function hourRange(weekday: number, hour: number): string {
  return `${WEEKDAYS[weekday]} ${clockLabel(hour)}–${clockLabel(hour + 1)}`;
}

/** Tokens by local weekday and hour, as a grid of cells tinted with the accent. */
export function RhythmChart(props: {
  rhythm: ReadonlyArray<ReadonlyArray<number>>;
  format: Format;
}) {
  const [hovered, setHovered] = useState<{ weekday: number; hour: number } | null>(null);
  const max = Math.max(0, ...props.rhythm.flat());
  const columns = { gridTemplateColumns: "repeat(24, minmax(0, 1fr))" };
  const hoveredValue = hovered ? (props.rhythm[hovered.weekday]?.[hovered.hour] ?? 0) : 0;
  return (
    <div className="relative" onMouseLeave={() => setHovered(null)}>
      {WEEKDAYS.map((label, weekday) => {
        const hours = props.rhythm[weekday] ?? [];
        return (
          <div key={label} className="flex items-center gap-2" style={{ height: RHYTHM_ROW_PX }}>
            <span className="w-8 shrink-0 text-ui-2xs text-muted-foreground">{label}</span>
            <div className="grid flex-1 gap-1" style={columns}>
              {HOURS.map((hour) => {
                const value = hours[hour] ?? 0;
                return (
                  <span
                    key={hour}
                    {...(value > 0
                      ? {
                          role: "img",
                          "aria-label": `${hourRange(weekday, hour)}, ${props.format(value)} tokens`,
                        }
                      : {})}
                    className={cn(
                      "h-[18px] rounded-sm",
                      rhythmShade(max > 0 ? value / max : 0),
                      hovered?.weekday === weekday &&
                        hovered.hour === hour &&
                        "ring-2 ring-foreground/25",
                    )}
                    onMouseEnter={() => setHovered({ weekday, hour })}
                  />
                );
              })}
            </div>
          </div>
        );
      })}
      <div className="flex items-center gap-2 pt-1.5">
        <span className="w-8 shrink-0" />
        <div className="grid flex-1 grid-cols-4 text-ui-2xs text-muted-foreground tabular-nums">
          {HOUR_LABELS.map((label) => (
            <span key={label}>{label}</span>
          ))}
        </div>
      </div>
      <div
        aria-hidden
        className="flex items-center justify-end gap-1 pt-1 text-ui-2xs text-muted-foreground"
      >
        Less
        {RHYTHM_SHADES.map((shade) => (
          <span key={shade} className={cn("size-2.5 rounded-xs", shade)} />
        ))}
        More
      </div>
      {hovered ? (
        <ChartTooltip
          // The grid starts after the 2rem day label and its 0.5rem gap.
          left={`calc(2.5rem + ${(hovered.hour + 0.5) / 24} * (100% - 2.5rem))`}
          top={(hovered.weekday + 1) * RHYTHM_ROW_PX + 4}
          flip={hovered.hour >= 12}
          title={hourRange(hovered.weekday, hovered.hour)}
          rows={[{ key: "tokens", label: "Tokens", value: props.format(hoveredValue) }]}
        />
      ) : null}
    </div>
  );
}
