// FILE: confirmRequest.ts
// Purpose: Builds `ConfirmRequest`s so every confirm names its action and its item.
// Layer: UI logic helper
// Depends on: the `ConfirmRequest` contract only.

export const DEFAULT_CONFIRM_CANCEL_LABEL = "Cancel";
// One implementation for web and desktop; re-exported so existing callers keep their import.
export {
  confirmRequestFromLegacyMessage,
  confirmRequestFromMessage,
  LEGACY_CONFIRM_LABEL,
} from "@spacevibe/shared/confirmRequest";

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
