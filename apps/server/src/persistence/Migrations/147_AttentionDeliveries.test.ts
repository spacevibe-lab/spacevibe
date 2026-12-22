/**
 * Verifies that the attention log table is added without touching earlier data, survives a
 * replay of its own migration, and keeps its channel flags to 0 or 1.
 */
import { assert, it } from "@effect/vitest";
import { Effect } from "effect";
import * as SqlClient from "effect/unstable/sql/SqlClient";

import { runMigrations } from "../Migrations.ts";
import * as NodeSqliteClient from "../NodeSqliteClient.ts";
import migration from "./147_AttentionDeliveries.ts";

it.effect("adds the attention log and keeps its rows through a replay", () =>
  Effect.gen(function* () {
    const sql = yield* SqlClient.SqlClient;
    yield* runMigrations({ toMigrationInclusive: 146 });
    yield* sql`
      INSERT INTO projection_pending_interactions (
        interaction_kind, request_id, thread_id, turn_id, lifecycle_generation, status,
        decision, response_command_id, response_requested_at, created_at, resolved_at
      ) VALUES ('approval', 'request-1', 'thread-a', NULL, NULL, 'pending', NULL,
        NULL, NULL, '2026-12-18T09:00:00.000Z', NULL)
    `;
    const interactions = sql`SELECT * FROM projection_pending_interactions`;
    const before = yield* interactions;

    assert.deepEqual(yield* runMigrations({ toMigrationInclusive: 147 }), [
      [147, "AttentionDeliveries"],
    ]);
    assert.deepEqual(yield* interactions, before);
    assert.deepEqual(yield* sql`SELECT name FROM pragma_index_list('attention_deliveries')`, [
      { name: "idx_attention_deliveries_time" },
    ]);

    yield* sql`
      INSERT INTO attention_deliveries (
        delivered_at, kind, event_hash, project_id, toast, system, window_foreground
      ) VALUES ('2026-12-18T09:00:00.000Z', 'thread-completed', 'hash-1', 'project-app', 1, 0, 1)
    `;
    const deliveries = sql`SELECT * FROM attention_deliveries`;
    const recorded = yield* deliveries;
    yield* migration;
    assert.deepEqual(yield* deliveries, recorded);

    const invalidFlag = yield* sql`
      INSERT INTO attention_deliveries (
        delivered_at, kind, event_hash, project_id, toast, system, window_foreground
      ) VALUES ('2026-12-18T09:00:00.000Z', 'thread-completed', 'hash-2', NULL, 2, 0, 1)
    `.pipe(Effect.flip);
    assert.include(String(invalidFlag.cause), "CHECK constraint failed");
    assert.deepEqual(yield* deliveries, recorded);
    assert.deepEqual(yield* sql`PRAGMA integrity_check`, [{ integrity_check: "ok" }]);
  }).pipe(Effect.provide(NodeSqliteClient.layerMemory())),
);
