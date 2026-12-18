// FILE: ComposerDock.tsx
// Purpose: The dock inside the composer card (DESIGN.md "Composer Dock"): an inset block on
// the field fill, 8px from the card's edges, sitting above the input. Status tabs, needs-you
// prompts and notices render into it; with nothing docked it collapses to zero height, so an
// empty composer looks exactly like the card without a dock.
// Layer: Chat composer layout primitive
// Exports: ComposerDock

import { useEffect, useState, type ReactNode } from "react";

import { DisclosureRegion } from "../ui/DisclosureRegion";
import { DISCLOSURE_CLEANUP_BUFFER_MS, DISCLOSURE_TRANSITION_MS } from "~/lib/disclosureMotion";

/** Inset block: field fill, 8px radius, 8px from the card's top and sides. The gap to the
 *  input is the editor's own top padding, so it follows the density setting. */
const COMPOSER_DOCK_BLOCK_CLASS_NAME =
  "mx-2 mt-2 overflow-hidden rounded-md bg-[var(--color-background-control-opaque)]";

interface ComposerDockProps {
  open: boolean;
  children?: ReactNode;
}

export function ComposerDock({ open, children }: ComposerDockProps) {
  const [keepChildrenMounted, setKeepChildrenMounted] = useState(open);

  // Opening mounts the content at once; only the unmount after closing waits for the motion.
  if (open && !keepChildrenMounted) setKeepChildrenMounted(true);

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
          <div className={COMPOSER_DOCK_BLOCK_CLASS_NAME}>{children}</div>
        ) : null}
      </DisclosureRegion>
    </div>
  );
}
