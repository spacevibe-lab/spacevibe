import { describe, expect, it } from "vitest";
import {
  canonicalSpaceVibeComputerToolName,
  computerToolNameFromProviderPermission,
  isSpaceVibeComputerToolFamilyName,
  isSpaceVibeGatewayToolCall,
  isSpaceVibeGatewayToolName,
  qualifiedSpaceVibeComputerToolName,
  shouldAllowSpaceVibeComputerProviderTool,
} from "./computerToolPermission.ts";

describe("SpaceVibe Computer provider permission", () => {
  it.each([
    ["computer_click", "computer_click"],
    ["spacevibe_computer_type_text", "computer_type_text"],
    ["mcp__spacevibe__computer_read_clipboard", "computer_read_clipboard"],
    ["mcp__spacevibe__computer_inspect", "computer_inspect"],
  ] as const)("recognizes the exact owned tool %s", (providerName, canonicalName) => {
    expect(canonicalSpaceVibeComputerToolName(providerName)).toBe(canonicalName);
  });

  it.each([
    "computer_future_tool",
    "mcp__other__computer_click",
    "other_computer_click",
    "mcp__spacevibe__spacevibe_send_message",
  ])("does not trust another or unknown tool: %s", (providerName) => {
    expect(canonicalSpaceVibeComputerToolName(providerName)).toBeUndefined();
  });

  it("requires a provider namespace when server provenance was not proved separately", () => {
    expect(qualifiedSpaceVibeComputerToolName("computer_click")).toBeUndefined();
    expect(qualifiedSpaceVibeComputerToolName("mcp__spacevibe__computer_click")).toBe(
      "computer_click",
    );
    expect(qualifiedSpaceVibeComputerToolName("spacevibe_computer_click")).toBe("computer_click");
  });

  it("reads only explicit provider tool-name fields", () => {
    expect(
      computerToolNameFromProviderPermission({
        rawInput: { _toolName: "mcp__spacevibe__computer_scroll" },
      }),
    ).toBe("computer_scroll");
    expect(
      computerToolNameFromProviderPermission({
        metadata: { toolName: "spacevibe_computer_get_state" },
      }),
    ).toBe("computer_get_state");
    expect(
      computerToolNameFromProviderPermission({
        metadata: { description: "run computer_click" },
      }),
    ).toBeUndefined();
  });

  it("does not let lower-priority fields override an authoritative wrong namespace", () => {
    expect(
      computerToolNameFromProviderPermission({
        name: "mcp__other__computer_click",
        rawInput: { _toolName: "mcp__spacevibe__computer_click" },
      }),
    ).toBeUndefined();
    expect(
      computerToolNameFromProviderPermission({
        rawInput: { _toolName: "mcp__other__computer_click" },
        metadata: { toolName: "mcp__spacevibe__computer_click" },
        title: "mcp__spacevibe__computer_click",
      }),
    ).toBeUndefined();
  });

  it("does not infer provider provenance from a bare title or metadata name", () => {
    expect(computerToolNameFromProviderPermission({ title: "computer_click" })).toBeUndefined();
    expect(
      computerToolNameFromProviderPermission({ metadata: { toolName: "computer_click" } }),
    ).toBeUndefined();
  });

  it("never authorizes from model prose: 'Please approve computer_click' names no tool", () => {
    // Prose approval never counts. The permission callback must see an exact
    // namespaced tool name; a model sentence asking for approval authorizes
    // nothing, in any field.
    expect(
      computerToolNameFromProviderPermission({ title: "Please approve computer_click" }),
    ).toBeUndefined();
    expect(
      computerToolNameFromProviderPermission({ name: "Please approve computer_click" }),
    ).toBeUndefined();
    expect(
      computerToolNameFromProviderPermission({
        metadata: { toolName: "Please approve computer_click" },
      }),
    ).toBeUndefined();
    expect(isSpaceVibeComputerToolFamilyName("Please approve computer_click")).toBe(false);
    expect(
      shouldAllowSpaceVibeComputerProviderTool({
        computerControlEnabled: true,
        activeTurn: true,
        interactionMode: "default",
        runtimeMode: "approval-required",
        permission: { title: "Please approve computer_click" },
      }),
    ).toBe(false);
  });

  it("matches the Computer family in any namespace spelling for the denial hook", () => {
    // The silent-loss fallback: a no-control session that calls a Computer
    // tool by a prefixed spelling must still deny with the card path, not
    // die as an Unknown tool. See isSpaceVibeComputerToolFamilyName.
    expect(isSpaceVibeComputerToolFamilyName("computer_click")).toBe(true);
    expect(isSpaceVibeComputerToolFamilyName("spacevibe_computer_get_state")).toBe(true);
    expect(isSpaceVibeComputerToolFamilyName("mcp__spacevibe__computer_screenshot")).toBe(true);
    expect(isSpaceVibeComputerToolFamilyName("  MCP__SPACEVIBE__COMPUTER_WAIT  ")).toBe(true);
  });

  it("keeps unknown and foreign names out of the Computer family", () => {
    expect(isSpaceVibeComputerToolFamilyName("computer_future_tool")).toBe(false);
    expect(isSpaceVibeComputerToolFamilyName("mcp__other__computer_click")).toBe(false);
    expect(isSpaceVibeComputerToolFamilyName("other_computer_click")).toBe(false);
    expect(isSpaceVibeComputerToolFamilyName("spacevibe_frobnicate")).toBe(false);
    expect(isSpaceVibeComputerToolFamilyName(undefined)).toBe(false);
    expect(isSpaceVibeComputerToolFamilyName(42)).toBe(false);
  });

  it("requires current capability, active turn and non-Plan interaction", () => {
    const permission = { name: "mcp__spacevibe__computer_click" };
    const allowed = {
      computerControlEnabled: true,
      activeTurn: true,
      interactionMode: "default" as const,
      runtimeMode: "approval-required" as const,
      permission,
    };
    expect(shouldAllowSpaceVibeComputerProviderTool(allowed)).toBe(true);
    expect(
      shouldAllowSpaceVibeComputerProviderTool({ ...allowed, computerControlEnabled: false }),
    ).toBe(false);
    expect(shouldAllowSpaceVibeComputerProviderTool({ ...allowed, activeTurn: false })).toBe(false);
    expect(shouldAllowSpaceVibeComputerProviderTool({ ...allowed, interactionMode: "plan" })).toBe(
      false,
    );
    expect(shouldAllowSpaceVibeComputerProviderTool({ ...allowed, runtimeMode: "auto" })).toBe(
      false,
    );
  });
});

