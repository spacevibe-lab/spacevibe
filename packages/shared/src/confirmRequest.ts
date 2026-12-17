// FILE: confirmRequest.ts
// Purpose: Builds a `ConfirmRequest` from a plain "title\nbody" message, for web and desktop alike.
// Layer: Shared pure helper
// Depends on: the `ConfirmRequest` contract only.

import type { ConfirmRequest } from "@spacevibe/contracts";

/** The verb a plain-string confirm gets; callers that know their action pass their own. */
export const LEGACY_CONFIRM_LABEL = "Confirm";

export type ConfirmRequestOptions = Omit<ConfirmRequest, "title" | "body">;

/** Today's messages are "title\nbody"; keep the words and split them. */
export function confirmRequestFromMessage(
  message: string,
  options: ConfirmRequestOptions,
): ConfirmRequest {
  const trimmed = message.trim();
  const lines = trimmed.split("\n");
  // One-line messages written as "Question? Consequence." split after the question.
  const sentences = lines.length === 1 ? /^(.+?\?)\s+(\S.*)$/s.exec(trimmed) : null;
  const first = sentences ? sentences[1]! : (lines[0] ?? "");
  const body = (sentences ? sentences[2]! : lines.slice(1).join("\n")).trim();
  return {
    ...options,
    title: first.trim().length > 0 ? first.trim() : trimmed,
    ...(body.length > 0 ? { body } : {}),
  };
}

/** A plain-string confirm, as every caller wrote it before requests existed. */
export function confirmRequestFromLegacyMessage(message: string): ConfirmRequest {
  return confirmRequestFromMessage(message, { confirmLabel: LEGACY_CONFIRM_LABEL });
}
