// FILE: confirmRequest.ts
// Purpose: Builds a `ConfirmRequest` from a plain "title\nbody" message, for web and desktop alike.
// Layer: Shared pure helper
// Depends on: the `ConfirmRequest` contract only.

import { CONFIRM_TEXT_LIMITS, type ConfirmItem, type ConfirmRequest } from "@spacevibe/contracts";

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

const ELLIPSIS = "…";

/** Cuts `text` to `max` UTF-16 units with an ellipsis, never splitting a surrogate pair. */
function clipText(text: string, max: number): string {
  if (text.length <= max) return text;
  let end = Math.max(0, max - ELLIPSIS.length);
  const last = text.charCodeAt(end - 1);
  if (end > 0 && last >= 0xd800 && last <= 0xdbff) end -= 1;
  return `${text.slice(0, end)}${ELLIPSIS}`;
}

function clipBranch(branch: string | null | undefined): string | null | undefined {
  return typeof branch === "string" ? clipText(branch, CONFIRM_TEXT_LIMITS.branch) : branch;
}

function clipItem(item: ConfirmItem): ConfirmItem {
  return item.kind === "thread"
    ? {
        ...item,
        title: clipText(item.title, CONFIRM_TEXT_LIMITS.itemTitle),
        ...(item.branch !== undefined ? { branch: clipBranch(item.branch) } : {}),
      }
    : {
        ...item,
        path: clipText(item.path, CONFIRM_TEXT_LIMITS.path),
        ...(item.branch !== undefined ? { branch: clipBranch(item.branch) } : {}),
      };
}

/**
 * Cuts every text field to its contract cap, so a valid action (a thread with a very long title) is
 * never refused for length. Receivers still validate against the schema.
 */
export function clipConfirmRequest(request: ConfirmRequest): ConfirmRequest {
  return {
    ...request,
    title: clipText(request.title, CONFIRM_TEXT_LIMITS.title),
    ...(request.body !== undefined
      ? { body: clipText(request.body, CONFIRM_TEXT_LIMITS.body) }
      : {}),
    ...(request.item ? { item: clipItem(request.item) } : {}),
    confirmLabel: clipText(request.confirmLabel, CONFIRM_TEXT_LIMITS.label),
    ...(request.cancelLabel !== undefined
      ? { cancelLabel: clipText(request.cancelLabel, CONFIRM_TEXT_LIMITS.label) }
      : {}),
  };
}
