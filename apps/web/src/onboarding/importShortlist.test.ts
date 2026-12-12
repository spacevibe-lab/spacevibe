import type { ProjectImportProject } from "@spacevibe/contracts";
import { describe, expect, it } from "vitest";

import { shortlistOnboardingImport } from "./importShortlist";

const HOME = "/Users/ada";

function project(
  workspaceRoot: string,
  overrides: Partial<ProjectImportProject> = {},
): ProjectImportProject {
  return {
    key: `folder:${workspaceRoot}`,
    title: workspaceRoot.split("/").at(-1) ?? workspaceRoot,
    workspaceRoot,
    directoryExists: true,
    existingProjectId: null,
    providers: ["claudeAgent"],
    lastActiveAt: "2026-12-01T00:00:00.000Z",
    threadCount: 1,
    archivedCount: 0,
    importedCount: 0,
    worktreeCount: 0,
    recommended: true,
    suggestedWorkspaceRoot: null,
    pendingByAccount: [],
    threads: [],
    ...overrides,
  };
}

const titles = (list: readonly ProjectImportProject[]) => list.map((entry) => entry.title);

describe("shortlistOnboardingImport", () => {
  it("keeps worktrees, tool folders, parent folders and missing folders out", () => {
    const result = shortlistOnboardingImport(
      [
        project(`${HOME}/Development/spacevibe`),
        project(`${HOME}/Development`),
        project(`${HOME}/.claude`),
        project(HOME),
        project(`${HOME}/.agent-app/worktrees/spacevibe/run-3e526cdc`),
        project(`${HOME}/Development/spacevibe/.claude/worktrees/fix-sidebar`),
        project(`${HOME}/.agent-app/scratch/2026-12-09-notes`),
        project(`${HOME}/Projects/island-command`, { directoryExists: false }),
      ],
      { homeDir: HOME },
    );
    expect(titles(result.shown)).toEqual(["spacevibe"]);
    expect(result.hidden).toEqual({
      worktree: 2,
      hiddenFolder: 3,
      parentFolder: 1,
      missingFolder: 1,
      older: 0,
    });
    expect(result.hiddenTotal).toBe(7);
  });

  it("shows the most recent five and counts the rest as older", () => {
    const projects = Array.from({ length: 7 }, (_, index) =>
      project(`${HOME}/code/p${index}`, {
        lastActiveAt: `2026-12-0${index + 1}T00:00:00.000Z`,
      }),
    );
    const result = shortlistOnboardingImport(projects, { homeDir: HOME });
    expect(titles(result.shown)).toEqual(["p6", "p5", "p4", "p3", "p2"]);
    expect(result.hidden.older).toBe(2);
    expect(result.hiddenTotal).toBe(2);
  });

  it("treats a project as a parent only when another found project sits inside it", () => {
    const result = shortlistOnboardingImport(
      [project(`${HOME}/Development/spacevibe`), project(`${HOME}/Development/spacevibe-docs`)],
      { homeDir: HOME },
    );
    expect(titles(result.shown)).toEqual(["spacevibe", "spacevibe-docs"]);
    expect(result.hidden.parentFolder).toBe(0);
  });

  it("compares Windows paths without case or separator differences", () => {
    const result = shortlistOnboardingImport(
      [
        project("C:\\Users\\Ada\\Development"),
        project("c:/users/ada/development/app"),
        project("C:\\Users\\Ada\\.codex\\worktrees\\a1"),
      ],
      { homeDir: "C:\\Users\\Ada" },
    );
    expect(titles(result.shown)).toEqual(["app"]);
    expect(result.hidden.parentFolder).toBe(1);
    expect(result.hidden.worktree).toBe(1);
  });
});
