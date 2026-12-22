// FILE: attention.ts
// Purpose: Schemas for the attention log: every alert SpaceVibe raised (thread done,
// waiting on the user, terminal finished, snooze reminder), which channels it reached,
// and the stats read from that log plus the time agents waited on an answer.
// PRODUCT.md "Interrupt on purpose" is the policy these measure.
// Layer: shared contracts (schemas and constants, no runtime logic)

import { Schema } from "effect";
import { boundedTrimmedNonEmptyString, IsoDateTime, NonNegativeInt } from "./baseSchemas";

export const AttentionEventKind = Schema.Literals([
  "thread-completed",
  "thread-input-needed",
  "terminal-completed",
  "terminal-attention",
  "snooze-reminder",
]);
export type AttentionEventKind = typeof AttentionEventKind.Type;

// blocked: an agent stands still until the user acts (approval, question).
// result: work finished or failed; nobody waits on it.
// reminder: an alert the user scheduled themselves (snooze).
export const AttentionUrgency = Schema.Literals(["blocked", "result", "reminder"]);
export type AttentionUrgency = typeof AttentionUrgency.Type;

export const ATTENTION_EVENT_URGENCY: Readonly<Record<AttentionEventKind, AttentionUrgency>> = {
  "thread-completed": "result",
  "thread-input-needed": "blocked",
  "terminal-completed": "result",
  "terminal-attention": "blocked",
  "snooze-reminder": "reminder",
};

export const ATTENTION_MAX_DELIVERIES_PER_REQUEST = 100;

const AttentionDateTime = Schema.String.check(
  Schema.isMaxLength(40),
  Schema.makeFilter((value) => Number.isFinite(Date.parse(value)), {
    message: "Invalid timestamp",
  }),
);

// One alert as the client handled it. `toast` and `system` say which channels it was
// handed to; an alert handed to neither still counts as an alert, not an interruption.
// `eventKey` names the event behind the alert, so the server can log it once when several
// windows or devices report it. It may hold ids: the server keeps only a hash of it.
export const AttentionDelivery = Schema.Struct({
  kind: AttentionEventKind,
  eventKey: Schema.String.check(Schema.isMinLength(1), Schema.isMaxLength(2_048)),
  deliveredAt: AttentionDateTime,
  projectId: Schema.NullOr(boundedTrimmedNonEmptyString(256)),
  toast: Schema.Boolean,
  system: Schema.Boolean,
  windowForeground: Schema.Boolean,
});
export type AttentionDelivery = typeof AttentionDelivery.Type;

export const StatsRecordAttentionInput = Schema.Struct({
  deliveries: Schema.Array(AttentionDelivery).check(
    Schema.isMaxLength(ATTENTION_MAX_DELIVERIES_PER_REQUEST),
  ),
});
export type StatsRecordAttentionInput = typeof StatsRecordAttentionInput.Type;

/** A half-open `[from, to)` window. Ask for one working day to keep gaps meaningful. */
export const StatsGetAttentionInput = Schema.Struct({
  from: IsoDateTime,
  to: IsoDateTime,
});
export type StatsGetAttentionInput = typeof StatsGetAttentionInput.Type;

export const ATTENTION_LOG_RETENTION_DAYS = 180;
/** The log keeps this long, so no window may ask for more. */
export const ATTENTION_STATS_MAX_WINDOW_MS = ATTENTION_LOG_RETENTION_DAYS * 24 * 3_600_000;

export const AttentionUrgencyCounts = Schema.Struct({
  blocked: NonNegativeInt,
  result: NonNegativeInt,
  reminder: NonNegativeInt,
});
export type AttentionUrgencyCounts = typeof AttentionUrgencyCounts.Type;

// Approvals and questions created in the window. `answered` ones carry the time from
// the request to the user's answer; `settledWithoutAnswer` ended another way (the
// turn stopped, the server restarted, or the provider answered itself); `open` still wait.
export const AttentionWaitStats = Schema.Struct({
  answered: NonNegativeInt,
  medianMs: Schema.NullOr(NonNegativeInt),
  p90Ms: Schema.NullOr(NonNegativeInt),
  totalMs: NonNegativeInt,
  settledWithoutAnswer: NonNegativeInt,
  open: NonNegativeInt,
});
export type AttentionWaitStats = typeof AttentionWaitStats.Type;

export const StatsGetAttentionResult = Schema.Struct({
  /** Every alert the app raised. */
  alerts: AttentionUrgencyCounts,
  /** Alerts handed to a toast or a system notification. */
  interruptions: AttentionUrgencyCounts,
  /** Alerts handed to the operating system, which can still silence them (Do Not Disturb). */
  systemNotifications: AttentionUrgencyCounts,
  /** Median time between consecutive interruptions; null below two. */
  medianMsBetweenInterruptions: Schema.NullOr(NonNegativeInt),
  waits: AttentionWaitStats,
});
export type StatsGetAttentionResult = typeof StatsGetAttentionResult.Type;
