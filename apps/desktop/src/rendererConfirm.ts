// FILE: rendererConfirm.ts
// Purpose: Asks a window's renderer to show the in-app confirm and tells main when to use the
// native box instead.
// Layer: Desktop confirm policy
// Depends on: Confirm IPC payloads from the renderer.

import {
  ConfirmRequest,
  type DesktopConfirmCancel,
  type DesktopConfirmRequest,
  type DesktopConfirmResponse,
} from "@spacevibe/contracts";
import { Option, Schema } from "effect";

/** A renderer that has not acked by now has no confirm listener, or the switch state is unknown. */
export const DEFAULT_CONFIRM_READY_TIMEOUT_MS = 1500;

export function parseConfirmRequest(value: unknown): ConfirmRequest | null {
  return Option.getOrNull(Schema.decodeUnknownOption(ConfirmRequest)(value));
}

export function parseDesktopConfirmCancel(payload: unknown): DesktopConfirmCancel | null {
  if (payload == null || typeof payload !== "object") return null;
  const record = payload as { readonly requestId?: unknown; readonly cancel?: unknown };
  if (typeof record.requestId !== "string" || record.requestId.trim().length === 0) return null;
  return record.cancel === true ? { requestId: record.requestId, cancel: true } : null;
}

export function parseDesktopConfirmRequest(payload: unknown): DesktopConfirmRequest | null {
  if (payload == null || typeof payload !== "object") return null;
  const record = payload as { readonly requestId?: unknown; readonly request?: unknown };
  if (typeof record.requestId !== "string" || record.requestId.trim().length === 0) return null;
  const request = parseConfirmRequest(record.request);
  return request ? { requestId: record.requestId, request } : null;
}

export function parseDesktopConfirmResponse(payload: unknown): DesktopConfirmResponse | null {
  if (payload == null || typeof payload !== "object") return null;
  const record = payload as {
    readonly requestId?: unknown;
    readonly phase?: unknown;
    readonly confirmed?: unknown;
  };
  if (typeof record.requestId !== "string" || record.requestId.trim().length === 0) return null;
  if (record.phase === "ready") {
    return { requestId: record.requestId, phase: "ready" };
  }
  if (record.phase === "decision" && typeof record.confirmed === "boolean") {
    return { requestId: record.requestId, phase: "decision", confirmed: record.confirmed };
  }
  return null;
}

/** The words of a request as one native message, for the box that has no item block. */
export function confirmRequestToNativeMessage(request: ConfirmRequest): string {
  const item = request.item;
  const itemText = item ? (item.kind === "thread" ? item.title : item.path) : "";
  return [request.title, itemText, request.body ?? ""]
    .filter((part) => part.trim().length > 0)
    .join("\n");
}

export interface RendererConfirmBroker {
  /**
   * `senderId` is the `webContents.id` that sent the response. A request asked of a window only
   * accepts answers from that window; any other sender is ignored.
   */
  readonly receiveResponse: (payload: unknown, senderId?: number) => void;
  /**
   * Resolves with the user's answer, or `null` when the renderer cannot show it (no ack in time,
   * unavailable, send failed, or gone before it acked): the caller then asks the
   * native box. After an ack a window that goes away answers `false`.
   */
  readonly ask: (input: {
    readonly request: ConfirmRequest;
    readonly send: (message: DesktopConfirmRequest | DesktopConfirmCancel) => void;
    readonly isRendererAvailable: () => boolean;
    /** Registers a callback for the window going away; returns how to stop watching. */
    readonly watchGone?: (onGone: () => void) => () => void;
    readonly readyTimeoutMs?: number;
    /** The `webContents.id` of the window asked; only it may answer. */
    readonly targetId?: number;
  }) => Promise<boolean | null>;
}

interface PendingConfirm {
  acked: boolean;
  readonly targetId: number | undefined;
  readonly settle: (answer: boolean | null) => void;
}

export function makeRendererConfirmBroker(
  createRequestId: () => string = () => crypto.randomUUID(),
): RendererConfirmBroker {
  const pending = new Map<string, PendingConfirm>();

  return {
    receiveResponse(payload, senderId) {
      const response = parseDesktopConfirmResponse(payload);
      const current = response ? pending.get(response.requestId) : undefined;
      if (!response || !current) return;
      // Another window (or a subframe's page) must not answer a question asked of this one.
      if (current.targetId !== undefined && senderId !== current.targetId) return;
      if (response.phase === "ready") {
        current.acked = true;
      } else {
        current.settle(response.confirmed);
      }
    },
    ask(input) {
      if (!input.isRendererAvailable()) return Promise.resolve(null);
      return new Promise<boolean | null>((resolve) => {
        const requestId = createRequestId();
        let stopWatching: (() => void) | undefined;
        const timer = setTimeout(() => {
          if (entry.acked || !pending.has(requestId)) return;
          entry.settle(null);
          // Main answers with the native box now: a late ack must not leave the in-app one up.
          try {
            input.send({ requestId, cancel: true });
          } catch {
            // The window is gone, so there is no confirm left to close.
          }
        }, input.readyTimeoutMs ?? DEFAULT_CONFIRM_READY_TIMEOUT_MS);
        const entry: PendingConfirm = {
          acked: false,
          targetId: input.targetId,
          settle: (answer) => {
            if (!pending.delete(requestId)) return;
            clearTimeout(timer);
            stopWatching?.();
            resolve(answer);
          },
        };
        pending.set(requestId, entry);
        stopWatching = input.watchGone?.(() => entry.settle(entry.acked ? false : null));
        try {
          input.send({ requestId, request: input.request });
        } catch {
          entry.settle(null);
        }
        if (!pending.has(requestId)) stopWatching?.();
      });
    },
  };
}