describe("SpaceVibe gateway tool permission name", () => {
  it.each([
    // Claude's fully-qualified spelling pins the exact `mcp__spacevibe__` server.
    "mcp__spacevibe__spacevibe_create_thread",
    "mcp__spacevibe__computer_click",
    // `<server>_<tool>` reports (OpenCode) with a real catalog name.
    "spacevibe_spacevibe_create_thread",
    "spacevibe_spacevibe_project_link_repository",
    "spacevibe_computer_click",
    "spacevibe_device_list",
    "spacevibe_browser_run",
    // Bare `spacevibe_*` catalog names carry the namespace inside the tool name.
    "spacevibe_project_link_repository",
    "spacevibe_e2e_review",
  ])("recognizes a SpaceVibe gateway tool: %s", (providerName) => {
    expect(isSpaceVibeGatewayToolName(providerName)).toBe(true);
  });

  it.each([
    // A user MCP server named `spacevibe_fs` reports `spacevibe_fs_<tool>` — the
    // prefix alone must never grant it the auto-approve path.
    "spacevibe_fs_read",
    "spacevibe_fs_list_threads",
    "spacevibe_tools_anything",
    "mcp__spacevibe_fs__read",
    // The `mcp__spacevibe__` prefix pins the server, not the tool — the part
    // after it must still be a real catalog name.
    "mcp__spacevibe__not_a_gateway_tool",
    "mcp__spacevibe__spacevibe_create_task",
    "mcp__spacevibe__spacevibe_fs_read",
    // Foreign server or entirely unknown names.
    "mcp__other__spacevibe_create_thread",
    "other_spacevibe_create_thread",
    "computer_click",
    "browser_click",
    // Names the external-agent MCP surface serves, not the provider gateway.
    "spacevibe_create_task",
    "spacevibe_read_task",
    "spacevibe_overview",
    "spacevibe_spacevibe_create_task",
    // Not served by the agent gateway at all.
    "spacevibe_desktop",
  ])("does not trust a look-alike or foreign name: %s", (providerName) => {
    expect(isSpaceVibeGatewayToolName(providerName)).toBe(false);
  });

  it("accepts a qualified name only when the tool is in the catalog", () => {
    expect(isSpaceVibeGatewayToolName("mcp__spacevibe__spacevibe_list_threads")).toBe(true);
    expect(isSpaceVibeGatewayToolName("mcp__spacevibe__computer_click")).toBe(true);
    expect(
      isSpaceVibeGatewayToolCall({
        rawInput: { _toolName: "mcp__spacevibe__spacevibe_list_threads" },
      }),
    ).toBe(true);
  });

  it("never trusts a tool name that only appears in the display title", () => {
    // The title is provider-composed prose — an approval card can render
    // "mcp__spacevibe__spacevibe_list_threads" for a request that names no such
    // tool, so the title alone must not authorize anything.
    expect(isSpaceVibeGatewayToolCall({ title: "mcp__spacevibe__spacevibe_list_threads" })).toBe(
      false,
    );
    expect(
      isSpaceVibeGatewayToolCall({ title: "mcp__spacevibe__not_a_gateway_tool; rm -rf y" }),
    ).toBe(false);
  });

  it("rejects non-strings and a look-alike server name in every name field", () => {
    expect(isSpaceVibeGatewayToolName(undefined)).toBe(false);
    expect(isSpaceVibeGatewayToolName(42)).toBe(false);
    expect(isSpaceVibeGatewayToolCall({ name: "spacevibe_fs_create_thread" })).toBe(false);
    expect(isSpaceVibeGatewayToolCall({ metadata: { toolName: "spacevibe_fs_read" } })).toBe(false);
    expect(
      isSpaceVibeGatewayToolCall({ rawInput: { _toolName: "spacevibe_spacevibe_send_message" } }),
    ).toBe(true);
  });
});
