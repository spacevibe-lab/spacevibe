import { Schema } from "effect";
import { ProviderKind } from "./orchestration";

/** Caps for the confirm text fields; senders clip to them instead of being refused. */
export const CONFIRM_TEXT_LIMITS = {
  title: 1_000,
  body: 8_000,
  itemTitle: 1_000,
  path: 4_096,
  branch: 255,
  label: 80,
} as const;

// Confirms cross the desktop IPC boundary, so every text field is bounded.
const ConfirmText = (maxLength: number) => Schema.String.check(Schema.isMaxLength(maxLength));
const ConfirmLabel = Schema.String.check(
  Schema.isNonEmpty(),
  Schema.isMaxLength(CONFIRM_TEXT_LIMITS.label),
);

/** The thing a confirm acts on, shown under the body so the owner sees what is affected. */
export const ConfirmItem = Schema.Union([
  Schema.Struct({
    kind: Schema.Literal("thread"),
    title: ConfirmText(CONFIRM_TEXT_LIMITS.itemTitle),
    provider: Schema.optional(ProviderKind),
    branch: Schema.optional(Schema.NullOr(ConfirmText(CONFIRM_TEXT_LIMITS.branch))),
  }),
  Schema.Struct({
    kind: Schema.Literal("path"),
    path: ConfirmText(CONFIRM_TEXT_LIMITS.path),
    branch: Schema.optional(Schema.NullOr(ConfirmText(CONFIRM_TEXT_LIMITS.branch))),
  }),
]);
export type ConfirmItem = typeof ConfirmItem.Type;

/**
 * A confirm that names its action: `confirmLabel` is a verb ("Delete thread"), not "OK".
 * `api.dialogs.confirm` also still accepts a plain string.
 */
export const ConfirmRequest = Schema.Struct({
  title: ConfirmText(CONFIRM_TEXT_LIMITS.title),
  body: Schema.optional(ConfirmText(CONFIRM_TEXT_LIMITS.body)),
  item: Schema.optional(ConfirmItem),
  confirmLabel: ConfirmLabel,
  /** Defaults to "Cancel". */
  cancelLabel: Schema.optional(ConfirmLabel),
  /** Opens with focus on Cancel, so Enter alone never confirms. */
  destructive: Schema.optional(Schema.Boolean),
});
export type ConfirmRequest = typeof ConfirmRequest.Type;

/** Main → renderer: show the in-app confirm for a main-process question. */
export interface DesktopConfirmRequest {
  readonly requestId: string;
  readonly request: ConfirmRequest;
}

/**
 * Main → renderer, on the same channel: main has settled `requestId` (no ack in time), so the
 * renderer closes that confirm, queued or on screen, without answering.
 */
export interface DesktopConfirmCancel {
  readonly requestId: string;
  readonly cancel: true;
}

/**
 * Renderer → main: `ready` acks that this window will show it, `decision` is the answer. A window
 * that never acks is handed to the native box by main's timeout.
 */
export type DesktopConfirmResponse =
  | { readonly requestId: string; readonly phase: "ready" }
  | { readonly requestId: string; readonly phase: "decision"; readonly confirmed: boolean };
