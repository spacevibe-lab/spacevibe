// FILE: confirmRequest.ts
// Purpose: Builds and flattens `ConfirmRequest`s so every confirm names its action and its item.
// Layer: UI logic helper
// Depends on: the `ConfirmRequest` contract only.

import type { ConfirmItem, ConfirmRequest } from "@spacevibe/contracts";

export const DEFAULT_CONFIRM_CANCEL_LABEL = "Cancel";
/** The verb a plain-string confirm gets; callers that know their action pass their own. */
export const LEGACY_CONFIRM_LABEL = "Confirm";

type ConfirmRequestOptions = Omit<ConfirmRequest, "title" | "body">;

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

export function confirmItemText(item: ConfirmItem): string {
  const subject = item.kind === "thread" ? item.title : item.path;
  const branch = item.branch?.trim();
  return branch ? `${subject} (${branch})` : subject;
}

/** The text a surface without the in-app confirm shows: title, the item, then the body. */
export function confirmRequestToMessage(request: ConfirmRequest): string {
  return [request.title, request.item ? confirmItemText(request.item) : "", request.body ?? ""]
    .filter((part) => part.trim().length > 0)
    .join("\n");
}

/** Path text with a break opportunity after each slash and nowhere else. */
export function splitPathAfterSlashes(path: string): string[] {
  const parts: string[] = [];
  let start = 0;
  for (let index = 0; index < path.length; index += 1) {
    if (path[index] === "/") {
      parts.push(path.slice(start, index + 1));
      start = index + 1;
    }
  }
  if (start < path.length) parts.push(path.slice(start));
  return parts;
}
