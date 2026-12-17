// FILE: messageIsland.ts
// Purpose: Tiny shared state for the messages island (the toast stack docked above the composer):
//          its measured height and the composer element it sits above. The island writes the
//          height, `mainColumnStage.ts` writes the anchor, and the chat transcript reads both to
//          reserve room for the island.
// Layer: Web lib
// Exports: MESSAGE_ISLAND_COMPOSER_GAP_PX, MESSAGE_ISLAND_COLUMN_GAP_PX, setMessageIslandHeight,
//   getMessageIslandHeight, setMessageIslandAnchor, messageIslandReservePx, subscribeMessageIsland

/** Gap between the island's bottom edge and the composer's top edge. */
export const MESSAGE_ISLAND_COMPOSER_GAP_PX = 8;
/** Gap between the island's bottom edge and the column bottom on pages without a composer. */
export const MESSAGE_ISLAND_COLUMN_GAP_PX = 16;

let heightPx = 0;
let anchor: HTMLElement | null = null;
const listeners = new Set<() => void>();

function emit() {
  listeners.forEach((listener) => listener());
}

export function setMessageIslandHeight(next: number): void {
  const rounded = Math.max(0, Math.round(next));
  if (rounded === heightPx) return;
  heightPx = rounded;
  emit();
}

export function getMessageIslandHeight(): number {
  return heightPx;
}

/** The composer element the island currently sits above (null on pages without one). */
export function setMessageIslandAnchor(next: HTMLElement | null): void {
  if (next === anchor) return;
  anchor = next;
  emit();
}

/**
 * Height the island takes above `composer`'s top edge (island plus its gap), or 0 when the
 * island sits above another composer or there is none. Stable between emits, so it can back a
 * `useSyncExternalStore` snapshot.
 */
export function messageIslandReservePx(composer: HTMLElement | null): number {
  return composer && composer === anchor && heightPx > 0
    ? heightPx + MESSAGE_ISLAND_COMPOSER_GAP_PX
    : 0;
}

export function subscribeMessageIsland(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
