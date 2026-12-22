import {
  ATTENTION_MAX_DELIVERIES_PER_REQUEST,
  WS_ATTENTION_LOG_CAPABILITY,
  type AttentionDelivery,
} from "@spacevibe/contracts";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const nativeApi = vi.hoisted(() => ({
  recordAttention: vi.fn(),
  capabilities: new Set<string>(),
}));

vi.mock("../nativeApi", () => ({
  readNativeApi: () => ({ stats: { recordAttention: nativeApi.recordAttention } }),
  readNativeApiServerCapability: (capability: string) => nativeApi.capabilities.has(capability),
}));

import { recordAttentionDeliveries } from "./attentionLog";

const delivery: AttentionDelivery = {
  kind: "thread-completed",
  eventKey: "thread-app:turn-1",
  deliveredAt: "2026-12-18T09:00:00.000Z",
  projectId: "project-app",
  toast: true,
  system: false,
  windowForeground: true,
};

describe("recordAttentionDeliveries", () => {
  beforeEach(() => {
    nativeApi.recordAttention.mockReset();
    nativeApi.recordAttention.mockResolvedValue(undefined);
    nativeApi.capabilities.clear();
    nativeApi.capabilities.add(WS_ATTENTION_LOG_CAPABILITY);
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("sends nothing to a server without the attention log", () => {
    nativeApi.capabilities.clear();
    recordAttentionDeliveries([delivery]);
    expect(nativeApi.recordAttention).not.toHaveBeenCalled();
  });

  it("sends nothing when there is nothing to record", () => {
    recordAttentionDeliveries([]);
    expect(nativeApi.recordAttention).not.toHaveBeenCalled();
  });

  it("splits a burst into requests the server accepts", () => {
    const burst = Array.from({ length: ATTENTION_MAX_DELIVERIES_PER_REQUEST + 1 }, () => delivery);
    recordAttentionDeliveries(burst);
    expect(nativeApi.recordAttention).toHaveBeenCalledTimes(2);
    expect(nativeApi.recordAttention.mock.calls[0]?.[0].deliveries).toHaveLength(
      ATTENTION_MAX_DELIVERIES_PER_REQUEST,
    );
    expect(nativeApi.recordAttention.mock.calls[1]?.[0].deliveries).toHaveLength(1);
  });

  it("swallows a failed request so the alert is unaffected", async () => {
    nativeApi.recordAttention.mockRejectedValue(new Error("offline"));
    expect(() => recordAttentionDeliveries([delivery])).not.toThrow();
    await Promise.resolve();
  });
});
