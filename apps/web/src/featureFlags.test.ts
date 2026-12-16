import { afterAll, describe, expect, it, vi } from "vitest";

vi.mock("react", () => ({
  useSyncExternalStore: (
    _subscribe: (listener: () => void) => () => void,
    getSnapshot: () => unknown,
  ) => getSnapshot(),
}));

import {
  areDevSwitchesAvailable,
  isWorkspaceDiffPaneEnabled,
  isWorkspaceModelMenuEnabled,
  isWorkspaceRightPanelEnabled,
  isWorkspaceComposerEnabled,
  isWorkspaceSidebarEnabled,
  isWorkspaceTokensEnabled,
  isWorkspaceTopBarEnabled,
  setFeatureFlagEnabled,
  useFeatureFlags,
} from "./featureFlags";

const FEATURE_FLAG_STORAGE_KEY = "spacevibe:feature-flags";

function createLocalStorage(): Pick<Storage, "getItem" | "setItem" | "removeItem"> {
  const values = new Map<string, string>();
  return {
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => {
      values.set(key, value);
    },
    removeItem: (key) => {
      values.delete(key);
    },
  };
}

describe("feature flag storage recovery", () => {
  afterAll(() => {
    vi.unstubAllGlobals();
  });

  it("does not resurrect cached flags after malformed storage is read twice", () => {
    const localStorage = createLocalStorage();
    vi.stubGlobal("window", { localStorage });

    setFeatureFlagEnabled("show-debug-task-banner", true);
    localStorage.setItem(FEATURE_FLAG_STORAGE_KEY, "{malformed");

    expect(useFeatureFlags()["show-debug-task-banner"]).toBe(false);
    expect(useFeatureFlags()["show-debug-task-banner"]).toBe(false);
  });
});

describe("where the dev switches can turn on", () => {
  it("allows dev builds and the Canary app, never Stable or Beta", () => {
    expect(areDevSwitchesAvailable(true, "development")).toBe(true);
    expect(areDevSwitchesAvailable(false, "canary")).toBe(true);
    expect(areDevSwitchesAvailable(false, "production")).toBe(false);
    expect(areDevSwitchesAvailable(false, "beta")).toBe(false);
    expect(areDevSwitchesAvailable(false, "remote")).toBe(false);
    expect(areDevSwitchesAvailable(false, "unknown")).toBe(false);
  });
});

describe("workspace tokens dev switch", () => {
  it("is off outside dev builds whatever the stored flag says", () => {
    expect(isWorkspaceTokensEnabled({ "workspace-tokens": true }, false)).toBe(false);
    expect(isWorkspaceTokensEnabled({ "workspace-tokens": false }, true)).toBe(false);
    expect(isWorkspaceTokensEnabled({ "workspace-tokens": true }, true)).toBe(true);
  });
});

describe("workspace top bar dev switch", () => {
  it("is off outside dev builds whatever the stored flag says", () => {
    expect(isWorkspaceTopBarEnabled({ "workspace-top-bar": true }, false)).toBe(false);
    expect(isWorkspaceTopBarEnabled({ "workspace-top-bar": false }, true)).toBe(false);
    expect(isWorkspaceTopBarEnabled({ "workspace-top-bar": true }, true)).toBe(true);
  });
});

describe("workspace right panel dev switch", () => {
  it("is off outside dev builds whatever the stored flag says", () => {
    expect(isWorkspaceRightPanelEnabled({ "workspace-right-panel": true }, false)).toBe(false);
    expect(isWorkspaceRightPanelEnabled({ "workspace-right-panel": false }, true)).toBe(false);
    expect(isWorkspaceRightPanelEnabled({ "workspace-right-panel": true }, true)).toBe(true);
  });
});

describe("workspace Diff pane dev switch", () => {
  it("is off outside dev builds whatever the stored flag says", () => {
    expect(isWorkspaceDiffPaneEnabled({ "workspace-diff-pane": true }, false)).toBe(false);
    expect(isWorkspaceDiffPaneEnabled({ "workspace-diff-pane": false }, true)).toBe(false);
    expect(isWorkspaceDiffPaneEnabled({ "workspace-diff-pane": true }, true)).toBe(true);
  });
});

describe("workspace sidebar dev switch", () => {
  it("is off outside dev builds whatever the stored flag says", () => {
    expect(isWorkspaceSidebarEnabled({ "workspace-sidebar": true }, false)).toBe(false);
    expect(isWorkspaceSidebarEnabled({ "workspace-sidebar": false }, true)).toBe(false);
    expect(isWorkspaceSidebarEnabled({ "workspace-sidebar": true }, true)).toBe(true);
  });

  it("keeps the workspace composer off outside dev builds", () => {
    expect(isWorkspaceComposerEnabled({ "workspace-composer": true }, false)).toBe(false);
    expect(isWorkspaceComposerEnabled({ "workspace-composer": false }, true)).toBe(false);
    expect(isWorkspaceComposerEnabled({ "workspace-composer": true }, true)).toBe(true);
  });
});

describe("workspace model menu dev switch", () => {
  it("is off outside dev builds whatever the stored flag says", () => {
    expect(isWorkspaceModelMenuEnabled({ "workspace-model-menu": true }, false)).toBe(false);
    expect(isWorkspaceModelMenuEnabled({ "workspace-model-menu": false }, true)).toBe(false);
    expect(isWorkspaceModelMenuEnabled({ "workspace-model-menu": true }, true)).toBe(true);
  });
});
