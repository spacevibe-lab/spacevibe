// FILE: ComposerDock.tsx
// Purpose: The dock inside the composer card (DESIGN.md "Composer Dock"): an inset block on
// the field fill, 8px from the card's edges, sitting above the input. Status tabs, needs-you
// prompts and notices render into it; with nothing docked it collapses to zero height, so an
// empty composer looks exactly like the card without a dock.
// Layer: Chat composer layout primitive
// Exports: ComposerDock

import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";

import { DisclosureRegion } from "../ui/DisclosureRegion";
import { DISCLOSURE_CLEANUP_BUFFER_MS, DISCLOSURE_TRANSITION_MS } from "~/lib/disclosureMotion";

/** Inset block: field fill, 8px radius, 8px from the card's top and sides. At most half the
 *  chat column (`useChatColumnHeightVar`; the window without one) and never over 504px, so the
 *  conversation stays readable above it; past that it scrolls. The 240px floor keeps a
 *  command and its four approval choices in view together in a very short column. The gap to the input is the editor's own top padding, so it
 *  follows the density setting. */
const COMPOSER_DOCK_BLOCK_CLASS_NAME =
  "mx-2 mt-2 @container scroll-pb-10 [--composer-dock-max-height:clamp(240px,calc(var(--chat-column-height,100dvh)*0.5),504px)] max-h-(--composer-dock-max-height) overflow-y-auto overscroll-contain rounded-md bg-[var(--color-background-control-opaque)]";

interface ComposerDockProps {
  open: boolean;
  /** Identity of what is docked. A new prompt always opens at its top, never where the last
   *  one was scrolled to, so its request is on screen before its choices. */
  contentKey?: string;
  children?: ReactNode;
}

export function ComposerDock({ open, contentKey, children }: ComposerDockProps) {
  const [keepChildrenMounted, setKeepChildrenMounted] = useState(open);

  // Opening mounts the content at once; only the unmount after closing waits for the motion.
  if (open && !keepChildrenMounted) setKeepChildrenMounted(true);

  const blockRef = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    if (blockRef.current) blockRef.current.scrollTop = 0;
  }, [contentKey]);

  useEffect(() => {
    if (open || !keepChildrenMounted) return;
    const cleanup = window.setTimeout(
      () => setKeepChildrenMounted(false),
      DISCLOSURE_TRANSITION_MS + DISCLOSURE_CLEANUP_BUFFER_MS,
    );
    return () => window.clearTimeout(cleanup);
  }, [keepChildrenMounted, open]);

  return (
    <div data-composer-dock="" data-state={open ? "open" : "closed"}>
      <DisclosureRegion open={open}>
        {open || keepChildrenMounted ? (
          <div ref={blockRef} className={COMPOSER_DOCK_BLOCK_CLASS_NAME}>
            {children}
          </div>
        ) : null}
      </DisclosureRegion>
    </div>
  );
}
