import {
  type RuntimeEventRawSource,
  RuntimeItemId,
  type CanonicalRequestType,
  type EventId,
  type ProviderApprovalDecision,
  type ProviderKind,
  type ProviderRuntimeEvent,
  type RuntimeMode,
  type RuntimeContentStreamKind,
  type RuntimeRequestId,
  type ThreadTokenUsageSnapshot,
  type ThreadId,
  type TurnId,
} from "@spacevibe/contracts";

import { approvalRequestKindFromRequestType } from "@spacevibe/shared/threadSummary";

import {
  type AcpPermissionOptionLike,
  canonicalItemTypeFromAcpToolKind,
  isAcpSessionApprovalAvailable,
} from "./AcpAdapterSupport.ts";
import type { AcpPermissionRequest, AcpPlanUpdate, AcpToolCallState } from "./AcpRuntimeModel.ts";

type AcpTextStreamKind = Extract<RuntimeContentStreamKind, "assistant_text" | "reasoning_text">;

type AcpAdapterRawSource = Extract<
  RuntimeEventRawSource,
  "acp.jsonrpc" | `acp.${string}.extension`
>;

interface AcpEventStamp {
  readonly eventId: EventId;
  readonly createdAt: string;
}

export function stampAcpRuntimeEventLifecycleGeneration(
  event: ProviderRuntimeEvent,
  lifecycleGeneration: string | undefined,
): ProviderRuntimeEvent {
  return lifecycleGeneration === undefined ? event : { ...event, lifecycleGeneration };
}

type AcpCanonicalRequestType = Extract<
  CanonicalRequestType,
  "exec_command_approval" | "file_read_approval" | "file_change_approval" | "tool_approval"
>;

export function canonicalRequestTypeFromAcpKind(kind: string | "unknown"): AcpCanonicalRequestType {
  switch (kind) {
    case "execute":
      return "exec_command_approval";
    case "read":
      return "file_read_approval";
    case "edit":
    case "delete":
    case "move":
      return "file_change_approval";
    default:
      // ACP tool kinds also include search/fetch/think/other, and permission
      // requests for them still need an answer. "unknown" maps to no request
      // kind, so the approval never renders and the turn hangs — treat the
      // remainder as generic tool approvals.
      return "tool_approval";
  }
}

function runtimeItemStatusFromAcpToolStatus(
  status: AcpToolCallState["status"],
): "inProgress" | "completed" | "failed" | undefined {
  switch (status) {
    case "pending":
    case "inProgress":
      return "inProgress";
    case "completed":
      return "completed";
    case "failed":
      return "failed";
    default:
      return undefined;
  }
}

function runtimeItemLifecycleFromAcpToolStatus(
  status: AcpToolCallState["status"],
): "item.started" | "item.updated" | "item.completed" {
  switch (status) {
    case "pending":
      return "item.started";
    case "completed":
    case "failed":
      return "item.completed";
    default:
      return "item.updated";
  }
}

export function makeAcpRequestOpenedEvent(input: {
  readonly stamp: AcpEventStamp;
  readonly provider: ProviderKind;
  readonly threadId: ThreadId;
  readonly turnId: TurnId | undefined;
  readonly providerRefs?: ProviderRuntimeEvent["providerRefs"];
  readonly requestId: RuntimeRequestId;
  readonly permissionRequest: AcpPermissionRequest;
  readonly detail: string;
  /** The tracked tool call's command, when it knows more than the permission request. */
  readonly command?: string | undefined;
  readonly runtimeMode: RuntimeMode;
  readonly options: ReadonlyArray<AcpPermissionOptionLike>;
  /** The adapter remembers a session grant itself, whatever options the agent offers. */
  readonly adapterRemembersGrant?: boolean;
  readonly args: Record<string, unknown>;
  readonly source: AcpAdapterRawSource;
  readonly method: string;
  readonly rawPayload: unknown;
}): ProviderRuntimeEvent {
  const requestType = canonicalRequestTypeFromAcpKind(input.permissionRequest.kind);
  const command = input.command ?? input.permissionRequest.toolCall?.command;
  const sessionApprovalAvailable =
    input.adapterRemembersGrant === true ||
    isAcpSessionApprovalAvailable({
      runtimeMode: input.runtimeMode,
      requestKind: approvalRequestKindFromRequestType(requestType) ?? undefined,
      options: input.options,
    });
  return {
    type: "request.opened",
    ...input.stamp,
    provider: input.provider,
    threadId: input.threadId,
    turnId: input.turnId,
    ...(input.providerRefs ? { providerRefs: input.providerRefs } : {}),
    requestId: input.requestId,
    payload: {
      requestType,
      detail: input.detail,
      // A kind-less request can still be a terminal call. On a kind the agent calls "other",
      // `command` may be just one parameter of a tool.
      ...(command &&
      (requestType === "exec_command_approval" || input.permissionRequest.kind === "unknown")
        ? { command }
        : {}),
      args: sessionApprovalAvailable
        ? input.args
        : { ...input.args, sessionApprovalAvailable: false },
    },
    raw: {
      source: input.source,
      method: input.method,
      payload: input.rawPayload,
    },
  };
}

export function makeAcpRequestResolvedEvent(input: {
  readonly stamp: AcpEventStamp;
  readonly provider: ProviderKind;
  readonly threadId: ThreadId;
  readonly turnId: TurnId | undefined;
  readonly providerRefs?: ProviderRuntimeEvent["providerRefs"];
  readonly requestId: RuntimeRequestId;
  readonly permissionRequest: AcpPermissionRequest;
  readonly decision: ProviderApprovalDecision;
}): ProviderRuntimeEvent {
  return {
    type: "request.resolved",
    ...input.stamp,
    provider: input.provider,
    threadId: input.threadId,
    turnId: input.turnId,
    ...(input.providerRefs ? { providerRefs: input.providerRefs } : {}),
    requestId: input.requestId,
    payload: {
      requestType: canonicalRequestTypeFromAcpKind(input.permissionRequest.kind),
      decision: input.decision,
    },
  };
}

