// FILE: listOverflow.ts
// Purpose: Browser-test check for height-capped lists: with more rows than fit, every row keeps its
//          drawn height and the list scrolls. A flex column with `max-h-*` and `overflow-y-auto`
//          otherwise squashes rows without `shrink-0` down to one line of text, which a short
//          fixture never shows.
// Layer: Test helper (browser tests only)

import { expect } from "vitest";

/**
 * Asserts that `list` overflows (scrolls) and that each element matching `rowSelector` inside it is
 * exactly `rowHeight` px tall. Render the list with more rows than its cap before calling it.
 */
export function expectOverflowingListKeepsRowHeight(
  list: HTMLElement,
  rowSelector: string,
  rowHeight: number,
): void {
  const rows = [...list.querySelectorAll<HTMLElement>(rowSelector)];
  expect(rows.length, "render more rows than the list's cap").toBeGreaterThan(0);
  expect(list.scrollHeight, "the list should overflow and scroll").toBeGreaterThan(
    list.clientHeight,
  );
  expect(rows.map((row) => row.offsetHeight)).toEqual(rows.map(() => rowHeight));
}
