import {
  BROWSER_TOOL_NAMES,
  type ProviderInteractionMode,
  type RuntimeMode,
} from "@spacevibe/contracts";

/** Exact tool names owned by SpaceVibe's capability-gated Computer gateway. */
export const SPACEVIBE_COMPUTER_TOOL_NAMES = [
  "computer_activate_window",
  "computer_click",
  "computer_drag",
  "computer_get_accessibility_tree",
  "computer_get_cursor_position",
  "computer_get_screen_size",
  "computer_get_state",
  "computer_help",
  "computer_inspect",
  "computer_spaces",
  "computer_invoke_menu",
  "computer_kill_app",
  "computer_launch_app",
  "computer_list_apps",
  "computer_list_windows",
  "computer_move_cursor",
  "computer_paste",
  "computer_perform_action",
  "computer_press_key",
  "computer_read_clipboard",
  "computer_run",
  "computer_screenshot",
  "computer_scroll",
  "computer_select_text",
  "computer_set_app_visibility",
  "computer_set_value",
  "computer_set_window_frame",
  "computer_set_window_minimized",
  "computer_type_text",
  "computer_verify_state",
  "computer_wait",
  "computer_write_clipboard",
  "computer_zoom",
  // The cua-driver CDP browser family. Deliberately inside the Computer
  // namespace: these are the same capability (computer:control), the same
  // approval gate, and the same denial-card path as the desktop tools — they
  // merely dispatch over CDP rather than OS events. They must never collide
  // with the integrated `browser_*` surface, which is a different host.
  "computer_browser_state",
  "computer_browser_prepare",
  "computer_browser_navigate",
  "computer_browser_click",
  "computer_browser_type",
  "computer_browser_dialog",
  "computer_browser_upload",
  "computer_browser_download",
  "computer_browser_pointer",
  "computer_browser_press",
] as const;

export type SpaceVibeComputerToolName = (typeof SPACEVIBE_COMPUTER_TOOL_NAMES)[number];

const SPACEVIBE_COMPUTER_TOOL_NAME_SET = new Set<string>(SPACEVIBE_COMPUTER_TOOL_NAMES);

function recordString(value: unknown, key: string): string | undefined {
  if (value === null || typeof value !== "object" || Array.isArray(value)) return undefined;
  const candidate = Reflect.get(value, key);
  return typeof candidate === "string" ? candidate : undefined;
}

/**
 * Accept only the canonical gateway name or the exact provider qualifications
 * used for SpaceVibe's reserved MCP server. A similarly named tool from another
 * MCP server must continue through the provider's ordinary permission policy.
 */
export function canonicalSpaceVibeComputerToolName(
  value: unknown,
): SpaceVibeComputerToolName | undefined {
  if (typeof value !== "string") return undefined;
  const normalized = value.trim().toLowerCase();
  const canonical = normalized.startsWith("mcp__spacevibe__")
    ? normalized.slice("mcp__spacevibe__".length)
    : normalized.startsWith("spacevibe_")
      ? normalized.slice("spacevibe_".length)
      : normalized;
  return SPACEVIBE_COMPUTER_TOOL_NAME_SET.has(canonical)
    ? (canonical as SpaceVibeComputerToolName)
    : undefined;
}

/**
 * Provider callbacks must carry SpaceVibe's namespace themselves. Bare canonical
 * names are safe only after a separate protocol field has proved the server
 * identity (for example Codex's `serverName`).
 */
export function qualifiedSpaceVibeComputerToolName(
  value: unknown,
): SpaceVibeComputerToolName | undefined {
  if (typeof value !== "string") return undefined;
  const normalized = value.trim().toLowerCase();
  if (!normalized.startsWith("mcp__spacevibe__") && !normalized.startsWith("spacevibe_")) {
    return undefined;
  }
  return canonicalSpaceVibeComputerToolName(normalized);
}

