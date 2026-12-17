// FILE: rendererConfirm.ts
// Purpose: Asks a window's renderer to show the in-app confirm and tells main when to use the
// native box instead.
// Layer: Desktop confirm policy
// Depends on: Confirm IPC payloads from the renderer.

import type {
  ConfirmItem,
  ConfirmRequest,
  DesktopConfirmRequest,
  DesktopConfirmResponse,
} from "@spacevibe/contracts";

/** A renderer that has not acked by now has no confirm listener, or the switch state is unknown. */
export const DEFAULT_CONFIRM_READY_TIMEOUT_MS = 1500;

function optionalString(value: unknown): string | undefined {
  return typeof value === "string" ? value : undefined;
}

function parseConfirmItem(value: unknown): ConfirmItem | undefined {
  if (value == null || typeof value !== "object") return undefined;
  const record = value as Record<string, unknown>;
  const branch = record.branch;
  const branchField =
    typeof branch === "string" || branch === null ? { branch: branch as string | null } : {};
  if (record.kind === "thread" && typeof record.title === "string") {
    const provider = optionalString(record.provider);
    return {
      kind: "thread",
      title: record.title,
      ...(provider
        ? { provider: provider as Extract<ConfirmItem, { kind: "thread" }>["provider"] }
        : {}),
      ...branchField,
    };
  }
  if (record.kind === "path" && typeof record.path === "string") {
    return { kind: "path", path: record.path, ...branchField };
  }
  return undefined;
}

export function parseConfirmRequest(value: unknown): ConfirmRequest | null {
  if (value == null || typeof value !== "object") return null;
  const record = value as Record<string, unknown>;
  if (typeof record.title !== "string" || typeof record.confirmLabel !== "string") return null;
  const body = optionalString(record.body);
  const cancelLabel = optionalString(record.cancelLabel);
  const item = parseConfirmItem(record.item);
  return {
    title: record.title,
    confirmLabel: record.confirmLabel,
    ...(body !== undefined ? { body } : {}),
    ...(cancelLabel !== undefined ? { cancelLabel } : {}),
    ...(item ? { item } : {}),
    ...(typeof record.destructive === "boolean" ? { destructive: record.destructive } : {}),
  };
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
  if (record.phase === "ready" || record.phase === "unsupported") {
    return { requestId: record.requestId, phase: record.phase };
  }
  if (record.phase === "decision" && typeof record.confirmed === "boolean") {
    return { requestId: record.requestId, phase: "decision", confirmed: record.confirmed };
  }
  return null;
}

/** A plain-string confirm as the in-app confirm shows it: first line the title, the rest the body. */
export function confirmRequestFromMessage(message: string): ConfirmRequest {
  const [first = "", ...rest] = message.trim().split("\n");
  const body = rest.join("\n").trim();
  return { title: first.trim(), ...(body ? { body } : {}), confirmLabel: "Confirm" };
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
  readonly receiveResponse: (payload: unknown) => void;
  /**
   * Resolves with the user's answer, or `null` when the renderer cannot show it (no ack in time,
   * "unsupported", unavailable, send failed, or gone before it acked): the caller then asks the
   * native box. After an ack a window that goes away answers `false`.
   */
  readonly ask: (input: {
    readonly request: ConfirmRequest;
    readonly send: (message: DesktopConfirmRequest) => void;
    readonly isRendererAvailable: () => boolean;
    /** Registers a callback for the window going away; returns how to stop watching. */
    readonly watchGone?: (onGone: () => void) => () => void;
    readonly readyTimeoutMs?: number;
  }) => Promise<boolean | null>;
}

interface PendingConfirm {
  acked: boolean;
  readonly settle: (answer: boolean | null) => void;
}

export function makeRendererConfirmBroker(
  createRequestId: () => string = () => crypto.randomUUID(),
): RendererConfirmBroker {
  const pending = new Map<string, PendingConfirm>();

  return {
    receiveResponse(payload) {
      const response = parseDesktopConfirmResponse(payload);
      const current = response ? pending.get(response.requestId) : undefined;
      if (!response || !current) return;
      if (response.phase === "ready") {
        current.acked = true;
      } else if (response.phase === "unsupported") {
        current.settle(null);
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
          if (!entry.acked) entry.settle(null);
        }, input.readyTimeoutMs ?? DEFAULT_CONFIRM_READY_TIMEOUT_MS);
        const entry: PendingConfirm = {
          acked: false,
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
