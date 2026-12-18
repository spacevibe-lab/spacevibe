import { ThreadId } from "@spacevibe/contracts";
import { describe, expect, it } from "vitest";

import { decideAttentionDelivery, type AttentionContext } from "./attentionPolicy.logic";

const OPEN_THREAD = ThreadId.makeUnsafe("thread-open");
const OTHER_THREAD = ThreadId.makeUnsafe("thread-other");

const context = (overrides: Partial<AttentionContext> = {}): AttentionContext => ({
  toastsEnabled: true,
  systemNotificationsEnabled: true,
  windowForeground: true,
  visibleThreadIds: new Set([OPEN_THREAD]),
  ...overrides,
});

describe("decideAttentionDelivery", () => {
  it("classifies each alert kind by urgency and tones its toast", () => {
    const cases = [
      ["thread-completed", "result", "success"],
      ["terminal-completed", "result", "success"],
      ["thread-input-needed", "blocked", "warning"],
      ["terminal-attention", "blocked", "warning"],
      ["snooze-reminder", "reminder", "success"],
    ] as const;
    for (const [kind, urgency, toast] of cases) {
      expect(decideAttentionDelivery({ kind, threadId: OTHER_THREAD }, context())).toEqual({
        urgency,
        toast,
        system: false,
      });
    }
  });

  it("keeps toasts off the thread the user is looking at, except reminders", () => {
    expect(
      decideAttentionDelivery({ kind: "thread-completed", threadId: OPEN_THREAD }, context()).toast,
    ).toBeNull();
    expect(
      decideAttentionDelivery({ kind: "thread-input-needed", threadId: OPEN_THREAD }, context())
        .toast,
    ).toBeNull();
    expect(
      decideAttentionDelivery({ kind: "snooze-reminder", threadId: OPEN_THREAD }, context()).toast,
    ).toBe("success");
  });

  it("shows no toast when toasts are off", () => {
    for (const kind of ["thread-completed", "thread-input-needed", "snooze-reminder"] as const) {
      expect(
        decideAttentionDelivery({ kind, threadId: OTHER_THREAD }, context({ toastsEnabled: false }))
          .toast,
      ).toBeNull();
    }
  });

  it("tries a system notification only while the window is in the background", () => {
    const alert = { kind: "thread-input-needed", threadId: OTHER_THREAD } as const;
    expect(decideAttentionDelivery(alert, context({ windowForeground: false })).system).toBe(true);
    expect(decideAttentionDelivery(alert, context({ windowForeground: true })).system).toBe(false);
    expect(
      decideAttentionDelivery(
        alert,
        context({ windowForeground: false, systemNotificationsEnabled: false }),
      ).system,
    ).toBe(false);
  });
});