/**
 * Namespace-insensitive matcher for Computer calls at the gateway boundary.
 *
 * A session that was never granted computer control must still surface the
 * denial card path when the model reaches for a Computer tool, or the attempt
 * dies as a silent tool error and the user never learns control is off.
 *
 * Gateway transport (all MCP providers): `makeAgentGatewayMcpTransport`
 * (`apps/server/src/agentGateway/mcpTransport.ts`) denies an unknown tool
 * name with `capability_denied` plus the denial hook only when
 * `isComputerToolName` matches. Wired in
 * `apps/server/src/agentGateway/Layers/AgentGateway.ts` as the catalog
 * membership test OR this family matcher, so a prefixed spelling from a
 * session that never saw the catalog —
 * `spacevibe_computer_click`, `mcp__spacevibe__computer_click` — still reaches
 * the denial hook and the card.
 *
 * Pi's native projection adds specialist forwarders only when its leased
 * catalog advertises Computer control. Disabled sessions carry no Computer
 * fallback schemas; stale calls reaching this boundary still receive the same
 * capability denial as other MCP clients.
 *
 * Entirely-unknown names (`computer_future_tool`, another server's
 * `mcp__other__computer_click`) must keep their current behavior — unknown
 * tools stay INVALID_PARAMS and foreign tools keep the provider's ordinary
 * permission policy — so this matcher accepts only exact owned names in any
 * of the three spellings, never prose around them.
 */
export function isSpaceVibeComputerToolFamilyName(value: unknown): boolean {
  return canonicalSpaceVibeComputerToolName(value) !== undefined;
}

function firstRecordString(value: unknown, keys: ReadonlyArray<string>): string | undefined {
  for (const key of keys) {
    const candidate = recordString(value, key);
    if (candidate !== undefined) return candidate;
  }
  return undefined;
}

export function computerToolNameFromProviderPermission(input: {
  readonly name?: unknown;
  readonly title?: unknown;
  readonly rawInput?: unknown;
  readonly metadata?: unknown;
}): SpaceVibeComputerToolName | undefined {
  const explicitName = typeof input.name === "string" ? input.name : undefined;
  if (explicitName !== undefined) return qualifiedSpaceVibeComputerToolName(explicitName);

  const rawToolName = firstRecordString(input.rawInput, ["_toolName", "toolName", "tool_name"]);
  if (rawToolName !== undefined) return qualifiedSpaceVibeComputerToolName(rawToolName);

  const metadataToolName = firstRecordString(input.metadata, [
    "_toolName",
    "toolName",
    "tool_name",
  ]);
  if (metadataToolName !== undefined) return qualifiedSpaceVibeComputerToolName(metadataToolName);

  // The display `title` is provider-composed text, not a tool name — a
  // request that only *renders* as a SpaceVibe computer call names no such tool
  // and must keep the ordinary permission path.
  return undefined;
}

/**
 * The `spacevibe_*` catalog served by SpaceVibe's agent gateway: thread read/write,
 * project agent, automation, diagnostics, and review tools. Kept exact — a
 * look-alike MCP server (`spacevibe_fs`, `spacevibe_tools`) must never inherit the
 * auto-approve path the reserved `spacevibe` server gets.
 */
