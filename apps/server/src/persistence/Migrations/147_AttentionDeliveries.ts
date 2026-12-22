// The attention log: one row per alert the app raised and the channels it reached.
// Additive and replay-safe; it holds no chat content, titles or thread ids. event_hash is
// a one-way hash that lets reports of one alert from several clients share a row.
import * as Effect from "effect/Effect";
import * as SqlClient from "effect/unstable/sql/SqlClient";

export default Effect.gen(function* () {
  const sql = yield* SqlClient.SqlClient;
  yield* sql`
    CREATE TABLE IF NOT EXISTS attention_deliveries (
      delivered_at TEXT NOT NULL,
      kind TEXT NOT NULL,
      event_hash TEXT NOT NULL,
      project_id TEXT,
      toast INTEGER NOT NULL CHECK (toast IN (0, 1)),
      system INTEGER NOT NULL CHECK (system IN (0, 1)),
      window_foreground INTEGER NOT NULL CHECK (window_foreground IN (0, 1))
    )
  `;
  yield* sql`
    CREATE INDEX IF NOT EXISTS idx_attention_deliveries_time
    ON attention_deliveries(delivered_at)
  `;
});
