// FILE: newProjectPicker.ts
// Purpose: Pure helpers for the new-thread project picker behind the "new-project-picker" switch:
//          which scanned folders to suggest, how a path is shortened, and what a typed
//          owner/repo or GitHub URL turns into.
// Layer: Web logic
// Exports: ProjectSuggestion, buildProjectSuggestions, middleTruncatePath, buildPendingClone,
//          folderPickerDetailKey, resolveTypedFolderRows

import type { ProjectImportProject } from "@spacevibe/contracts";
import { parseGitHubRepositoryInput } from "@spacevibe/shared/githubRepository";
import { normalizeProjectDirectoryName } from "@spacevibe/shared/projectDirectoryName";
import { workspaceRootsEqual } from "@spacevibe/shared/threadWorkspace";

import type { DraftPendingProject } from "../composerDraftDomain";
import { IMPORT_PROVIDER_LABELS } from "../projectImport/logic";
import { abbreviateHomePath } from "../components/sidebarHoverCardAnchors";
import { joinProjectPath } from "./projectPaths";
import { isMacPlatform, isWindowsPlatform } from "./utils";

export interface ProjectSuggestion {
  readonly key: string;
  readonly root: string;
  readonly name: string;
  /** "Codex", "Claude Code", or both joined. */
  readonly agentLabel: string;
  readonly lastActiveAt: string;
}

function folderName(root: string): string {
  return root.split(/[\\/]/).findLast((segment) => segment.length > 0) ?? root;
}

/**
 * Folders the agents worked in that are not projects yet, newest first. The home folder, folders
 * that no longer exist and folders without a conversation are left out.
 */
export function buildProjectSuggestions(input: {
  readonly imports: readonly ProjectImportProject[];
  readonly projectRoots: readonly string[];
  readonly homeDir: string | null;
  readonly limit: number;
}): ProjectSuggestion[] {
  const suggestions: ProjectSuggestion[] = [];
  for (const entry of input.imports) {
    if (suggestions.length >= input.limit) break;
    if (entry.existingProjectId !== null || !entry.directoryExists) continue;
    if (entry.threadCount === 0 || entry.lastActiveAt === null) continue;
    if (input.homeDir && workspaceRootsEqual(entry.workspaceRoot, input.homeDir)) continue;
    if (input.projectRoots.some((root) => workspaceRootsEqual(root, entry.workspaceRoot))) continue;
    suggestions.push({
      key: entry.key,
      root: entry.workspaceRoot,
      name: folderName(entry.workspaceRoot),
      agentLabel: entry.providers.map((provider) => IMPORT_PROVIDER_LABELS[provider]).join(" · "),
      lastActiveAt: entry.lastActiveAt,
    });
  }
  return suggestions;
}

/**
 * "~/work/…/billing-worker": the first two segments and the last one, so a long path keeps the
 * folder name at its end. Short paths come back unchanged.
 */
export function middleTruncatePath(path: string, homeDir: string | null): string {
  const display = abbreviateHomePath(path, homeDir);
  const separator = display.includes("\\") && !display.includes("/") ? "\\" : "/";
  const segments = display.split(/[\\/]/);
  if (segments.length <= 4) return display;
  return [...segments.slice(0, 2), "…", segments[segments.length - 1]].join(separator);
}

/** Splits a display path into its parent ("~/Development/") and its last segment. */
export function splitDisplayPath(display: string): { parent: string; name: string } {
  const trimmed = display.replace(/[\\/]+$/, "");
  const index = Math.max(trimmed.lastIndexOf("/"), trimmed.lastIndexOf("\\"));
  return index < 0
    ? { parent: "", name: trimmed }
    : { parent: trimmed.slice(0, index + 1), name: trimmed.slice(index + 1) };
}

/** The pending project a typed owner/repo or GitHub URL stands for, or null for anything else. */
export function buildPendingClone(
  query: string,
  destinationParent: string,
): (DraftPendingProject & { clone: NonNullable<DraftPendingProject["clone"]> }) | null {
  const repository = parseGitHubRepositoryInput(query);
  if (!repository) return null;
  const repositoryName = repository.slice(repository.indexOf("/") + 1);
  const directoryName = normalizeProjectDirectoryName(repositoryName);
  if (!directoryName) return null;
  return {
    root: joinProjectPath(destinationParent, directoryName),
    createFolder: false,
    clone: { repository, destinationParent, directoryName },
  };
}

/**
 * The detail under "Choose a folder…": the desktop app opens the system's own browser (Finder,
 * File Explorer); anywhere else the app draws its own folder browser.
 */
export function folderPickerDetailKey(input: {
  readonly nativePicker: boolean;
  readonly platform: string;
}):
  | "workspace:newProject_opensFinder"
  | "workspace:newProject_opensFileExplorer"
  | "workspace:newProject_opensFileBrowser" {
  if (input.nativePicker && isMacPlatform(input.platform))
    return "workspace:newProject_opensFinder";
  if (input.nativePicker && isWindowsPlatform(input.platform)) {
    return "workspace:newProject_opensFileExplorer";
  }
  return "workspace:newProject_opensFileBrowser";
}

function trimSeparators(path: string): string {
  return path.length > 1 ? path.replace(/[\\/]+$/, "") : path;
}

/**
 * What a typed path stands for once the server listed it: the folder itself when it exists (so
 * Enter picks what was typed, not the first child), and whether a missing leaf can be created.
 *
 * With a trailing separator the listing is the typed folder's children and `parentPath` is the
 * folder; without one the listing is the siblings that start with the leaf.
 */
export function resolveTypedFolderRows(input: {
  readonly typedPath: string;
  readonly hasTrailingSeparator: boolean;
  readonly parentPath: string | null;
  readonly entries: readonly { readonly name: string; readonly fullPath: string }[];
}): { existingFolder: string | null; createParent: string | null } {
  if (input.hasTrailingSeparator) {
    return {
      existingFolder: input.parentPath ? trimSeparators(input.parentPath) : null,
      createParent: null,
    };
  }
  const leaf = folderName(trimSeparators(input.typedPath)).toLowerCase();
  const exact = input.entries.find((entry) => entry.name.toLowerCase() === leaf);
  return {
    existingFolder: exact ? exact.fullPath : null,
    createParent: exact || !input.parentPath ? null : input.parentPath,
  };
}
