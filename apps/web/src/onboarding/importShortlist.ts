// FILE: importShortlist.ts
// Purpose: Picks the few projects the onboarding import step offers. Folders that are rarely a
//          project on their own (managed worktrees, hidden tool folders, folders that hold other
//          projects, folders that no longer exist) stay out of the shortlist; the full Import
//          dialog still lists them.
// Layer: Web domain helper (no React, no I/O)

import type { ProjectImportProject } from "@spacevibe/contracts";

export const ONBOARDING_IMPORT_SHORTLIST_SIZE = 5;

export type OnboardingImportHiddenReason =
  | "worktree"
  | "hiddenFolder"
  | "parentFolder"
  | "missingFolder"
  | "older";

export interface OnboardingImportShortlist {
  /** Most recently active first. */
  readonly shown: readonly ProjectImportProject[];
  readonly hidden: Readonly<Record<OnboardingImportHiddenReason, number>>;
  readonly hiddenTotal: number;
}

function segments(path: string): string[] {
  return path.replaceAll("\\", "/").split("/").filter(Boolean);
}

function normalize(path: string): string {
  const parts = segments(path).join("/");
  return /^[A-Za-z]:/u.test(parts) ? parts.toLowerCase() : `/${parts}`;
}

/** Path segments below the home folder, or the whole path when it is outside home. */
function segmentsBelowHome(path: string, homeDir: string | null): string[] {
  const all = segments(path);
  if (!homeDir) return all;
  const home = segments(homeDir);
  const insideHome =
    all.length >= home.length &&
    home.every((part, index) => part.toLowerCase() === all[index]?.toLowerCase());
  return insideHome ? all.slice(home.length) : all;
}

/** Why a folder is rarely a project on its own, judged from its path alone. */
function classifyByPath(
  project: ProjectImportProject,
  homeDir: string | null,
): "worktree" | "hiddenFolder" | "missingFolder" | null {
  if (!project.directoryExists) return "missingFolder";
  const below = segmentsBelowHome(project.workspaceRoot, homeDir);
  const hiddenAt = below.findIndex((part) => part.startsWith("."));
  // Worktrees an app keeps for an agent run: `~/.agent-app/worktrees/…`, `repo/.claude/worktrees/…`.
  if (hiddenAt !== -1 && below.slice(hiddenAt + 1).includes("worktrees")) return "worktree";
  // The home folder itself, or a tool folder such as `~/.claude` or `~/.agent-app/scratch/…`.
  if (below.length === 0 || hiddenAt !== -1) return "hiddenFolder";
  return null;
}

export function shortlistOnboardingImport(
  projects: readonly ProjectImportProject[],
  options: { readonly homeDir: string | null; readonly size?: number },
): OnboardingImportShortlist {
  const size = options.size ?? ONBOARDING_IMPORT_SHORTLIST_SIZE;
  const hidden: Record<OnboardingImportHiddenReason, number> = {
    worktree: 0,
    hiddenFolder: 0,
    parentFolder: 0,
    missingFolder: 0,
    older: 0,
  };
  const ordinary: ProjectImportProject[] = [];
  for (const project of projects) {
    const reason = classifyByPath(project, options.homeDir);
    if (reason) hidden[reason] += 1;
    else ordinary.push(project);
  }
  // A folder such as `~/Development` that holds other ordinary projects from the same scan.
  // A repository holding its own agent worktrees is still a project.
  const roots = ordinary.map((project) => normalize(project.workspaceRoot));
  const eligible = ordinary.filter((project) => {
    const prefix = `${normalize(project.workspaceRoot)}/`;
    const isParent = roots.some((root) => root.startsWith(prefix));
    if (isParent) hidden.parentFolder += 1;
    return !isParent;
  });
  const sorted = eligible.toSorted((a, b) =>
    (b.lastActiveAt ?? "").localeCompare(a.lastActiveAt ?? ""),
  );
  const shown = sorted.slice(0, size);
  hidden.older = sorted.length - shown.length;
  return { shown, hidden, hiddenTotal: projects.length - shown.length };
}
