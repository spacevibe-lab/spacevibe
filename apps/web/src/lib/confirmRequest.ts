// FILE: confirmRequest.ts
// Purpose: Builds and flattens `ConfirmRequest`s so every confirm names its action and its item.
// Layer: UI logic helper
// Depends on: the `ConfirmRequest` contract only.

import type { ConfirmItem, ConfirmRequest } from "@spacevibe/contracts";

export const DEFAULT_CONFIRM_CANCEL_LABEL = "Cancel";
// One implementation for web and desktop; re-exported so existing callers keep their import.
export {
  confirmRequestFromLegacyMessage,
  confirmRequestFromMessage,
  LEGACY_CONFIRM_LABEL,
} from "@spacevibe/shared/confirmRequest";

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
