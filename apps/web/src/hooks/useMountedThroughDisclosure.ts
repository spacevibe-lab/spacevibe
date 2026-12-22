// FILE: useMountedThroughDisclosure.ts
// Purpose: Keep a disclosure's content mounted until its close motion has played.
// Layer: Web UI motion primitive
// Exports: useMountedThroughDisclosure

import { useEffect, useState } from "react";

import { DISCLOSURE_CLEANUP_BUFFER_MS, DISCLOSURE_TRANSITION_MS } from "~/lib/disclosureMotion";

/** True while open, and after closing until the motion is over. Opening mounts at once. */
export function useMountedThroughDisclosure(open: boolean): boolean {
  const [keepMounted, setKeepMounted] = useState(open);

  if (open && !keepMounted) setKeepMounted(true);

  useEffect(() => {
    if (open || !keepMounted) return;
    const cleanup = window.setTimeout(
      () => setKeepMounted(false),
      DISCLOSURE_TRANSITION_MS + DISCLOSURE_CLEANUP_BUFFER_MS,
    );
    return () => window.clearTimeout(cleanup);
  }, [keepMounted, open]);

  return open || keepMounted;
}
