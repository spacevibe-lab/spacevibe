import type { ProviderRequestKind } from "@spacevibe/contracts";

/**
 * What "Always allow this session" covers while the thread's runtime mode stays the same:
 * - `session`: every later command and file change until the session ends;
 * - `similar`: requests like this one, until the session ends;
 * - `agent`: requests like this one, remembered by the agent itself, possibly for longer.
 */
export type ApprovalSessionGrantScope = "session" | "similar" | "agent";

export function approvalSessionGrantScope(
  provider: string,
  requestKind: ProviderRequestKind,
): ApprovalSessionGrantScope {
  switch (provider) {
    case "codex":
      return approvalSessionGrantWidensSessionPolicy(requestKind) ? "session" : "similar";
    case "claudeAgent":
      return "similar";
    default:
      return "agent";
  }
}

/**
 * Whether "Always allow this session" (`acceptForSession`) on a request of this
 * kind widens the whole session, so later command and file prompts are
 * auto-approved. Server adapters enforce it and the web client mirrors it in
 * the thread's runtime mode, so both must use this one definition.
 *
 * Tool and permission-profile grants never widen the session: the provider
 * remembers that exact tool or permission set on its own channel, and widening
 * them would un-supervise commands and file changes the user never saw.
 *
 * The switch is exhaustive so a new request kind must state its blast radius.
 */
export function approvalSessionGrantWidensSessionPolicy(
  requestKind: ProviderRequestKind | undefined,
): boolean {
  switch (requestKind) {
    case "command":
    case "file-read":
    case "file-change":
      return true;
    case "permissions":
    case "tool":
      return false;
    // Approvals recorded before request kinds existed were command or file
    // prompts.
    case undefined:
      return true;
  }
}
