// FILE: useProjectSuggestions.ts
// Purpose: Folders the user's agents worked in that are not projects yet, from the project-import
//          scan, for the new-thread suggestion list and the picker's history group.
// Layer: Web hook

import { useMemo } from "react";

import { useOnboardingImportScan } from "../onboarding/useOnboardingImportScan";
import { IMPORT_PROVIDERS } from "../projectImport/logic";
import { buildProjectSuggestions, type ProjectSuggestion } from "../lib/newProjectPicker";
import { useStore } from "../store";
import { useWorkspacePathsStore } from "../workspacePathsStore";

const NO_PROVIDERS: typeof IMPORT_PROVIDERS = [];
const NO_SUGGESTIONS: readonly ProjectSuggestion[] = [];
/** The picker's history group shows at most this many folders. */
export const PROJECT_SUGGESTION_LIMIT = 8;

/** Scans only while `enabled`; empty while loading, failed or when nothing qualifies. */
export function useProjectSuggestions(enabled: boolean): readonly ProjectSuggestion[] {
  const { result } = useOnboardingImportScan(enabled ? IMPORT_PROVIDERS : NO_PROVIDERS);
  const projects = useStore((state) => state.projects);
  const homeDir = useWorkspacePathsStore((state) => state.homeDir);
  return useMemo(() => {
    if (!enabled || !result) return NO_SUGGESTIONS;
    return buildProjectSuggestions({
      imports: result.projects,
      projectRoots: projects.filter((project) => project.kind === "project").map((p) => p.cwd),
      homeDir,
      limit: PROJECT_SUGGESTION_LIMIT,
    });
  }, [enabled, homeDir, projects, result]);
}
