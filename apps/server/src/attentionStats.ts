// FILE: attentionStats.ts
// Purpose: The attention log behind PRODUCT.md "Interrupt on purpose". Clients record
// every alert they raise and which channels it reached; the stats read that log plus
// the existing approval and question rows, so the effect of focus features can be
// measured from the user's own history. Local only; nothing leaves the machine.
// Layer: server stats service (SqlClient). Available in Stable and Beta.

import { createHash } from "node:crypto";

import {
  ATTENTION_EVENT_URGENCY,
  ATTENTION_LOG_RETENTION_DAYS,
  ATTENTION_STATS_MAX_WINDOW_MS,
  type AttentionEventKind,
  type AttentionUrgencyCounts,
  type StatsGetAttentionInput,
  type StatsGetAttentionResult,
  type StatsRecordAttentionInput,
  WsRpcError,
} from "@spacevibe/contracts";
import { Effect, Layer, ServiceMap } from "effect";
import * as SqlClient from "effect/unstable/sql/SqlClient";

/** Rows older than this are pruned whenever new ones are recorded. */
export const ATTENTION_LOG_RETENTION_MS = ATTENTION_LOG_RETENTION_DAYS * 24 * 3_600_000;

/**
 * Reports of one event this close together are one alert seen by several windows or
 * devices. A later one interrupted the user again, so it gets its own row.
 */
export const ATTENTION_SAME_ALERT_MS = 30_000;

export interface AttentionDeliveryRow {
  readonly deliveredAt: string;
  readonly kind: string;
  readonly toast: number;
  readonly system: number;
}

export interface AttentionInteractionRow {
  readonly createdAt: string;
  readonly responseRequestedAt: string | null;
  readonly status: string;
}

const emptyCounts = (): { -readonly [K in keyof AttentionUrgencyCounts]: number } => ({
  blocked: 0,
  result: 0,
  reminder: 0,
});

function isAttentionEventKind(kind: string): kind is AttentionEventKind {
  return Object.hasOwn(ATTENTION_EVENT_URGENCY, kind);
}

/** Nearest-rank percentile of an ascending list; null when it is empty. */
function percentile(sorted: readonly number[], fraction: number): number | null {
  if (sorted.length === 0) return null;
  const index = Math.min(sorted.length - 1, Math.max(0, Math.ceil(fraction * sorted.length) - 1));
  return sorted[index] ?? null;
}

function msBetween(from: string, to: string): number | null {
  const fromMs = Date.parse(from);
  const toMs = Date.parse(to);
  return Number.isFinite(fromMs) && Number.isFinite(toMs) ? Math.max(0, toMs - fromMs) : null;
}

export function summarizeAttention(input: {
  readonly deliveries: readonly AttentionDeliveryRow[];
  readonly interactions: readonly AttentionInteractionRow[];
}): StatsGetAttentionResult {
  const alerts = emptyCounts();
  const interruptions = emptyCounts();
  const systemNotifications = emptyCounts();
  const interruptionTimes: number[] = [];
  for (const row of input.deliveries) {
    // A newer build may have written a kind this one does not know.
    if (!isAttentionEventKind(row.kind)) continue;
    const urgency = ATTENTION_EVENT_URGENCY[row.kind];
    alerts[urgency] += 1;
    if (row.toast !== 0 || row.system !== 0) {
      interruptions[urgency] += 1;
      const at = Date.parse(row.deliveredAt);
      if (Number.isFinite(at)) interruptionTimes.push(at);
    }
    if (row.system !== 0) systemNotifications[urgency] += 1;
  }
  interruptionTimes.sort((left, right) => left - right);
  const gaps = interruptionTimes
    .slice(1)
    .map((at, index) => at - (interruptionTimes[index] ?? at))
    .toSorted((left, right) => left - right);

  // Only an answer the user gave counts as a wait. A request settled any other way
  // (the turn stopped, the server restarted, the provider answered itself) says
  // nothing about how long the user took. Deleting a chat removes its requests.
  const waits: number[] = [];
  let settledWithoutAnswer = 0;
  let open = 0;
  for (const row of input.interactions) {
    // The answer never reached the agent, so the request waits on the user again.
    if (row.status === "retryable") {
      open += 1;
    } else if (row.responseRequestedAt !== null) {
      const wait = msBetween(row.createdAt, row.responseRequestedAt);
      if (wait !== null) waits.push(wait);
    } else if (row.status === "confirmed") {
      settledWithoutAnswer += 1;
    } else {
      open += 1;
    }
  }
  waits.sort((left, right) => left - right);

  return {
    alerts,
    interruptions,
    systemNotifications,
    medianMsBetweenInterruptions: percentile(gaps, 0.5),
    waits: {
      answered: waits.length,
      medianMs: percentile(waits, 0.5),
      p90Ms: percentile(waits, 0.9),
      totalMs: waits.reduce((sum, wait) => sum + wait, 0),
      settledWithoutAnswer,
      open,
    },
  };
}

