// FILE: composerOverlay.ts
// Purpose: Geometry for the floating composer — the transcript scrolls *under* the
//   frosted composer, so its measured height becomes the transcript's bottom content inset.
// Layer: Chat composer layout helper
// Exports: useComposerOverlayHeight (measure), useChatColumnHeightVar (caps the composer dock), composerTranscriptBottomInsetPx (derive inset),
//   composerOverlayScrollFadeVars (transcript edge fade)
//
// The composer is absolutely positioned at `bottom-full` of the in-flow block that
// carries the trailing gutter (and the git BranchToolbar), so the transcript's scroll
// viewport ends exactly at the composer's BOTTOM edge. While the transcript is scrolled
// away from its end, the shared scroll edge fade dissolves rows just above the
// composer's top edge; approaching the end, that fade slides away under the glass so
// the resting tail is never cut. A second mask always dissolves content in a short band
// just above the composer's footer row, so nothing ever shows behind the send controls
// or the padding strip below.

import { useCallback, useRef, useState, useSyncExternalStore } from "react";

import { messageIslandReservePx, subscribeMessageIsland } from "~/lib/messageIsland";
import { registerComposerElement } from "~/lib/mainColumnStage";

/**
 * How far transcript content tucks under the composer's top edge at rest.
 * Mirrors the `-mt-5` overlap the in-flow composer used to have, so the resting
 * gap between the last row and the composer is unchanged — but now those 20px are
 * real content sliding behind the glass instead of a solid backing.
 */
export const COMPOSER_OVERLAY_TUCK_PX = 20;

/**
 * Bottom content inset for the transcript given the measured composer overlay height.
 * Keep this the single conversion: the pane and the timeline must agree on it exactly,
 * or rows either hide behind the composer or float above a gap.
 */
export function composerTranscriptBottomInsetPx(overlayHeightPx: number): number {
  return Math.max(0, Math.round(overlayHeightPx) - COMPOSER_OVERLAY_TUCK_PX);
}

/** Inverse of composerTranscriptBottomInsetPx: the composer's top edge above the viewport bottom. */
function composerOverlayHeightFromInsetPx(bottomInsetPx: number): number {
  return Math.max(0, Math.round(bottomInsetPx) + COMPOSER_OVERLAY_TUCK_PX);
}

/**
 * Transcript content is fully dissolved this far above the composer's bottom edge,
 * keeping the footer row (attach, access mode, model picker, send) clear of any
 * content scrolling underneath — only the editor region reveals the transcript.
 */
export const COMPOSER_OVERLAY_BOTTOM_CLEARANCE_PX = 52;

export function composerOverlayBottomClearancePx(
  surfaceBottomPx: number,
  footerTopPx: number,
): number {
  return Math.max(
    COMPOSER_OVERLAY_BOTTOM_CLEARANCE_PX,
    Math.ceil(Math.max(0, surfaceBottomPx - footerTopPx)),
  );
}

/**
 * Height of the dissolve band above the footer clearance. Content scrolling behind
 * the glass stays fully painted (blurred and tinted by the surface) until it reaches
 * this band, then fades out before the footer row.
 */
export const COMPOSER_OVERLAY_MASK_FADE_PX = 40;

/**
 * Mask for the transcript scroll viewport while the composer floats over it:
 * opaque through the composer's editor region — the frosted surface, not the mask,
 * is what obscures content there — then dissolving to fully transparent
 * `COMPOSER_OVERLAY_BOTTOM_CLEARANCE_PX` above the composer's bottom edge (which is
 * also the viewport's bottom edge). Derived from the same bottom inset the viewport
 * uses for padding so both always track the measured composer height together.
 */
export function composerOverlayScrollMaskImage(
  bottomInsetPx: number,
  bottomClearancePx = COMPOSER_OVERLAY_BOTTOM_CLEARANCE_PX,
): string | null {
  if (bottomInsetPx <= 0) return null;
  const overlayHeightPx = composerOverlayHeightFromInsetPx(bottomInsetPx);

  const fadeEndPx = Math.min(
    overlayHeightPx,
    Math.max(COMPOSER_OVERLAY_BOTTOM_CLEARANCE_PX, Math.round(bottomClearancePx)),
  );
  const fadeStartPx = Math.min(overlayHeightPx, fadeEndPx + COMPOSER_OVERLAY_MASK_FADE_PX);
  return `linear-gradient(to bottom, #000 calc(100% - ${fadeStartPx}px), transparent calc(100% - ${fadeEndPx}px))`;
}

/**
 * Inputs for the transcript's `scroll-edge-fade` (index.css) while the composer floats
 * over it: the bottom edge fade ends at the composer's top edge, so rows dissolve
 * before they reach the glass instead of being cut by it, and the footer dissolve
 * above is intersected with it. Null when there is no composer inset (the fade then
 * sits at the viewport's bottom edge).
 */
export function composerOverlayScrollFadeVars(
  bottomInsetPx: number,
  bottomClearancePx = COMPOSER_OVERLAY_BOTTOM_CLEARANCE_PX,
): {
  "--scroll-edge-fade-inset-b": string;
  "--scroll-edge-fade-layer": string;
  "--scroll-edge-fade-tuck": string;
} | null {
  const maskImage = composerOverlayScrollMaskImage(bottomInsetPx, bottomClearancePx);
  if (!maskImage) return null;
  return {
    "--scroll-edge-fade-inset-b": `${composerOverlayHeightFromInsetPx(bottomInsetPx)}px`,
    "--scroll-edge-fade-layer": maskImage,
    // Read by the whole-window glass rule in index.css, where the transcript dissolves
    // over a tuck-sized band ending at the composer's top edge instead of running under it.
    "--scroll-edge-fade-tuck": `${COMPOSER_OVERLAY_TUCK_PX}px`,
  };
}

