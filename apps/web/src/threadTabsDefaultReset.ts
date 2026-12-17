// FILE: threadTabsDefaultReset.ts
// Purpose: Turns the open-thread tabs off once for profiles that stored the old on default.
// Settings are persisted as a whole object, so a stored `true` does not prove anyone chose it.
import { APP_SETTINGS_STORAGE_KEY } from "./appSettingsStorage";

export const THREAD_TABS_DEFAULT_RESET_KEY = "spacevibe:thread-tabs-default-off:v1";

/** Run before the first settings read. A fresh profile is marked too, so a later opt-in stays. */
export function resetThreadTabsDefaultOnce(storage: Pick<Storage, "getItem" | "setItem">): void {
  try {
    if (storage.getItem(THREAD_TABS_DEFAULT_RESET_KEY) === "1") return;
    const raw = storage.getItem(APP_SETTINGS_STORAGE_KEY);
    const stored: unknown = raw ? parseJson(raw) : null;
    if (
      typeof stored === "object" &&
      stored !== null &&
      "showOpenThreadTabs" in stored &&
      stored.showOpenThreadTabs === true
    ) {
      storage.setItem(
        APP_SETTINGS_STORAGE_KEY,
        JSON.stringify({ ...stored, showOpenThreadTabs: false }),
      );
    }
    storage.setItem(THREAD_TABS_DEFAULT_RESET_KEY, "1");
  } catch {
    // Storage is unavailable or full: leave it unmarked and try again on the next launch.
  }
}

function parseJson(raw: string): unknown {
  try {
    return JSON.parse(raw);
  } catch {
    // A corrupt entry already falls back to the defaults, which have the tabs off.
    return null;
  }
}
