// FILE: useRecoveryToolsOffered.ts
// Purpose: Whether local state looks like it needs a repair: projects exist but no chat
//          history is available. Settings offers Recovery tools only then.
// Layer: Web hook over the app store
// Exports: useRecoveryToolsOffered

import { useMemo } from "react";

import { useStore } from "~/store";
import { createAllThreadsMessagelessSelector, createThreadShellsSelector } from "~/storeSelectors";

export function useRecoveryToolsOffered(): boolean {
  const threadShells = useStore(useMemo(() => createThreadShellsSelector(), []));
  const allThreadsMessageless = useStore(useMemo(() => createAllThreadsMessagelessSelector(), []));
  const projectCount = useStore((store) => store.projects.length);
  const threadsHydrated = useStore((store) => store.threadsHydrated);
  if (!threadsHydrated || projectCount === 0) return false;
  return threadShells.length === 0 || allThreadsMessageless;
}
