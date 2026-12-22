// FILE: attentionStats.test.ts
// Purpose: The attention log against the migrated SQLite schema, and its summary math.
// Layer: Server stats tests

import * as NodeServices from "@effect/platform-node/NodeServices";
import { Effect, Layer } from "effect";
import * as SqlClient from "effect/unstable/sql/SqlClient";
import { describe, expect, it } from "vitest";

import {
  ATTENTION_LOG_RETENTION_MS,
  AttentionStats,
  makeAttentionStats,
  summarizeAttention,
} from "./attentionStats";
import { SqlitePersistenceMemory } from "./persistence/Layers/Sqlite";

const NOW = Date.parse("2026-12-18T12:00:00.000Z");
const DAY = { from: "2026-12-18T04:00:00.000Z", to: "2026-12-19T04:00:00.000Z" };

function runAttentionTest<A, E>(effect: Effect.Effect<A, E, AttentionStats | SqlClient.SqlClient>) {
  const layer = Layer.effect(AttentionStats, makeAttentionStats({ now: () => NOW })).pipe(
    Layer.provideMerge(SqlitePersistenceMemory),
    Layer.provide(NodeServices.layer),
  );
  return effect.pipe(Effect.provide(layer), Effect.scoped, Effect.runPromise);
}

const delivery = (
  kind: "thread-completed" | "thread-input-needed" | "snooze-reminder",
  deliveredAt: string,
  channels: { toast?: boolean; system?: boolean; eventKey?: string } = {},
) => ({
  kind,
  eventKey: channels.eventKey ?? `${kind}:${deliveredAt}`,
  deliveredAt,
  projectId: "project-app",
  toast: channels.toast ?? false,
  system: channels.system ?? false,
  windowForeground: !channels.system,
});

describe("summarizeAttention", () => {
  it("counts alerts, interruptions and system notifications by urgency", () => {
    const summary = summarizeAttention({
      deliveries: [
        { deliveredAt: "2026-12-18T09:00:00.000Z", kind: "thread-completed", toast: 1, system: 0 },
        { deliveredAt: "2026-12-18T09:10:00.000Z", kind: "thread-completed", toast: 0, system: 0 },
        {
          deliveredAt: "2026-12-18T09:30:00.000Z",
          kind: "thread-input-needed",
          toast: 0,
          system: 1,
        },
        { deliveredAt: "2026-12-18T10:30:00.000Z", kind: "snooze-reminder", toast: 1, system: 1 },
        {
          deliveredAt: "2026-12-18T11:00:00.000Z",
          kind: "from-a-newer-build",
          toast: 1,
          system: 0,
        },
      ],
      interactions: [],
    });
    expect(summary.alerts).toEqual({ blocked: 1, result: 2, reminder: 1 });
    expect(summary.interruptions).toEqual({ blocked: 1, result: 1, reminder: 1 });
    expect(summary.systemNotifications).toEqual({ blocked: 1, result: 0, reminder: 1 });
    // Interruptions at 09:00, 09:30 and 10:30: gaps of 30 and 60 minutes.
    expect(summary.medianMsBetweenInterruptions).toBe(30 * 60_000);
  });

  it("measures waits only from answers the user gave", () => {
    const summary = summarizeAttention({
      deliveries: [],
      interactions: [
        {
          createdAt: "2026-12-18T09:00:00.000Z",
          responseRequestedAt: "2026-12-18T09:01:00.000Z",
          status: "confirmed",
        },
        {
          createdAt: "2026-12-18T09:00:00.000Z",
          responseRequestedAt: "2026-12-18T09:10:00.000Z",
          status: "responding",
        },
        {
          createdAt: "2026-12-18T09:00:00.000Z",
          responseRequestedAt: "2026-12-18T09:40:00.000Z",
          status: "uncertain",
        },
        // The answer failed to reach the agent, so it is waiting on the user again.
        {
          createdAt: "2026-12-18T09:00:00.000Z",
          responseRequestedAt: "2026-12-18T09:50:00.000Z",
          status: "retryable",
        },
        { createdAt: "2026-12-18T09:00:00.000Z", responseRequestedAt: null, status: "confirmed" },
        { createdAt: "2026-12-18T09:00:00.000Z", responseRequestedAt: null, status: "pending" },
      ],
    });
    expect(summary.waits).toEqual({
      answered: 3,
      medianMs: 10 * 60_000,
      p90Ms: 40 * 60_000,
      totalMs: 51 * 60_000,
      settledWithoutAnswer: 1,
      open: 2,
    });
  });

  it("returns nulls rather than zeros when there is nothing to measure", () => {
    const summary = summarizeAttention({ deliveries: [], interactions: [] });
    expect(summary.medianMsBetweenInterruptions).toBeNull();
    expect(summary.waits.medianMs).toBeNull();
    expect(summary.waits.p90Ms).toBeNull();
  });
});

