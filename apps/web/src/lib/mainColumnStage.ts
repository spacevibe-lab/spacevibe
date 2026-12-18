// FILE: mainColumnStage.ts
// Purpose: Publish the main column's rect (the area right of the sidebar) as root CSS variables so
//          dialogs centre on it instead of the window, plus the composer's rect and the frame of
//          the messages island docked above it. One ResizeObserver for the whole app; readers fall
//          back to the window when the variables are unset.
// Layer: Web lib
// Exports: MAIN_COLUMN_*_VAR, COMPOSER_*_VAR, MESSAGE_ISLAND_*_VAR, registerMainColumnElement,
//   registerComposerElement, resolveMessageIslandFrame, startMainColumnStage

import {
  getMessageIslandHeight,
  MESSAGE_ISLAND_COLUMN_GAP_PX,
  MESSAGE_ISLAND_COMPOSER_GAP_PX,
  setMessageIslandAnchor,
  subscribeMessageIsland,
} from "./messageIsland";

export const MAIN_COLUMN_LEFT_VAR = "--main-column-left";
export const MAIN_COLUMN_WIDTH_VAR = "--main-column-width";
export const COMPOSER_LEFT_VAR = "--composer-left";
export const COMPOSER_WIDTH_VAR = "--composer-width";
export const COMPOSER_TOP_VAR = "--composer-top";
/** Bottom edge of the composer card from the window top (⌘K sits its bottom edge on it). */
export const COMPOSER_BOTTOM_VAR = "--composer-bottom";
/** Bottom edge of the main column's content box from the window top. */
export const MAIN_COLUMN_BOTTOM_VAR = "--main-column-bottom";
export const MESSAGE_ISLAND_LEFT_VAR = "--message-island-left";
export const MESSAGE_ISLAND_WIDTH_VAR = "--message-island-width";
export const MESSAGE_ISLAND_BOTTOM_VAR = "--message-island-bottom";
/** Top edge of the island from the window top; unset while no message shows. */
export const MESSAGE_ISLAND_TOP_VAR = "--message-island-top";

/** Width of the chat column inside the main column: the chat width, never wider than the column minus 32px. */
export const STAGE_FALLBACK_WIDTH_CSS =
  "min(var(--app-chat-max-width, 46rem), calc(var(--main-column-width, 100%) - 2rem))";
/** Left edge of an element of `STAGE_FALLBACK_WIDTH_CSS` centred in the main column. */
export const STAGE_FALLBACK_LEFT_CSS = `calc(var(--main-column-left, 0px) + (var(--main-column-width, 100%) - ${STAGE_FALLBACK_WIDTH_CSS}) / 2)`;

const PUBLISHED_VARS = [
  MAIN_COLUMN_LEFT_VAR,
  MAIN_COLUMN_WIDTH_VAR,
  MAIN_COLUMN_BOTTOM_VAR,
  COMPOSER_LEFT_VAR,
  COMPOSER_WIDTH_VAR,
  COMPOSER_TOP_VAR,
  COMPOSER_BOTTOM_VAR,
  MESSAGE_ISLAND_LEFT_VAR,
  MESSAGE_ISLAND_WIDTH_VAR,
  MESSAGE_ISLAND_BOTTOM_VAR,
  MESSAGE_ISLAND_TOP_VAR,
] as const;

type ColumnRect = { left: number; width: number; bottom: number };
type ComposerRect = { left: number; width: number; top: number; bottom: number };
/** `left` and `width` are null without a composer: the island CSS centres it in the column. */
type IslandFrame = { left: number | null; width: number | null; bottom: number };

const columns = new Set<HTMLElement>();
/** `centred`: the composer sits in vertically centred content (the landing), not at the column bottom. */
const composers = new Map<HTMLElement, { centred: boolean }>();
const listeners = new Set<() => void>();

/** `SidebarInset` registers itself here; the stage picks the visible one. */
export function registerMainColumnElement(element: HTMLElement): () => void {
  columns.add(element);
  listeners.forEach((listener) => listener());
  return () => {
    columns.delete(element);
    listeners.forEach((listener) => listener());
  };
}

/**
 * The composer overlay registers itself here (`useComposerOverlayHeight`). With several on screen
 * (split view) the island follows the one that holds focus, else the widest.
 */
