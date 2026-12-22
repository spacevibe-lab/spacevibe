// FILE: landingDockAnchor.ts
// Purpose: Keep the input of the centred landing composer still while its dock grows: the dock
//          takes its room from above, pushing the heading up.
// Layer: Chat composer layout
// Exports: useLandingDockAnchorRef

import { useCallback } from "react";

/** Set on the landing column: how tall the dock may get before the heading would leave. */
const LANDING_DOCK_MAX_VAR = "--composer-dock-landing-max";
/** A search field, a row and two actions. In a window with less room the input moves down. */
const MIN_LANDING_DOCK_HEIGHT_PX = 170;
/** The dock's own 8px top margin and as much air above the heading at its tallest. */
const HEADING_CLEARANCE_PX = 16;

/**
 * Ref callback for the centred landing container. A spacer under the column, as tall as the dock,
 * cancels the dock's growth below the input; the suggestion list, which collapses while the picker
 * is open, is taken off that height. The spacer shrinks first when the window has no room.
 * Written straight to the DOM: no re-render.
 */
export function useLandingDockAnchorRef(): (node: HTMLElement | null) => void {
  return useCallback((container: HTMLElement | null) => {
    if (!container || typeof ResizeObserver === "undefined") return;
    const column = container.querySelector<HTMLElement>("[data-landing-column]");
    const spacer = container.querySelector<HTMLElement>("[data-landing-dock-spacer]");
    if (!column || !spacer) return;
    const observed = new Set<Element>();
    // Declared before `update` runs: the dock and the list mount after the column does.
    const observer = new ResizeObserver(() => update());
    const watch = (element: HTMLElement | null) => {
      if (!element || observed.has(element)) return element;
      observed.add(element);
      observer.observe(element);
      return element;
    };
    const update = () => {
      const dock = watch(column.querySelector<HTMLElement>("[data-composer-dock]"));
      const region = watch(column.querySelector<HTMLElement>("[data-landing-suggestions]"));
      const list = region?.querySelector<HTMLElement>('[data-testid="project-suggestion-list"]');
      const dockHeight = dock?.offsetHeight ?? 0;
      const listHeight = list?.offsetHeight ?? 0;
      const collapsed = Math.max(0, listHeight - (region?.offsetHeight ?? 0));
      const offset = dockHeight - collapsed;
      spacer.style.height = `${Math.max(offset, 0)}px`;
      spacer.style.marginTop = `${Math.min(offset, 0)}px`;
      const closedHeight = column.offsetHeight - dockHeight + collapsed;
      const room = (container.clientHeight - closedHeight) / 2 + listHeight - HEADING_CLEARANCE_PX;
      column.style.setProperty(
        LANDING_DOCK_MAX_VAR,
        `${Math.max(MIN_LANDING_DOCK_HEIGHT_PX, Math.floor(room))}px`,
      );
    };
    watch(container);
    watch(column);
    update();
    return () => observer.disconnect();
  }, []);
}
