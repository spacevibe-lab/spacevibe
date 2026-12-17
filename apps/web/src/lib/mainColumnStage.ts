// FILE: mainColumnStage.ts
// Purpose: Publish the main column's rect (the area right of the sidebar) as root CSS variables so
//          dialogs centre on it instead of the window. One ResizeObserver for the whole app; the
//          dialog viewport reads the variables and falls back to the window when they are unset.
// Layer: Web lib
// Exports: MAIN_COLUMN_LEFT_VAR, MAIN_COLUMN_WIDTH_VAR, registerMainColumnElement, startMainColumnStage

export const MAIN_COLUMN_LEFT_VAR = "--main-column-left";
export const MAIN_COLUMN_WIDTH_VAR = "--main-column-width";

const columns = new Set<HTMLElement>();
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

// The inset's box can extend under the sidebar (it is padded to make room), so the column is its
// content box: border box minus padding and border.
function columnRect(element: HTMLElement): { left: number; width: number } | null {
  const rect = element.getBoundingClientRect();
  if (rect.width <= 0 || rect.height <= 0) return null;
  const style = getComputedStyle(element);
  if (style.visibility === "hidden") return null;
  const insetLeft =
    (Number.parseFloat(style.paddingLeft) || 0) + (Number.parseFloat(style.borderLeftWidth) || 0);
  const insetRight =
    (Number.parseFloat(style.paddingRight) || 0) + (Number.parseFloat(style.borderRightWidth) || 0);
  const width = rect.width - insetLeft - insetRight;
  return width > 0 ? { left: rect.left + insetLeft, width } : null;
}

/**
 * Observes every registered column element with one ResizeObserver and writes the widest visible
 * one to `root`. Returns a cleanup that also removes the variables.
 */
export function startMainColumnStage(root: HTMLElement = document.documentElement): () => void {
  let frame = 0;
  const publish = () => {
    frame = 0;
    let best: { left: number; width: number } | null = null;
    for (const element of columns) {
      const rect = element.isConnected ? columnRect(element) : null;
      if (rect && (!best || rect.width > best.width)) best = rect;
    }
    if (best) {
      root.style.setProperty(MAIN_COLUMN_LEFT_VAR, `${best.left}px`);
      root.style.setProperty(MAIN_COLUMN_WIDTH_VAR, `${best.width}px`);
    } else {
      root.style.removeProperty(MAIN_COLUMN_LEFT_VAR);
      root.style.removeProperty(MAIN_COLUMN_WIDTH_VAR);
    }
  };
  const schedule = () => {
    if (frame === 0) frame = requestAnimationFrame(publish);
  };
  const observer = new ResizeObserver(schedule);
  const observed = new Set<HTMLElement>();
  const sync = () => {
    for (const element of observed) {
      if (!columns.has(element)) {
        observer.unobserve(element);
        observed.delete(element);
      }
    }
    for (const element of columns) {
      if (!observed.has(element)) {
        observer.observe(element);
        observed.add(element);
      }
    }
    schedule();
  };
  listeners.add(sync);
  sync();
  return () => {
    listeners.delete(sync);
    observer.disconnect();
    if (frame !== 0) cancelAnimationFrame(frame);
    root.style.removeProperty(MAIN_COLUMN_LEFT_VAR);
    root.style.removeProperty(MAIN_COLUMN_WIDTH_VAR);
  };
}