export function registerComposerElement(
  element: HTMLElement,
  options: { centred?: boolean } = {},
): () => void {
  composers.set(element, { centred: options.centred === true });
  listeners.forEach((listener) => listener());
  return () => {
    composers.delete(element);
    listeners.forEach((listener) => listener());
  };
}

// The inset's box can extend under the sidebar (it is padded to make room), so the column is its
// content box: border box minus padding and border.
function columnRect(element: HTMLElement): ColumnRect | null {
  const rect = element.getBoundingClientRect();
  if (rect.width <= 0 || rect.height <= 0) return null;
  const style = getComputedStyle(element);
  if (style.visibility === "hidden") return null;
  const insetLeft =
    (Number.parseFloat(style.paddingLeft) || 0) + (Number.parseFloat(style.borderLeftWidth) || 0);
  const insetRight =
    (Number.parseFloat(style.paddingRight) || 0) + (Number.parseFloat(style.borderRightWidth) || 0);
  const width = rect.width - insetLeft - insetRight;
  const insetBottom =
    (Number.parseFloat(style.paddingBottom) || 0) +
    (Number.parseFloat(style.borderBottomWidth) || 0);
  return width > 0
    ? { left: rect.left + insetLeft, width, bottom: rect.bottom - insetBottom }
    : null;
}

/** Marks the composer card itself, so capsules that share its surface class never stand in for it. */
const COMPOSER_CARD_SELECTOR = "[data-chat-composer-surface]";

// The composer overlay spans the column and pads its gutters; the card inside is what the island
// should match, so prefer the surface and fall back to the overlay's content box.
function composerRect(element: HTMLElement): ComposerRect | null {
  const rect = element.getBoundingClientRect();
  if (rect.width <= 0 || rect.height <= 0) return null;
  const style = getComputedStyle(element);
  if (style.visibility === "hidden") return null;
  const surface = element.querySelector<HTMLElement>(COMPOSER_CARD_SELECTOR);
  const surfaceRect = surface?.getBoundingClientRect();
  if (surfaceRect && surfaceRect.width > 0) {
    return {
      left: surfaceRect.left,
      width: surfaceRect.width,
      top: rect.top,
      bottom: surfaceRect.bottom,
    };
  }
  const insetLeft =
    (Number.parseFloat(style.paddingLeft) || 0) + (Number.parseFloat(style.borderLeftWidth) || 0);
  const insetRight =
    (Number.parseFloat(style.paddingRight) || 0) + (Number.parseFloat(style.borderRightWidth) || 0);
  const width = rect.width - insetLeft - insetRight;
  return width > 0
    ? { left: rect.left + insetLeft, width, top: rect.top, bottom: rect.bottom }
    : null;
}

/** Focused composer wins; otherwise the widest; the first registered breaks ties. */
function pickComposer(): { element: HTMLElement; rect: ComposerRect } | null {
  const active = document.activeElement;
  let best: { element: HTMLElement; rect: ComposerRect } | null = null;
  for (const element of composers.keys()) {
    const rect = element.isConnected ? composerRect(element) : null;
    if (!rect) continue;
    if (active && element.contains(active)) return { element, rect };
    if (!best || rect.width > best.rect.width) best = { element, rect };
  }
  return best;
}

/**
 * Where the island docks. Above a composer: its left and width, 8px over its top edge. Without
 * one: 16px over the column bottom (the island CSS centres it in the column at most the chat
 * width wide). Without either: null, and the island CSS falls back to the window.
 */
export function resolveMessageIslandFrame({
  composer,
  column,
  viewportHeight,
}: {
  composer: Omit<ComposerRect, "bottom"> | null;
  column: ColumnRect | null;
  viewportHeight: number;
}): IslandFrame | null {
  if (composer) {
    return {
      left: composer.left,
      width: composer.width,
      bottom: Math.max(0, viewportHeight - composer.top) + MESSAGE_ISLAND_COMPOSER_GAP_PX,
    };
  }
  if (column) {
    return {
      left: null,
      width: null,
      bottom:
        Math.max(0, viewportHeight - Math.min(column.bottom, viewportHeight)) +
        MESSAGE_ISLAND_COLUMN_GAP_PX,
    };
  }
  return null;
}