const SPACEVIBE_GATEWAY_OWNED_TOOL_NAMES = [
  // Thread read tools (threadReadTools.ts)
  "spacevibe_context",
  "spacevibe_capabilities",
  "spacevibe_list_projects",
  "spacevibe_list_threads",
  "spacevibe_read_thread",
  "spacevibe_wait_for_threads",
  // Kanban tools (kanbanTools.ts)
  "spacevibe_read_kanban_board",
  "spacevibe_read_kanban_card",
  "spacevibe_create_kanban_task",
  "spacevibe_create_kanban_draft",
  "spacevibe_move_kanban_card",
  "spacevibe_update_kanban_card",
  "spacevibe_set_kanban_goal",
  "spacevibe_delete_kanban_card",
  // To-do tools (todoTools.ts)
  "spacevibe_create_todo",
  "spacevibe_list_todos",
  "spacevibe_update_todo",
  // Inline visuals (inlineVisualTools.ts; available in Stable and Beta)
  "spacevibe_show_visual",
  // Canvas (canvasLibraryTools.ts; Stable and Beta with SpaceVibe Pro)
  "spacevibe_canvas_guide",
  "spacevibe_list_canvases",
  "spacevibe_create_canvas",
  "spacevibe_open_canvas",
  "spacevibe_read_canvas",
  "spacevibe_create_canvas_folder",
  "spacevibe_update_canvas",
  "spacevibe_duplicate_canvas",
  "spacevibe_update_canvas_pages",
  "spacevibe_put_canvas_view",
  "spacevibe_read_design_layers",
  "spacevibe_find_design_layers",
  "spacevibe_read_design_code",
  "spacevibe_read_design_styles",
  "spacevibe_read_canvas_selection",
  "spacevibe_edit_design_layers",
  "spacevibe_update_canvas_layout",
  "spacevibe_screenshot_canvas",
  "spacevibe_add_canvas_font",
  "spacevibe_import_canvas_asset",
  "spacevibe_list_canvas_comments",
  "spacevibe_reply_canvas_comment",
  // Turn plan (turnPlanTools.ts; Claude sessions only)
  "spacevibe_update_plan",
  // Thread write tools (Layers/AgentGateway.ts)
  "spacevibe_create_threads",
  "spacevibe_create_thread",
  "spacevibe_send_message",
  "spacevibe_interrupt_thread",
  "spacevibe_set_thread_title",
  "spacevibe_set_thread_pull_request",
  "spacevibe_unlink_thread_pull_request",
  "spacevibe_set_thread_archived",
  "spacevibe_set_thread_goal",
  // Thread diagnostics (threadDiagnosticTools.ts)
  "spacevibe_read_thread_activity",
  "spacevibe_diagnose_thread",
  "spacevibe_read_thread_events",
  "spacevibe_read_thread_runtime_events",
  // Automations (automationTools.ts)
  "spacevibe_create_automation",
  "spacevibe_list_automations",
  "spacevibe_view_automation",
  "spacevibe_update_automation",
  "spacevibe_update_automation_memory",
  "spacevibe_cancel_automation",
  "spacevibe_report_automation_result",
  // Project agent tools (projectAgentTools.ts)
  "spacevibe_project_context",
  "spacevibe_project_forget",
  "spacevibe_project_get_overview",
  "spacevibe_project_library_add",
  "spacevibe_project_library_list",
  "spacevibe_project_link_repository",
  "spacevibe_project_list_tasks",
  "spacevibe_project_list_threads",
  "spacevibe_project_read_document",
  "spacevibe_project_remember",
  "spacevibe_project_report_result",
  "spacevibe_project_write_document",
  // Browser review tool (browserTools.ts)
  "spacevibe_e2e_review",
  // Capability-gated device tools (deviceTools.ts — not in contracts)
  "device_boot",
  "device_configure",
  "device_describe_ui",
  "device_install",
  "device_launch",
  "device_list",
  "device_logs",
  "device_open_url",
  "device_press_button",
  "device_screenshot",
  "device_scroll_to_element",
  "device_swipe",
  "device_tap",
  "device_type",
  "device_wait",
] as const;

/** Every tool name the agent gateway serves, from the shared catalogs. */
const SPACEVIBE_GATEWAY_TOOL_NAME_SET: ReadonlySet<string> = new Set<string>([
  ...SPACEVIBE_GATEWAY_OWNED_TOOL_NAMES,
  ...SPACEVIBE_COMPUTER_TOOL_NAMES,
  ...BROWSER_TOOL_NAMES,
]);

const SPACEVIBE_MCP_QUALIFIED_PREFIX = "mcp__spacevibe__";
const SPACEVIBE_MCP_SERVER_PREFIX = "spacevibe_";

