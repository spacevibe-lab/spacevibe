import { ProjectId, type ProjectImportProject } from "@spacevibe/contracts";
import { describe, expect, it } from "vitest";

import {
  buildPendingClone,
  buildProjectSuggestions,
  folderPickerDetailKey,
  middleTruncatePath,
  resolveTypedFolderRows,
} from "./newProjectPicker";

function scanned(overrides: Partial<ProjectImportProject>): ProjectImportProject {
  return {
    key: overrides.workspaceRoot ?? "key",
    title: "",
    workspaceRoot: "/Users/tester/work/billing-worker",
    directoryExists: true,
    existingProjectId: null,
    providers: ["codex"],
    threads: [],
    lastActiveAt: "2026-12-17T10:00:00.000Z",
    threadCount: 3,
    archivedCount: 0,
    importedCount: 0,
    pendingByAccount: [],
    worktreeCount: 0,
    recommended: true,
    suggestedWorkspaceRoot: null,
    ...overrides,
  } as ProjectImportProject;
}

describe("buildProjectSuggestions", () => {
  const base = { projectRoots: [], homeDir: "/Users/tester", limit: 8 };

  it("keeps the order of the scan and names the agent", () => {
    const result = buildProjectSuggestions({
      ...base,
      imports: [
        scanned({ workspaceRoot: "/Users/tester/a", providers: ["codex", "claudeAgent"] }),
        scanned({ workspaceRoot: "/Users/tester/b", providers: ["claudeAgent"] }),
      ],
    });
    expect(result.map((entry) => [entry.name, entry.agentLabel])).toEqual([
      ["a", "Codex · Claude Code"],
      ["b", "Claude Code"],
    ]);
  });

  it("skips projects, the home folder, missing folders and folders without conversations", () => {
    const result = buildProjectSuggestions({
      ...base,
      projectRoots: ["/Users/tester/already"],
      imports: [
        scanned({ workspaceRoot: "/Users/tester/already" }),
        scanned({
          workspaceRoot: "/Users/tester/linked",
          existingProjectId: ProjectId.makeUnsafe("p"),
        }),
        scanned({ workspaceRoot: "/Users/tester" }),
        scanned({ workspaceRoot: "/Users/tester/gone", directoryExists: false }),
        scanned({ workspaceRoot: "/Users/tester/empty", threadCount: 0, lastActiveAt: null }),
        scanned({ workspaceRoot: "/Users/tester/fresh" }),
      ],
    });
    expect(result.map((entry) => entry.name)).toEqual(["fresh"]);
  });

  it("stops at the limit", () => {
    const imports = ["a", "b", "c", "d"].map((name) =>
      scanned({ workspaceRoot: `/Users/tester/${name}` }),
    );
    expect(buildProjectSuggestions({ ...base, imports, limit: 3 })).toHaveLength(3);
  });
});

describe("middleTruncatePath", () => {
  it("keeps the first two segments and the folder name", () => {
    expect(
      middleTruncatePath("/Users/tester/work/clients/acme/billing-worker", "/Users/tester"),
    ).toBe("~/work/…/billing-worker");
  });

  it("leaves a short path alone", () => {
    expect(middleTruncatePath("/Users/tester/work/billing-worker", "/Users/tester")).toBe(
      "~/work/billing-worker",
    );
  });
});

describe("buildPendingClone", () => {
  it("turns owner/repo into a clone under the parent", () => {
    expect(buildPendingClone("acme/billing-worker", "/Users/tester")).toEqual({
      root: "/Users/tester/billing-worker",
      createFolder: false,
      clone: {
        repository: "acme/billing-worker",
        destinationParent: "/Users/tester",
        directoryName: "billing-worker",
      },
    });
  });

  it("accepts a GitHub URL", () => {
    expect(
      buildPendingClone("https://github.com/acme/billing-worker.git", "/Users/tester")?.clone
        .repository,
    ).toBe("acme/billing-worker");
  });

  it("returns null for anything else", () => {
    expect(buildPendingClone("billing", "/Users/tester")).toBeNull();
    expect(buildPendingClone("~/work/billing", "/Users/tester")).toBeNull();
  });
});

describe("resolveTypedFolderRows", () => {
  const repo = { name: "repo", fullPath: "/x/repo" };

  it("uses the typed folder itself when the path ends with a separator", () => {
    expect(
      resolveTypedFolderRows({
        typedPath: "/x/repo/",
        hasTrailingSeparator: true,
        parentPath: "/x/repo",
        entries: [{ name: "src", fullPath: "/x/repo/src" }],
      }),
    ).toEqual({ existingFolder: "/x/repo", createParent: null });
  });

  it("finds the typed folder among the siblings that start with it", () => {
    expect(
      resolveTypedFolderRows({
        typedPath: "/x/Repo",
        hasTrailingSeparator: false,
        parentPath: "/x",
        entries: [repo],
      }),
    ).toEqual({ existingFolder: "/x/repo", createParent: null });
  });

  it("offers to create a missing leaf even when other folders start with it", () => {
    expect(
      resolveTypedFolderRows({
        typedPath: "/x/rep",
        hasTrailingSeparator: false,
        parentPath: "/x",
        entries: [repo],
      }),
    ).toEqual({ existingFolder: null, createParent: "/x" });
  });

  it("cannot create under a parent that does not exist", () => {
    expect(
      resolveTypedFolderRows({
        typedPath: "/nope/rep",
        hasTrailingSeparator: false,
        parentPath: null,
        entries: [],
      }),
    ).toEqual({ existingFolder: null, createParent: null });
  });
});

describe("folderPickerDetailKey", () => {
  it.each([
    [true, "MacIntel", "workspace:newProject_opensFinder"],
    [true, "Win32", "workspace:newProject_opensFileExplorer"],
    [true, "Linux x86_64", "workspace:newProject_opensFileBrowser"],
    [false, "MacIntel", "workspace:newProject_opensFileBrowser"],
  ] as const)("native=%s on %s", (nativePicker, platform, key) => {
    expect(folderPickerDetailKey({ nativePicker, platform })).toBe(key);
  });
});
