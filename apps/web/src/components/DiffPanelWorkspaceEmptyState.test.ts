import { describe, expect, it } from "vitest";

import { resolveDiffWorkspaceEmptyStateCopy } from "./DiffPanelWorkspaceEmptyState";

describe("resolveDiffWorkspaceEmptyStateCopy", () => {
  it("names the working tree when no source label is given", () => {
    expect(resolveDiffWorkspaceEmptyStateCopy("noChanges")).toEqual({
      titleKey: "common:diffWorkspace_noChanges",
      descriptionKey: "common:diffWorkspace_noChangesWorkingTree",
      actionKey: "common:diffWorkspace_compareWith",
    });
  });

  it("names another source in the description", () => {
    expect(resolveDiffWorkspaceEmptyStateCopy("noChanges", "Staged")).toMatchObject({
      descriptionKey: "common:diffWorkspace_noChangesInSource",
      descriptionValues: { source: "Staged" },
    });
  });

  it("offers the working tree when there are no turns", () => {
    expect(resolveDiffWorkspaceEmptyStateCopy("noTurns")).toEqual({
      titleKey: "common:diffWorkspace_noTurns",
      descriptionKey: "common:diffWorkspace_noTurnsBody",
      actionKey: "common:diffWorkspace_showWorkingTree",
    });
  });

  it("has no action for a selection with no net changes", () => {
    expect(resolveDiffWorkspaceEmptyStateCopy("noNetChanges").actionKey).toBeNull();
  });
});
