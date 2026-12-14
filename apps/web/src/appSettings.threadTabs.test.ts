import { Schema } from "effect";
import { afterEach, describe, expect, it, vi } from "vitest";

import { AppSettingsSchema } from "./appSettings";

const FEATURE_FLAG_STORAGE_KEY = "spacevibe:feature-flags";

function stubFlags(flags: Record<string, boolean>) {
  const values = new Map<string, string>([[FEATURE_FLAG_STORAGE_KEY, JSON.stringify(flags)]]);
  vi.stubGlobal("window", {
    localStorage: {
      getItem: (key: string) => values.get(key) ?? null,
      setItem: (key: string, value: string) => values.set(key, value),
      removeItem: (key: string) => values.delete(key),
    },
  });
}

describe("open-thread tabs default", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("stays on while the workspace top bar switch is off", () => {
    stubFlags({ "workspace-top-bar": false });
    expect(Schema.decodeSync(AppSettingsSchema)({}).showOpenThreadTabs).toBe(true);
  });

  it("turns off for a fresh profile under the workspace top bar switch", () => {
    stubFlags({ "workspace-top-bar": true });
    expect(Schema.decodeSync(AppSettingsSchema)({}).showOpenThreadTabs).toBe(false);
  });

  it("keeps a stored value either way", () => {
    stubFlags({ "workspace-top-bar": true });
    expect(
      Schema.decodeUnknownSync(AppSettingsSchema)({ showOpenThreadTabs: true }).showOpenThreadTabs,
    ).toBe(true);
    stubFlags({ "workspace-top-bar": false });
    expect(
      Schema.decodeUnknownSync(AppSettingsSchema)({ showOpenThreadTabs: false }).showOpenThreadTabs,
    ).toBe(false);
  });
});
