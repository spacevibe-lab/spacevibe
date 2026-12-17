import { Schema } from "effect";
import { ProviderKind } from "./orchestration";

// Confirms cross the desktop IPC boundary, so every text field is bounded.
const ConfirmText = (maxLength: number) => Schema.String.check(Schema.isMaxLength(maxLength));
const ConfirmLabel = Schema.String.check(Schema.isNonEmpty(), Schema.isMaxLength(80));

/** The thing a confirm acts on, shown under the body so the owner sees what is affected. */
export const ConfirmItem = Schema.Union([
  Schema.Struct({
    kind: Schema.Literal("thread"),
    title: ConfirmText(1_000),
    provider: Schema.optional(ProviderKind),
    branch: Schema.optional(Schema.NullOr(ConfirmText(255))),
  }),
  Schema.Struct({
    kind: Schema.Literal("path"),
    path: ConfirmText(4_096),
    branch: Schema.optional(Schema.NullOr(ConfirmText(255))),
  }),
]);
export type ConfirmItem = typeof ConfirmItem.Type;

/**
 * A confirm that names its action: `confirmLabel` is a verb ("Delete thread"), not "OK".
 * `api.dialogs.confirm` also still accepts a plain string.
 */
export const ConfirmRequest = Schema.Struct({
  title: ConfirmText(1_000),
  body: Schema.optional(ConfirmText(8_000)),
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
 * Renderer → main: `ready` acks that this window will show it, `unsupported` hands the question
 * back to the native box (the in-app confirm is switched off), `decision` is the answer.
 */
export type DesktopConfirmResponse =
  | { readonly requestId: string; readonly phase: "ready" }
  | { readonly requestId: string; readonly phase: "unsupported" }
  | { readonly requestId: string; readonly phase: "decision"; readonly confirmed: boolean };
