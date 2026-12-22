// FILE: attentionLog.ts
// Purpose: Sends handled alerts to the server's attention log (stats.recordAttention),
//          so the effect of focus features can be measured on the user's own machine.
// Layer: Notification runtime
// Exports: recordAttentionDeliveries

import {
  ATTENTION_MAX_DELIVERIES_PER_REQUEST,
  WS_ATTENTION_LOG_CAPABILITY,
  type AttentionDelivery,
} from "@spacevibe/contracts";

import { readNativeApi, readNativeApiServerCapability } from "../nativeApi";

export function recordAttentionDeliveries(deliveries: readonly AttentionDelivery[]): void {
  if (deliveries.length === 0) return;
  // An older server, reached over remote access, has no log to write to.
  if (!readNativeApiServerCapability(WS_ATTENTION_LOG_CAPABILITY)) return;
  const api = readNativeApi();
  if (!api) return;
  for (let start = 0; start < deliveries.length; start += ATTENTION_MAX_DELIVERIES_PER_REQUEST) {
    const batch = deliveries.slice(start, start + ATTENTION_MAX_DELIVERIES_PER_REQUEST);
    // Best effort: a lost record must never delay or break the alert it describes.
    void api.stats.recordAttention({ deliveries: batch }).catch(() => undefined);
  }
}
