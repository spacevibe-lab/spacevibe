// FILE: terminalAlertKeys.ts
// Purpose: Names the server event behind a terminal alert, so the attention log counts one
//          event once across clients and still counts each time a terminal asks again.
//          Kept outside the terminal store: it is not persisted and never re-renders.
// Layer: Notification runtime
// Exports: noteTerminalAlertEvent, terminalAlertEventKey

import { randomUUID } from "~/lib/utils";

type TerminalAlertState = "attention" | "review";

interface TerminalAlertSource {
  readonly threadId: string;
  readonly terminalId: string;
}

const latestEventAt = new Map<string, string>();

const sourceKey = (source: TerminalAlertSource, state: TerminalAlertState) =>
  `${source.threadId}:${source.terminalId}:${state}`;

/** Call before the terminal store learns of the event, so the alert finds its time. */
export function noteTerminalAlertEvent(
  event: TerminalAlertSource & { readonly state: TerminalAlertState; readonly createdAt: string },
): void {
  latestEventAt.set(sourceKey(event, event.state), event.createdAt);
}

export function terminalAlertEventKey(
  source: TerminalAlertSource,
  state: TerminalAlertState,
): string {
  const key = sourceKey(source, state);
  // Without a known event, count the alert on its own rather than merge it into another.
  return `${key}:${latestEventAt.get(key) ?? randomUUID()}`;
}