/**
 * Observes every registered column and composer element with one ResizeObserver and writes the
 * widest visible column, the chosen composer and the island frame to `root`. Returns a cleanup
 * that also removes the variables.
 */
export function startMainColumnStage(root: HTMLElement = document.documentElement): () => void {
  let frame = 0;
  const setPx = (name: string, value: number | null) => {
    if (value === null) root.style.removeProperty(name);
    else root.style.setProperty(name, `${value}px`);
  };
  const publish = () => {
    frame = 0;
    let column: ColumnRect | null = null;
    for (const element of columns) {
      const rect = element.isConnected ? columnRect(element) : null;
      if (rect && (!column || rect.width > column.width)) column = rect;
    }
    const composer = pickComposer();
    setMessageIslandAnchor(composer?.element ?? null);
    const viewportHeight = window.innerHeight;
    const island = resolveMessageIslandFrame({
      composer: composer?.rect ?? null,
      column,
      viewportHeight,
    });
    const islandHeight = getMessageIslandHeight();
    // The dialog stage ends above the island only when the island hugs the column bottom (docked
    // to a bottom composer or the column). Over a centred landing it would squeeze dialogs.
    const islandDocked = !composer || !composers.get(composer.element)?.centred;
    setPx(MAIN_COLUMN_LEFT_VAR, column?.left ?? null);
    setPx(MAIN_COLUMN_WIDTH_VAR, column?.width ?? null);
    setPx(COMPOSER_LEFT_VAR, composer?.rect.left ?? null);
    setPx(COMPOSER_WIDTH_VAR, composer?.rect.width ?? null);
    setPx(COMPOSER_TOP_VAR, composer?.rect.top ?? null);
    setPx(COMPOSER_BOTTOM_VAR, composer?.rect.bottom ?? null);
    setPx(MAIN_COLUMN_BOTTOM_VAR, column?.bottom ?? null);
    setPx(MESSAGE_ISLAND_LEFT_VAR, island?.left ?? null);
    setPx(MESSAGE_ISLAND_WIDTH_VAR, island?.width ?? null);
    setPx(MESSAGE_ISLAND_BOTTOM_VAR, island?.bottom ?? null);
    // Without a frame the island CSS sits 16px over the window bottom.
    const bottom = island?.bottom ?? MESSAGE_ISLAND_COLUMN_GAP_PX;
    setPx(
      MESSAGE_ISLAND_TOP_VAR,
      islandHeight > 0 && islandDocked ? Math.max(0, viewportHeight - bottom - islandHeight) : null,
    );
  };
  const schedule = () => {
    if (frame === 0) frame = requestAnimationFrame(publish);
  };
  const observer = new ResizeObserver(schedule);
  const observed = new Set<HTMLElement>();
  // A centred composer moves when anything above it changes height without its own size
  // changing, so its ancestors up to the column are observed too.
  const observedTargets = () => {
    const targets = new Set<HTMLElement>([...columns, ...composers.keys()]);
    for (const [element, { centred }] of composers) {
      if (!centred) continue;
      for (
        let node = element.parentElement;
        node && !columns.has(node) && node !== document.body;
        node = node.parentElement
      ) {
        targets.add(node);
      }
    }
    return targets;
  };
  const sync = () => {
    const targets = observedTargets();
    for (const element of observed) {
      if (!targets.has(element)) {
        observer.unobserve(element);
        observed.delete(element);
      }
    }
    for (const element of targets) {
      if (!observed.has(element)) {
        observer.observe(element);
        observed.add(element);
      }
    }
    schedule();
  };
  listeners.add(sync);
  const unsubscribeIsland = subscribeMessageIsland(schedule);
  // Focus picks the composer in split view; a window resize can move the island with no
  // element resizing.
  document.addEventListener("focusin", schedule);
  window.addEventListener("resize", schedule);
  sync();
  return () => {
    listeners.delete(sync);
    unsubscribeIsland();
    document.removeEventListener("focusin", schedule);
    window.removeEventListener("resize", schedule);
    observer.disconnect();
    if (frame !== 0) cancelAnimationFrame(frame);
    setMessageIslandAnchor(null);
    for (const name of PUBLISHED_VARS) root.style.removeProperty(name);
  };
}
