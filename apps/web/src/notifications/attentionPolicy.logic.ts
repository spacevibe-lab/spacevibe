// FILE: attentionPolicy.logic.ts
// Purpose: The one decision behind every alert SpaceVibe raises: given how urgent an
//          event is and where the user is, which channels it reaches. Focus features
//          (PRODUCT.md "Interrupt on purpose") change this policy, not the callers.
// Layer: Notification logic
// Exports: AttentionAlert, AttentionContext, AttentionDecision, decideAttentionDelivery

import {
  ATTENTION_EVENT_URGENCY,
  type AttentionEventKind,
  type AttentionUrgency,
} from "@spacevibe/contracts";

import type { Thread } from "../types";
import {
  shouldAttemptSystemTaskNotification,
  shouldShowThreadNotificationToast,
} from "./taskCompletion.logic";

export interface AttentionAlert {
  kind: AttentionEventKind;
  threadId: Thread["id"];
}

export interface AttentionContext {
  toastsEnabled: boolean;
  systemNotificationsEnabled: boolean;
  windowForeground: boolean;
  visibleThreadIds: ReadonlySet<Thread["id"]>;
}

export interface AttentionDecision {
  urgency: AttentionUrgency;
  /** The toast tone, or null when no toast is shown. */
  toast: "success" | "warning" | null;
  /** Whether to try a system notification; the app or OS may still suppress it. */
  system: boolean;
}

export function decideAttentionDelivery(
  alert: AttentionAlert,
  context: AttentionContext,
): AttentionDecision {
  const urgency = ATTENTION_EVENT_URGENCY[alert.kind];
  // A reminder is one the user set, so it toasts even over the thread it is about.
  const toast =
    context.toastsEnabled &&
    (urgency === "reminder" ||
      shouldShowThreadNotificationToast({
        threadId: alert.threadId,
        visibleThreadIds: context.visibleThreadIds,
      }));
  return {
    urgency,
    toast: toast ? (urgency === "blocked" ? "warning" : "success") : null,
    system: shouldAttemptSystemTaskNotification({
      enabled: context.systemNotificationsEnabled,
      isWindowForeground: context.windowForeground,
    }),
  };
}