/** Gap between the composer's top edge and floating transcript affordances. */
const COMPOSER_OVERLAY_AFFORDANCE_GAP_PX = 8;

/**
 * Bottom offset for affordances that must float clear of the composer (the
 * scroll-to-bottom arrow). Derived from the same inset so it tracks composer growth.
 */
export function composerOverlayAffordanceBottomPx(bottomInsetPx: number): number {
  return bottomInsetPx + COMPOSER_OVERLAY_TUCK_PX + COMPOSER_OVERLAY_AFFORDANCE_GAP_PX;
}

/**
 * Ref callback that only registers a composer with the main column stage, so the messages island
 * and ⌘K dock to it. For composers outside the floating overlay (the centred landing): it measures
 * nothing and reserves no transcript room, because the stage's island anchor never matches a node
 * that `useComposerOverlayHeight` did not register.
 */
export function useStageComposerRef(): (node: HTMLElement | null) => void {
  const unregisterRef = useRef<(() => void) | null>(null);
  return useCallback((node: HTMLElement | null) => {
    unregisterRef.current?.();
    unregisterRef.current = node ? registerComposerElement(node, { centred: true }) : null;
  }, []);
}

/** Height of the chat column a composer sits in; the composer dock caps itself at half of it. */
const CHAT_COLUMN_HEIGHT_VAR = "--chat-column-height";

/**
 * Ref callback that publishes the chat column's height on the column itself, so split panes and
 * an open terminal strip each get their own cap. The column is sized by its flex parent, never by
 * the composer, so the dock cannot feed back into it. Written straight to the DOM: no re-render.
 */
export function useChatColumnHeightVar(): (node: HTMLElement | null) => void {
  const observerRef = useRef<ResizeObserver | null>(null);
  return useCallback((node: HTMLElement | null) => {
    observerRef.current?.disconnect();
    observerRef.current = null;
    if (!node) return;
    const publish = () =>
      node.style.setProperty(CHAT_COLUMN_HEIGHT_VAR, `${Math.round(node.clientHeight)}px`);
    publish();
    if (typeof ResizeObserver === "undefined") return;
    observerRef.current = new ResizeObserver(publish);
    observerRef.current.observe(node);
  }, []);
}

/**
 * Measures the composer overlay's border box. Rounded to whole pixels and only
 * committed on change, so a resize that settles on the same height never re-renders
 * the transcript (the composer resizes on every wrap of typed text).
 *
 * The overlay is also registered with the main column stage, which publishes its rect for the
 * messages island. While the island sits above this composer, `overlayHeightPx` grows by the
 * island's height (plus its gap and the transcript tuck), so the transcript's bottom inset keeps
 * the last line clear of any message. The inset path then handles it like composer growth.
 */
export function useComposerOverlayHeight(): {
  overlayRef: (node: HTMLElement | null) => void;
  overlayHeightPx: number;
  overlayBottomClearancePx: number;
} {
  const [measurement, setMeasurement] = useState({
    overlayHeightPx: 0,
    overlayBottomClearancePx: COMPOSER_OVERLAY_BOTTOM_CLEARANCE_PX,
  });
  const observerRef = useRef<ResizeObserver | null>(null);
  const unregisterRef = useRef<(() => void) | null>(null);
  const [overlayNode, setOverlayNode] = useState<HTMLElement | null>(null);
  const islandReservePx = useSyncExternalStore(subscribeMessageIsland, () =>
    messageIslandReservePx(overlayNode),
  );
  const overlayRef = useCallback((node: HTMLElement | null) => {
    observerRef.current?.disconnect();
    observerRef.current = null;
    unregisterRef.current?.();
    unregisterRef.current = node ? registerComposerElement(node) : null;
    setOverlayNode(node);
    if (!node) {
      setMeasurement({
        overlayHeightPx: 0,
        overlayBottomClearancePx: COMPOSER_OVERLAY_BOTTOM_CLEARANCE_PX,
      });
      return;
    }
    const commit = (height: number) => {
      const footer = node.querySelector<HTMLElement>("[data-chat-composer-footer]");
      const surface = footer?.closest<HTMLElement>("[data-chat-composer-surface]");
      const overlayBottomClearancePx =
        footer && surface
          ? composerOverlayBottomClearancePx(
              surface.getBoundingClientRect().bottom,
              footer.getBoundingClientRect().top,
            )
          : COMPOSER_OVERLAY_BOTTOM_CLEARANCE_PX;
      const next = {
        overlayHeightPx: Math.round(height),
        overlayBottomClearancePx,
      };
      setMeasurement((current) =>
        current.overlayHeightPx === next.overlayHeightPx &&
        current.overlayBottomClearancePx === next.overlayBottomClearancePx
          ? current
          : next,
      );
    };
    commit(node.getBoundingClientRect().height);
    if (typeof ResizeObserver === "undefined") {
      return;
    }
    const observer = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (entry) {
        commit(entry.borderBoxSize?.[0]?.blockSize ?? entry.contentRect.height);
      }
    });
    observer.observe(node);
    observerRef.current = observer;
  }, []);
  const overlayHeightPx =
    measurement.overlayHeightPx > 0 && islandReservePx > 0
      ? measurement.overlayHeightPx + islandReservePx + COMPOSER_OVERLAY_TUCK_PX
      : measurement.overlayHeightPx;
  return {
    overlayRef,
    overlayHeightPx,
    overlayBottomClearancePx: measurement.overlayBottomClearancePx,
  };
}