export function resolveAttentionWindow(
  input: StatsGetAttentionInput,
): { readonly from: string; readonly to: string } | { readonly error: string } {
  const fromMs = Date.parse(input.from);
  const toMs = Date.parse(input.to);
  if (!Number.isFinite(fromMs) || !Number.isFinite(toMs) || fromMs >= toMs) {
    return { error: "The attention window must start before it ends." };
  }
  if (toMs - fromMs > ATTENTION_STATS_MAX_WINDOW_MS) {
    return {
      error: `The attention window can span at most ${ATTENTION_LOG_RETENTION_DAYS} days.`,
    };
  }
  return { from: new Date(fromMs).toISOString(), to: new Date(toMs).toISOString() };
}

// ── Service ────────────────────────────────────────────────────────────

export interface AttentionStatsShape {
  readonly recordAttention: (input: StatsRecordAttentionInput) => Effect.Effect<void, unknown>;
  readonly getAttention: (
    input: StatsGetAttentionInput,
  ) => Effect.Effect<StatsGetAttentionResult, unknown>;
}

export class AttentionStats extends ServiceMap.Service<AttentionStats, AttentionStatsShape>()(
  "spacevibe/attentionStats/AttentionStats",
) {}

export const makeAttentionStats = (options: { readonly now?: () => number } = {}) =>
  Effect.gen(function* () {
    const sql = yield* SqlClient.SqlClient;
    const now = options.now ?? Date.now;

    const recordAttention: AttentionStatsShape["recordAttention"] = (input) =>
      Effect.gen(function* () {
        if (input.deliveries.length === 0) return;
        const nowMs = now();
        // Canonical ISO strings keep the time index and window comparisons exact. A
        // client clock ahead of this one must not plant rows the prune never reaches.
        const rows = input.deliveries.map((delivery) => ({
          delivered_at: new Date(Math.min(Date.parse(delivery.deliveredAt), nowMs)).toISOString(),
          kind: delivery.kind,
          event_hash: createHash("sha256")
            .update(`${delivery.kind}\n${delivery.eventKey}`)
            .digest("hex"),
          project_id: delivery.projectId,
          toast: delivery.toast ? 1 : 0,
          system: delivery.system ? 1 : 0,
          window_foreground: delivery.windowForeground ? 1 : 0,
        }));
        const cutoff = new Date(nowMs - ATTENTION_LOG_RETENTION_MS).toISOString();
        yield* sql.withTransaction(
          Effect.gen(function* () {
            for (const row of rows) {
              const at = Date.parse(row.delivered_at);
              const merged = yield* sql`
                UPDATE attention_deliveries
                SET
                  delivered_at = min(delivered_at, ${row.delivered_at}),
                  toast = max(toast, ${row.toast}),
                  system = max(system, ${row.system}),
                  window_foreground = max(window_foreground, ${row.window_foreground})
                WHERE rowid = (
                  SELECT rowid FROM attention_deliveries
                  WHERE delivered_at >= ${new Date(at - ATTENTION_SAME_ALERT_MS).toISOString()}
                    AND delivered_at <= ${new Date(at + ATTENTION_SAME_ALERT_MS).toISOString()}
                    AND event_hash = ${row.event_hash}
                  LIMIT 1
                )
                RETURNING rowid
              `;
              if (merged.length === 0) {
                yield* sql`INSERT INTO attention_deliveries ${sql.insert(row)}`;
              }
            }
            yield* sql`DELETE FROM attention_deliveries WHERE delivered_at < ${cutoff}`;
          }),
        );
      });

    const getAttention: AttentionStatsShape["getAttention"] = (input) =>
      Effect.gen(function* () {
        const window = resolveAttentionWindow(input);
        if ("error" in window) {
          return yield* Effect.fail(
            new WsRpcError({ message: window.error, code: "INVALID_INPUT", retryable: false }),
          );
        }
        // One transaction so both parts read the same snapshot.
        const rows = yield* sql.withTransaction(
          Effect.all({
            deliveries: sql<AttentionDeliveryRow>`
              SELECT delivered_at AS deliveredAt, kind, toast, system
              FROM attention_deliveries
              WHERE delivered_at >= ${window.from} AND delivered_at < ${window.to}
            `,
            interactions: sql<AttentionInteractionRow>`
              SELECT
                created_at AS createdAt,
                response_requested_at AS responseRequestedAt,
                status
              FROM projection_pending_interactions
              WHERE created_at >= ${window.from} AND created_at < ${window.to}
            `,
          }),
        );
        return summarizeAttention(rows);
      });

    return { recordAttention, getAttention } satisfies AttentionStatsShape;
  });

export const AttentionStatsLive = Layer.effect(AttentionStats, makeAttentionStats());
