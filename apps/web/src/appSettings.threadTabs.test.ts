import { Schema } from "effect";
import { describe, expect, it } from "vitest";

import { AppSettingsSchema } from "./appSettings";

describe("open-thread tabs default", () => {
  it("is off for a fresh profile", () => {
    expect(Schema.decodeSync(AppSettingsSchema)({}).showOpenThreadTabs).toBe(false);
  });

  it("keeps a stored value either way", () => {
    expect(
      Schema.decodeUnknownSync(AppSettingsSchema)({ showOpenThreadTabs: true }).showOpenThreadTabs,
    ).toBe(true);
    expect(
      Schema.decodeUnknownSync(AppSettingsSchema)({ showOpenThreadTabs: false }).showOpenThreadTabs,
    ).toBe(false);
  });
});