export function makeAcpPlanUpdatedEvent(input: {
  readonly stamp: AcpEventStamp;
  readonly provider: ProviderKind;
  readonly threadId: ThreadId;
  readonly turnId: TurnId | undefined;
  readonly payload: AcpPlanUpdate;
  readonly source: AcpAdapterRawSource;
  readonly method: string;
  readonly rawPayload: unknown;
}): ProviderRuntimeEvent {
  return {
    type: "turn.tasks.updated",
    ...input.stamp,
    provider: input.provider,
    threadId: input.threadId,
    turnId: input.turnId,
    payload: {
      ...(input.payload.explanation !== undefined
        ? { explanation: input.payload.explanation }
        : {}),
      tasks: input.payload.plan.map((task) => ({
        task: task.step,
        status: task.status,
      })),
    },
    raw: {
      source: input.source,
      method: input.method,
      payload: input.rawPayload,
    },
  };
}

export function makeAcpToolCallEvent(input: {
  readonly stamp: AcpEventStamp;
  readonly provider: ProviderKind;
  readonly threadId: ThreadId;
  readonly turnId: TurnId | undefined;
  readonly toolCall: AcpToolCallState;
  readonly providerRefs?: ProviderRuntimeEvent["providerRefs"];
  readonly rawPayload: unknown;
}): ProviderRuntimeEvent {
  const runtimeStatus = runtimeItemStatusFromAcpToolStatus(input.toolCall.status);
  return {
    type: runtimeItemLifecycleFromAcpToolStatus(input.toolCall.status),
    ...input.stamp,
    provider: input.provider,
    threadId: input.threadId,
    turnId: input.turnId,
    itemId: RuntimeItemId.makeUnsafe(input.toolCall.toolCallId),
    ...(input.providerRefs ? { providerRefs: input.providerRefs } : {}),
    payload: {
      itemType: canonicalItemTypeFromAcpToolKind(input.toolCall.kind),
      ...(runtimeStatus ? { status: runtimeStatus } : {}),
      ...(input.toolCall.title ? { title: input.toolCall.title } : {}),
      ...(input.toolCall.detail ? { detail: input.toolCall.detail } : {}),
      ...(Object.keys(input.toolCall.data).length > 0 ? { data: input.toolCall.data } : {}),
    },
    raw: {
      source: "acp.jsonrpc",
      method: "session/update",
      payload: input.rawPayload,
    },
  };
}

export function makeAcpAssistantItemEvent(input: {
  readonly stamp: AcpEventStamp;
  readonly provider: ProviderKind;
  readonly threadId: ThreadId;
  readonly turnId: TurnId | undefined;
  readonly itemId: string;
  readonly lifecycle: "item.started" | "item.completed";
  readonly providerRefs?: ProviderRuntimeEvent["providerRefs"];
}): ProviderRuntimeEvent {
  return {
    type: input.lifecycle,
    ...input.stamp,
    provider: input.provider,
    threadId: input.threadId,
    turnId: input.turnId,
    itemId: RuntimeItemId.makeUnsafe(input.itemId),
    ...(input.providerRefs ? { providerRefs: input.providerRefs } : {}),
    payload: {
      itemType: "assistant_message",
      status: input.lifecycle === "item.completed" ? "completed" : "inProgress",
    },
  };
}

export function makeAcpContentDeltaEvent(input: {
  readonly stamp: AcpEventStamp;
  readonly provider: ProviderKind;
  readonly threadId: ThreadId;
  readonly turnId: TurnId | undefined;
  readonly itemId?: string;
  readonly text: string;
  readonly streamKind?: AcpTextStreamKind;
  readonly providerRefs?: ProviderRuntimeEvent["providerRefs"];
  readonly rawPayload: unknown;
}): ProviderRuntimeEvent {
  return {
    type: "content.delta",
    ...input.stamp,
    provider: input.provider,
    threadId: input.threadId,
    turnId: input.turnId,
    ...(input.itemId ? { itemId: RuntimeItemId.makeUnsafe(input.itemId) } : {}),
    ...(input.providerRefs ? { providerRefs: input.providerRefs } : {}),
    payload: {
      streamKind: input.streamKind ?? "assistant_text",
      delta: input.text,
    },
    raw: {
      source: "acp.jsonrpc",
      method: "session/update",
      payload: input.rawPayload,
    },
  };
}

export function makeAcpTokenUsageEvent(input: {
  readonly stamp: AcpEventStamp;
  readonly provider: ProviderKind;
  readonly threadId: ThreadId;
  readonly turnId: TurnId | undefined;
  readonly providerRefs?: ProviderRuntimeEvent["providerRefs"];
  readonly usage: ThreadTokenUsageSnapshot;
  readonly method?: string;
  readonly rawPayload: unknown;
}): ProviderRuntimeEvent {
  return {
    type: "thread.token-usage.updated",
    ...input.stamp,
    provider: input.provider,
    threadId: input.threadId,
    turnId: input.turnId,
    ...(input.providerRefs ? { providerRefs: input.providerRefs } : {}),
    payload: {
      usage: input.usage,
    },
    raw: {
      source: "acp.jsonrpc",
      method: input.method ?? "session/update",
      payload: input.rawPayload,
    },
  };
}
