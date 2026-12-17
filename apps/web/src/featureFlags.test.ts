import { afterAll, describe, expect, it, vi } from "vitest";

vi.mock("react", () => ({
  useSyncExternalStore: (
    _subscribe: (listener: () => void) => () => void,
    getSnapshot: () => unknown,
  ) => getSnapshot(),
}));

import {
  areDevSwitchesAvailable,
  isSettingsPagesEnabled,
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

  it("ignores switches that were cut over and keeps the rest", () => {
    const localStorage = createLocalStorage();
    vi.stubGlobal("window", { localStorage });
    localStorage.setItem(
      FEATURE_FLAG_STORAGE_KEY,
      JSON.stringify({ "workspace-sidebar": false, "show-debug-task-banner": true }),
    );

    expect(useFeatureFlags()).toEqual({
      "persist-action-failed-debug-toasts": false,
      "pin-git-progress-toast-preview": false,
      "show-debug-task-banner": true,
      "settings-pages": false,
    });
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

describe("settings pages dev switch", () => {
  it("is off outside dev builds whatever the stored flag says", () => {
    expect(isSettingsPagesEnabled({ "settings-pages": true }, false)).toBe(false);
    expect(isSettingsPagesEnabled({ "settings-pages": false }, true)).toBe(false);
    expect(isSettingsPagesEnabled({ "settings-pages": true }, true)).toBe(true);
  });
});
