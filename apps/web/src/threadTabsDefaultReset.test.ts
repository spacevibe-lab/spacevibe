import { describe, expect, it } from "vitest";

import { APP_SETTINGS_STORAGE_KEY } from "./appSettingsStorage";
import {
  THREAD_TABS_DEFAULT_RESET_KEY,
  resetThreadTabsDefaultOnce,
} from "./threadTabsDefaultReset";

function storageWith(settings?: string) {
  const values = new Map<string, string>();
  if (settings !== undefined) values.set(APP_SETTINGS_STORAGE_KEY, settings);
  return {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => void values.set(key, value),
  };
}

describe("resetThreadTabsDefaultOnce", () => {
  it("turns a stored true off and keeps the other settings", () => {
    const storage = storageWith(JSON.stringify({ showOpenThreadTabs: true, chatFontSizePx: 15 }));
    resetThreadTabsDefaultOnce(storage);
    expect(JSON.parse(storage.getItem(APP_SETTINGS_STORAGE_KEY) ?? "")).toEqual({
      showOpenThreadTabs: false,
      chatFontSizePx: 15,
    });
    expect(storage.getItem(THREAD_TABS_DEFAULT_RESET_KEY)).toBe("1");
  });

  it("leaves a later opt-in alone", () => {
    const storage = storageWith(JSON.stringify({ showOpenThreadTabs: true }));
    resetThreadTabsDefaultOnce(storage);
    storage.setItem(APP_SETTINGS_STORAGE_KEY, JSON.stringify({ showOpenThreadTabs: true }));
    resetThreadTabsDefaultOnce(storage);
    expect(storage.getItem(APP_SETTINGS_STORAGE_KEY)).toBe(
      JSON.stringify({ showOpenThreadTabs: true }),
    );
  });

  it("marks a fresh profile without writing settings", () => {
    const storage = storageWith();
    resetThreadTabsDefaultOnce(storage);
    expect(storage.getItem(APP_SETTINGS_STORAGE_KEY)).toBeNull();
    expect(storage.getItem(THREAD_TABS_DEFAULT_RESET_KEY)).toBe("1");
  });

  it("leaves a corrupt entry as it is", () => {
    const storage = storageWith("{oops");
    resetThreadTabsDefaultOnce(storage);
    expect(storage.getItem(APP_SETTINGS_STORAGE_KEY)).toBe("{oops");
  });

  it("stays unmarked when the settings write fails", () => {
    const storage = storageWith(JSON.stringify({ showOpenThreadTabs: true }));
    resetThreadTabsDefaultOnce({
      getItem: storage.getItem,
      setItem: () => {
        throw new Error("quota");
      },
    });
    expect(storage.getItem(THREAD_TABS_DEFAULT_RESET_KEY)).toBeNull();
  });
});
