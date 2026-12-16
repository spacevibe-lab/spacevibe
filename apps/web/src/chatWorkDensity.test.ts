import { Schema } from "effect";
import { describe, expect, it } from "vitest";

import { AppSettingsSchema, DEFAULT_CHAT_WORK_DENSITY } from "./appSettings";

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