describe("AttentionStats", () => {
  it("records alerts and reads them back for a window", async () => {
    const result = await runAttentionTest(
      Effect.gen(function* () {
        const stats = yield* AttentionStats;
        yield* stats.recordAttention({
          deliveries: [
            delivery("thread-completed", "2026-12-18T09:00:00Z", { toast: true }),
            delivery("thread-input-needed", "2026-12-18T09:20:00.000Z", { system: true }),
            // Outside the window: the day before.
            delivery("thread-completed", "2026-12-17T09:00:00.000Z", { toast: true }),
          ],
        });
        return yield* stats.getAttention(DAY);
      }),
    );
    expect(result.alerts).toEqual({ blocked: 1, result: 1, reminder: 0 });
    expect(result.interruptions).toEqual({ blocked: 1, result: 1, reminder: 0 });
    expect(result.systemNotifications).toEqual({ blocked: 1, result: 0, reminder: 0 });
    expect(result.medianMsBetweenInterruptions).toBe(20 * 60_000);
  });

  it("logs one alert once when several windows or devices report it", async () => {
    const { result, rows } = await runAttentionTest(
      Effect.gen(function* () {
        const stats = yield* AttentionStats;
        const sql = yield* SqlClient.SqlClient;
        const eventKey = "turn:thread-a:turn-1";
        yield* stats.recordAttention({
          deliveries: [
            delivery("thread-completed", "2026-12-18T09:00:01.000Z", { toast: true, eventKey }),
          ],
        });
        yield* stats.recordAttention({
          deliveries: [
            delivery("thread-completed", "2026-12-18T09:00:00.000Z", { system: true, eventKey }),
          ],
        });
        return {
          result: yield* stats.getAttention(DAY),
          rows: yield* sql<Record<string, unknown>>`SELECT * FROM attention_deliveries`,
        };
      }),
    );
    expect(result.alerts.result).toBe(1);
    expect(result.interruptions.result).toBe(1);
    expect(result.systemNotifications.result).toBe(1);
    expect(result.medianMsBetweenInterruptions).toBeNull();
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({
      delivered_at: "2026-12-18T09:00:00.000Z",
      toast: 1,
      system: 1,
      window_foreground: 1,
    });
    // Only a fingerprint of the event is kept, never the ids it was made from.
    expect(JSON.stringify(rows)).not.toContain("thread-a");
    expect(JSON.stringify(rows)).not.toContain("turn-1");
  });

  it("keeps different alerts, and the same source alerting again later, apart", async () => {
    const result = await runAttentionTest(
      Effect.gen(function* () {
        const stats = yield* AttentionStats;
        const eventKey = "terminal:thread-a:terminal-1";
        yield* stats.recordAttention({
          deliveries: [
            delivery("thread-completed", "2026-12-18T09:00:00.000Z", { toast: true, eventKey }),
            delivery("thread-input-needed", "2026-12-18T09:00:00.000Z", { toast: true, eventKey }),
            delivery("thread-completed", "2026-12-18T09:00:00.000Z", { toast: true }),
            delivery("thread-completed", "2026-12-18T09:05:00.000Z", { toast: true, eventKey }),
          ],
        });
        return yield* stats.getAttention(DAY);
      }),
    );
    expect(result.alerts).toEqual({ blocked: 1, result: 3, reminder: 0 });
  });

  it("prunes rows past the retention window when recording", async () => {
    const remaining = await runAttentionTest(
      Effect.gen(function* () {
        const stats = yield* AttentionStats;
        const sql = yield* SqlClient.SqlClient;
        const expired = new Date(NOW - ATTENTION_LOG_RETENTION_MS - 60_000).toISOString();
        yield* stats.recordAttention({
          deliveries: [delivery("thread-completed", expired, { toast: true })],
        });
        yield* stats.recordAttention({
          deliveries: [delivery("thread-completed", "2026-12-18T09:00:00.000Z", { toast: true })],
        });
        return yield* sql<{ deliveredAt: string }>`
          SELECT delivered_at AS deliveredAt FROM attention_deliveries
        `;
      }),
    );
    expect(remaining).toEqual([{ deliveredAt: "2026-12-18T09:00:00.000Z" }]);
  });

  it("reads agent waits from approval and question rows created in the window", async () => {
    const result = await runAttentionTest(
      Effect.gen(function* () {
        const sql = yield* SqlClient.SqlClient;
        yield* sql`
          INSERT INTO projection_pending_interactions (
            interaction_kind, request_id, thread_id, turn_id, lifecycle_generation, status,
            decision, response_command_id, response_requested_at, created_at, resolved_at
          )
          VALUES
            ('approval', 'request-1', 'thread-a', NULL, NULL, 'confirmed', 'accept',
              'command-1', '2026-12-18T09:05:00.000Z', '2026-12-18T09:00:00.000Z',
              '2026-12-18T09:05:01.000Z'),
            ('userInput', 'request-2', 'thread-a', NULL, NULL, 'pending', NULL,
              NULL, NULL, '2026-12-18T10:00:00.000Z', NULL),
            ('approval', 'request-3', 'thread-a', NULL, NULL, 'confirmed', NULL,
              NULL, NULL, '2026-12-18T11:00:00.000Z', '2026-12-18T11:30:00.000Z'),
            ('approval', 'request-4', 'thread-a', NULL, NULL, 'confirmed', 'accept',
              'command-4', '2026-12-17T09:05:00.000Z', '2026-12-17T09:00:00.000Z',
              '2026-12-17T09:05:01.000Z')
        `;
        const stats = yield* AttentionStats;
        return yield* stats.getAttention(DAY);
      }),
    );
    expect(result.waits).toEqual({
      answered: 1,
      medianMs: 5 * 60_000,
      p90Ms: 5 * 60_000,
      totalMs: 5 * 60_000,
      settledWithoutAnswer: 1,
      open: 1,
    });
  });

  it("refuses a window that ends before it starts", async () => {
    await expect(
      runAttentionTest(
        Effect.gen(function* () {
          const stats = yield* AttentionStats;
          return yield* stats.getAttention({ from: DAY.to, to: DAY.from });
        }),
      ),
    ).rejects.toThrow("The attention window must start before it ends.");
  });

  it("refuses a window longer than the log keeps", async () => {
    await expect(
      runAttentionTest(
        Effect.gen(function* () {
          const stats = yield* AttentionStats;
          return yield* stats.getAttention({
            from: new Date(NOW - ATTENTION_LOG_RETENTION_MS - 60_000).toISOString(),
            to: new Date(NOW).toISOString(),
          });
        }),
      ),
    ).rejects.toThrow("The attention window can span at most 180 days.");
  });

  it("files an alert from a client clock running ahead at the server's time", async () => {
    const recorded = await runAttentionTest(
      Effect.gen(function* () {
        const stats = yield* AttentionStats;
        const sql = yield* SqlClient.SqlClient;
        yield* stats.recordAttention({
          deliveries: [delivery("thread-completed", "2027-06-01T09:00:00.000Z", { toast: true })],
        });
        return yield* sql<{ deliveredAt: string }>`
          SELECT delivered_at AS deliveredAt FROM attention_deliveries
        `;
      }),
    );
    expect(recorded).toEqual([{ deliveredAt: new Date(NOW).toISOString() }]);
  });
});
