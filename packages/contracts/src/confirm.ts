import { Schema } from "effect";
import { ProviderKind } from "./orchestration";

/** The thing a confirm acts on, shown under the body so the owner sees what is affected. */
export const ConfirmItem = Schema.Union([
  Schema.Struct({
    kind: Schema.Literal("thread"),
    title: Schema.String,
    provider: Schema.optional(ProviderKind),
    branch: Schema.optional(Schema.NullOr(Schema.String)),
  }),
  Schema.Struct({
    kind: Schema.Literal("path"),
    path: Schema.String,
    branch: Schema.optional(Schema.NullOr(Schema.String)),
  }),
]);
export type ConfirmItem = typeof ConfirmItem.Type;

/**
 * A confirm that names its action: `confirmLabel` is a verb ("Delete thread"), not "OK".
 * `api.dialogs.confirm` also still accepts a plain string.
 */
export const ConfirmRequest = Schema.Struct({
  title: Schema.String,
  body: Schema.optional(Schema.String),
  item: Schema.optional(ConfirmItem),
  confirmLabel: Schema.String,
  /** Defaults to "Cancel". */
  cancelLabel: Schema.optional(Schema.String),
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
 * Renderer → main: `ready` acks that this window will show it, `unsupported` hands the question
 * back to the native box (the in-app confirm is switched off), `decision` is the answer.
 */
export type DesktopConfirmResponse =
  | { readonly requestId: string; readonly phase: "ready" }
  | { readonly requestId: string; readonly phase: "unsupported" }
  | { readonly requestId: string; readonly phase: "decision"; readonly confirmed: boolean };
