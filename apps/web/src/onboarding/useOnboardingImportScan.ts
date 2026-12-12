// FILE: useOnboardingImportScan.ts
// Purpose: Looks for Codex and Claude Code projects in the background from the moment the
//          tour opens, so the onboarding import step opens with results.
// Layer: Web hook (onboarding)

import {
  PROJECT_IMPORT_THREAD_PREVIEW_LIMIT,
  type ListProjectImportsResult,
  type ProjectImportProvider,
} from "@spacevibe/contracts";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { ensureNativeApi } from "~/nativeApi";
import type { OnboardingImportScan } from "./logic";

export interface OnboardingImportScanState {
  readonly scan: OnboardingImportScan;
  readonly result: ListProjectImportsResult | null;
  readonly rescan: () => Promise<void>;
}

/** Found means at least one project still holds something to bring in. */
function hasImportableProjects(result: ListProjectImportsResult): boolean {
  return result.projects.some(
    (project) =>
      project.importedCount < project.threadCount ||
      (project.threadCount === 0 && project.existingProjectId === null),
  );
}

export function useOnboardingImportScan(
  providers: readonly ProjectImportProvider[],
): OnboardingImportScanState {
  const [state, setState] = useState<{
    scan: OnboardingImportScan;
    result: ListProjectImportsResult | null;
  }>({ scan: "idle", result: null });
  const providerKey = [...providers].toSorted().join(",");
  const requestRef = useRef(0);
  const mountedRef = useRef(true);
  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const scanProviders = useCallback(async (key: string, quiet: boolean) => {
    const request = ++requestRef.current;
    if (!quiet) setState((current) => ({ ...current, scan: "scanning" }));
    try {
      const result = await ensureNativeApi().orchestration.listProjectImports({
        providers: key.split(",") as ProjectImportProvider[],
        threadLimit: PROJECT_IMPORT_THREAD_PREVIEW_LIMIT,
      });
      if (!mountedRef.current || request !== requestRef.current) return;
      setState({ scan: hasImportableProjects(result) ? "found" : "empty", result });
    } catch {
      if (!mountedRef.current || request !== requestRef.current) return;
      setState((current) => (quiet && current.result ? current : { scan: "failed", result: null }));
    }
  }, []);

  // The provider set narrows once detection settles (a missing or signed-out agent drops
  // out); rescanning then keeps the current list on screen instead of flashing a skeleton.
  const hasResultRef = useRef(false);
  hasResultRef.current = state.result !== null;
  useEffect(() => {
    if (!providerKey) {
      // Nothing left to scan: drop any request still in flight.
      requestRef.current += 1;
      return;
    }
    void scanProviders(providerKey, hasResultRef.current);
  }, [providerKey, scanProviders]);

  const rescan = useCallback(
    () => (providerKey ? scanProviders(providerKey, true) : Promise.resolve()),
    [providerKey, scanProviders],
  );

  // A provider that dropped out (missing, off, signed out) no longer contributes projects,
  // even when the quiet rescan that would have removed them failed.
  const result = useMemo(() => {
    if (!providerKey || !state.result) return null;
    const scanned = new Set(providerKey.split(","));
    return {
      ...state.result,
      projects: state.result.projects.filter((project) =>
        project.providers.some((provider) => scanned.has(provider)),
      ),
    };
  }, [providerKey, state.result]);

  return { scan: providerKey ? state.scan : "idle", result, rescan };
}