/**
 * Any tool SpaceVibe's agent gateway serves under its reserved MCP server name —
 * the whole gateway catalog (thread, project, automation, diagnostics,
 * computer, browser, device). The session token is what authorizes each call
 * server-side, so providers that were granted the gateway may let these names
 * skip their own interactive permission prompt when the start input opts in
 * (`ProviderSessionStartInput.autoApproveSpaceVibeTools`).
 *
 * Providers report MCP calls two ways, and both must pin the server identity:
 * Claude-style `mcp__spacevibe__<tool>` matches on the exact `mcp__spacevibe__`
 * prefix (a `spacevibe_fs` server produces `mcp__spacevibe_fs__*`, which fails it);
 * `<server>_<tool>` reports like OpenCode's `spacevibe_computer_click` match only
 * when the name — or the part after the `spacevibe_` server prefix — is in the
 * served catalog. A bare `spacevibe_*` catalog name (`spacevibe_list_threads`) also
 * matches because the name itself carries the namespace; capability families
 * (`computer_*`, `browser_*`, `device_*`) must arrive server-qualified.
 * Everything else keeps the ordinary permission path.
 */
export function isSpaceVibeGatewayToolName(value: unknown): boolean {
  if (typeof value !== "string") return false;
  const normalized = value.trim().toLowerCase();
  if (normalized.startsWith(SPACEVIBE_MCP_QUALIFIED_PREFIX)) {
    // The `mcp__spacevibe__` prefix pins the server, not the tool — only a real
    // catalog name after the prefix may take the auto-approve path, so a
    // look-alike tool name on the same server cannot ride it.
    return SPACEVIBE_GATEWAY_TOOL_NAME_SET.has(
      normalized.slice(SPACEVIBE_MCP_QUALIFIED_PREFIX.length),
    );
  }
  if (SPACEVIBE_GATEWAY_TOOL_NAME_SET.has(normalized)) {
    return normalized.startsWith(SPACEVIBE_MCP_SERVER_PREFIX);
  }
  return (
    normalized.startsWith(SPACEVIBE_MCP_SERVER_PREFIX) &&
    SPACEVIBE_GATEWAY_TOOL_NAME_SET.has(normalized.slice(SPACEVIBE_MCP_SERVER_PREFIX.length))
  );
}

/**
 * Namespace-insensitive matcher across the fields a provider permission
 * prompt may report a tool name through — the direct name, or a tool-name
 * field nested in raw input / metadata the way some adapters deliver MCP
 * calls. The display `title` is deliberately not consulted: it is
 * presentational text the provider composes, so it can look like a gateway
 * name without one ever being called.
 */
export function isSpaceVibeGatewayToolCall(input: {
  readonly name?: unknown;
  // Accepted for call-site shape compatibility but never consulted.
  readonly title?: unknown;
  readonly rawInput?: unknown;
  readonly metadata?: unknown;
}): boolean {
  const explicitName = typeof input.name === "string" ? input.name : undefined;
  if (explicitName !== undefined) return isSpaceVibeGatewayToolName(explicitName);

  const rawToolName = firstRecordString(input.rawInput, ["_toolName", "toolName", "tool_name"]);
  if (rawToolName !== undefined) return isSpaceVibeGatewayToolName(rawToolName);

  const metadataToolName = firstRecordString(input.metadata, [
    "_toolName",
    "toolName",
    "tool_name",
  ]);
  if (metadataToolName !== undefined) return isSpaceVibeGatewayToolName(metadataToolName);

  return false;
}

/**
 * Provider permission prompts are redundant for an active SpaceVibe Computer
 * capability: the gateway performs the authoritative task-scoped approval.
 * Plan mode and requests outside an active turn remain fail-closed.
 */
export function shouldAllowSpaceVibeComputerProviderTool(input: {
  readonly computerControlEnabled: boolean;
  readonly activeTurn: boolean;
  readonly interactionMode: ProviderInteractionMode | undefined;
  readonly runtimeMode: RuntimeMode;
  readonly permission: Parameters<typeof computerToolNameFromProviderPermission>[0];
}): boolean {
  return (
    input.computerControlEnabled &&
    input.activeTurn &&
    input.runtimeMode === "approval-required" &&
    input.interactionMode === "default" &&
    computerToolNameFromProviderPermission(input.permission) !== undefined
  );
}
