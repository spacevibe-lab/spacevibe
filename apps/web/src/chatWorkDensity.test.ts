import { Schema } from "effect";
import { describe, expect, it } from "vitest";

import { AppSettingsSchema, DEFAULT_CHAT_WORK_DENSITY } from "./appSettings";
import { isChatOutcomeFirstEnabled } from "./featureFlags";

describe("chat work density setting", () => {
  it("defaults to Compact", () => {
    expect(DEFAULT_CHAT_WORK_DENSITY).toBe("compact");
    expect(Schema.decodeSync(AppSettingsSchema)({}).chatWorkDensity).toBe("compact");
  });

  it("keeps a stored level", () => {
    for (const level of ["compact", "thinking", "full"] as const) {
      expect(
        Schema.decodeUnknownSync(AppSettingsSchema)({ chatWorkDensity: level }).chatWorkDensity,
      ).toBe(level);
    }
  });
});

describe("outcome-first dev switch", () => {
  it("is off outside dev builds whatever the stored flag says", () => {
    expect(isChatOutcomeFirstEnabled({ "chat-outcome-first": true }, false)).toBe(false);
    expect(isChatOutcomeFirstEnabled({ "chat-outcome-first": false }, true)).toBe(false);
    expect(isChatOutcomeFirstEnabled({ "chat-outcome-first": true }, true)).toBe(true);
  });
});
