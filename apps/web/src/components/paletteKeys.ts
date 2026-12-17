// FILE: paletteKeys.ts
// Purpose: Arrow keys for a palette whose input sits at the bottom. The results list is rendered
//          column-reversed (the first result is next to the input), so ↑ goes away from the input
//          to the next result and ↓ comes back. The list navigation counts indexes in DOM order
//          (down = next), so the two keys swap before it sees them.
// Layer: Web UI helper
// Exports: swapVerticalArrowsForBottomInput

import type { KeyboardEvent } from "react";

// Events this module re-dispatched, so the swap does not run on its own output.
const swappedEvents = new WeakSet<Event>();

type BaseUIKeyboardEvent = KeyboardEvent<HTMLInputElement> & {
  preventBaseUIHandler?: () => void;
};

/**
 * Call first in the input's `onKeyDown`. It stops the original ↑/↓ (and the list handler behind
 * it) and dispatches the opposite key on the same input, which the list navigation then handles.
 * Home and End stay with the input (they move the caret); PageUp and PageDown do nothing, as in
 * any text field.
 */
export function swapVerticalArrowsForBottomInput(event: BaseUIKeyboardEvent): void {
  if (event.key !== "ArrowUp" && event.key !== "ArrowDown") return;
  if (event.ctrlKey || event.shiftKey || event.altKey || event.metaKey) return;
  if (event.nativeEvent.isComposing || swappedEvents.has(event.nativeEvent)) return;
  event.preventBaseUIHandler?.();
  event.preventDefault();
  event.stopPropagation();
  const key = event.key === "ArrowUp" ? "ArrowDown" : "ArrowUp";
  const swapped = new KeyboardEvent("keydown", {
    key,
    code: key,
    bubbles: true,
    cancelable: true,
    composed: true,
  });
  swappedEvents.add(swapped);
  event.currentTarget.dispatchEvent(swapped);
}
