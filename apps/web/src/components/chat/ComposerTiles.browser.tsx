// FILE: ComposerTiles.browser.tsx
// Purpose: The workspace composer's controls with the `workspace-composer` switch on (tiles),
//   each beside the same control with the switch off, which must render as it does today.
// Layer: Browser UI test
// Depends on: vitest browser rendering helpers and the composer controls.

import "../../index.css";

import type { RuntimeMode } from "@spacevibe/contracts";
import type { ReactElement } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { page } from "vitest/browser";
import { cleanup, render } from "vitest-browser-react";

import { resolveThreadEnvironmentPresentation } from "~/lib/threadEnvironment";
import { RuntimeUsageControls } from "../BranchToolbar";
import { Menu } from "../ui/menu";
import { ChatComposerFooter } from "./ChatComposerFooter";
import { ComposerEnvironmentPicker } from "./ComposerEnvironmentPicker";
import { ComposerExtrasPanel } from "./ComposerExtrasPanel";
import { ComposerExtrasTrigger } from "./ComposerExtrasTrigger";
import { ComposerModelMenuTrigger } from "./ComposerModelMenuTrigger";
import { ComposerTemporaryTile } from "./ComposerTemporaryTile";
import { ComposerVoiceButton } from "./ComposerVoiceButton";
import { ComposerTilesProvider } from "./composerTiles";

afterEach(() => cleanup());

function mount(tiles: boolean, ui: ReactElement) {
  return render(<ComposerTilesProvider value={tiles}>{ui}</ComposerTilesProvider>);
}

function box(element: Element) {
  const rect = element.getBoundingClientRect();
  return {
    width: rect.width,
    height: rect.height,
    radius: getComputedStyle(element).borderTopLeftRadius,
  };
}

function footer(input: {
  hasContent?: boolean;
  running?: boolean;
  interactionMode?: "default" | "plan" | "debug";
  onReset?: () => void;
  resume?: boolean;
  question?: boolean;
}) {
  return (
    <div style={{ width: 560 }}>
      <ChatComposerFooter
        isComposerFooterCompact={false}
        leadingControls={null}
        composerPickerControls={null}
        permissionControls={null}
        contextMeter={null}
        interactionMode={input.interactionMode ?? "default"}
        resetInteractionMode={input.onReset ?? vi.fn()}
        sidebarAction={null}
        voice={{
          enabled: false,
          recording: false,
          starting: false,
          waitingForAudio: false,
          transcribing: false,
          durationLabel: "",
          waveformLevels: [],
          onCancel: vi.fn(),
          onSubmit: vi.fn(),
          onToggle: vi.fn(),
        }}
        pendingInput={
          input.question
            ? {
                progress: { isLastQuestion: true, canAdvance: true } as never,
                responding: false,
                answersComplete: true,
              }
            : null
        }
        submission={{
          phase: input.running ? "running" : "ready",
          busy: false,
          connecting: false,
          expired: false,
          preparingImages: false,
          preparingWorktree: false,
          hasContent: input.hasContent ?? false,
          hasPendingUserInputs: false,
          showPlanFollowUp: false,
          hasPrompt: input.hasContent ?? false,
          onInterrupt: vi.fn(),
          onImplementInNewThread: vi.fn(),
          ...(input.resume ? { onResume: vi.fn() } : {}),
        }}
      />
    </div>
  );
}

describe("send and what takes its place", () => {
  it.each([
    ["empty", {}, "Send message"],
    ["typed", { hasContent: true }, "Send message"],
    ["running", { running: true }, "Stop generation"],
    ["interrupted", { resume: true }, "Resume task"],
  ])("is a 32px square with an 8px radius when %s", async (_name, input, label) => {
    await mount(true, footer(input));
    expect(box(page.getByRole("button", { name: label }).element())).toEqual({
      width: 32,
      height: 32,
      radius: "8px",
    });
  });

  it("is neutral while there is nothing to send and takes the accent once there is", async () => {
    const screen = await mount(true, footer({}));
    const send = page.getByRole("button", { name: "Send message" });
    expect(send.element().className).toContain("disabled:opacity-100");
    expect(getComputedStyle(send.element()).opacity).toBe("1");
    expect(getComputedStyle(send.element()).backgroundImage).toContain("linear-gradient");

    await screen.rerender(
      <ComposerTilesProvider value>{footer({ hasContent: true })}</ComposerTilesProvider>,
    );
    await expect.element(send).toBeEnabled();
    await expect
      .poll(() => getComputedStyle(send.element()).backgroundImage)
      .not.toContain("linear-gradient");
  });

  it("keeps Submit answers at 32px with the same radius", async () => {
    await mount(true, footer({ question: true }));
    const submit = box(page.getByRole("button", { name: "Submit answers" }).element());
    expect(submit.height).toBe(32);
    expect(submit.radius).toBe("8px");
  });

  it("stays the round send with the switch off", async () => {
    await mount(false, footer({}));
    const send = page.getByRole("button", { name: "Send message" }).element();
    expect(send.className).toContain("rounded-full");
    expect(box(send)).toMatchObject({ width: 28, height: 28 });
    expect(send.className).toContain("disabled:opacity-20");
  });
});

describe("mode tile", () => {
  it.each(["plan", "debug"] as const)("returns to normal from the %s tile", async (mode) => {
    const onReset = vi.fn();
    await mount(true, footer({ interactionMode: mode, onReset }));
    const tile = document.querySelector<HTMLButtonElement>(`[data-composer-mode-tile="${mode}"]`);
    expect(tile).not.toBeNull();
    tile!.click();
    expect(onReset).toHaveBeenCalledOnce();
  });

  it("is absent with the switch off", async () => {
    await mount(false, footer({ interactionMode: "plan" }));
    expect(document.querySelector("[data-composer-mode-tile]")).toBeNull();
  });
});

describe("plain tiles", () => {
  const trigger = <ComposerExtrasTrigger open={false} panelId="extras" onToggle={() => {}} />;
  const mic = (
    <ComposerVoiceButton
      appearance="circle"
      isRecording={false}
      isTranscribing={false}
      durationLabel=""
      onClick={() => {}}
    />
  );

  it.each([
    ["+", trigger],
    ["mic", mic],
  ])("renders %s as a filled 28px tile", async (_name, ui) => {
    await mount(true, ui);
    const button = page.getByRole("button").element();
    expect(box(button)).toEqual({ width: 28, height: 28, radius: "8px" });
  });

  it.each([
    ["+", trigger],
    ["mic", mic],
  ])("renders %s as today's plain circle with the switch off", async (_name, ui) => {
    await mount(false, ui);
    const button = page.getByRole("button").element();
    expect(button.className).toContain("rounded-full");
    expect(getComputedStyle(button).backgroundColor).toBe("rgba(0, 0, 0, 0)");
  });
});

describe("model button", () => {
  function trigger(fast: boolean) {
    return (
      <Menu>
        <ComposerModelMenuTrigger
          provider="codex"
          modelLabel="6 Astra"
          statusLabel="Medium"
          showsFastBadge={fast}
          isMenuOpen={false}
        />
      </Menu>
    );
  }

  it("puts the effort in an inner pill with an 8px radius", async () => {
    await mount(true, trigger(false));
    const pill = document.querySelector("[data-composer-effort-pill]")!;
    expect(pill.textContent).toBe("Medium");
    expect(box(pill).radius).toBe("8px");
    expect(page.getByRole("button").element().textContent).not.toContain("·");
  });

  it("shows the Fast bolt after the effort pill", async () => {
    await mount(true, trigger(true));
    const pill = document.querySelector("[data-composer-effort-pill]")!;
    expect(pill.nextElementSibling?.querySelector("svg")).not.toBeNull();
  });

  it("truncates only the model name", async () => {
    await mount(true, trigger(false));
    expect(document.querySelector("[data-composer-model-label]")!.className).toContain("truncate");
    expect(document.querySelector("[data-composer-effort-pill]")!.className).toContain("shrink-0");
  });

  it("keeps the middle dot and no pill with the switch off", async () => {
    await mount(false, trigger(false));
    expect(document.querySelector("[data-composer-effort-pill]")).toBeNull();
    expect(page.getByRole("button").element().textContent).toBe("6 Astra·Medium");
  });
});

describe("permission control", () => {
  function control(mode: RuntimeMode, active?: RuntimeMode) {
    return (
      <RuntimeUsageControls
        runtimeMode={mode}
        {...(active ? { activeRuntimeMode: active } : {})}
        onRuntimeModeChange={() => {}}
      />
    );
  }

  it.each([
    ["approval-required", "Permissions: Ask for approval", "lucide-lock"],
    ["auto", "Permissions: Approve for me", "lucide-key-round"],
    ["full-access", "Permissions: Full access", "lucide-lock-open"],
  ] as const)("shows %s as an icon-only tile", async (mode, name, icon) => {
    await mount(true, control(mode));
    const button = page.getByRole("button", { name, exact: true }).element();
    expect(box(button)).toEqual({ width: 28, height: 28, radius: "8px" });
    expect(button.textContent?.trim()).toBe("");
    expect(button.querySelector(`svg.${icon}`)).not.toBeNull();
  });

  it("colours only the full access icon", async () => {
    await mount(true, control("full-access"));
    expect(
      page.getByRole("button").element().querySelector("svg")!.getAttribute("class"),
    ).toContain("--runtime-full-access-accent");
  });

  it("marks a change that waits for the next turn", async () => {
    await mount(true, control("approval-required", "full-access"));
    await expect
      .element(
        page.getByRole("button", { name: "Permissions: Ask for approval. Applies next turn" }),
      )
      .toBeVisible();
    expect(document.querySelector("[data-composer-permission-pending]")).not.toBeNull();
  });

  it("shows the tooltip on hover", async () => {
    await mount(true, control("full-access"));
    await page.getByRole("button").hover();
    await expect.element(page.getByText("Permissions: Full access")).toBeVisible();
  });

  it("names the level Full access in the popover, with the generic description", async () => {
    await mount(true, control("approval-required"));
    await page.getByRole("button").click();
    await expect
      .element(
        page.getByRole("menuitemradio", {
          name: "Full access Runs every action without asking, with access to the internet and any file on your computer",
        }),
      )
      .toBeVisible();
    expect(document.body.textContent).not.toContain("Unrestricted");
  });

  it("keeps the labelled button and the Unrestricted name with the switch off", async () => {
    await mount(false, control("full-access"));
    const button = page.getByRole("button", { name: /Unrestricted/ });
    await expect.element(button).toBeInTheDocument();
    expect(document.querySelector("[data-composer-permission-tile]")).toBeNull();
    await button.click();
    await expect.element(page.getByRole("menuitemradio", { name: /Unrestricted/ })).toBeVisible();
  });
});

describe("run-in tile", () => {
  function picker(envMode: "local" | "worktree", worktreePath: string | null) {
    return (
      <ComposerEnvironmentPicker
        environmentPresentation={resolveThreadEnvironmentPresentation({ envMode, worktreePath })}
        onEnvModeChange={() => {}}
        canSwitchToWorktree={envMode === "local"}
      />
    );
  }

  it.each([
    ["local", null, "Local"],
    ["worktree", null, "New worktree"],
    ["worktree", "/tmp/worktree", "Worktree"],
  ] as const)("reads %s with path %s as %s", async (mode, path, label) => {
    await mount(true, picker(mode, path));
    await expect.element(page.getByRole("button", { name: label, exact: true })).toBeVisible();
    expect(box(page.getByRole("button").element())).toMatchObject({ height: 28, radius: "8px" });
  });

  it("keeps today's chip with the switch off", async () => {
    await mount(false, picker("worktree", null));
    const button = page.getByRole("button", { name: "Worktree", exact: true }).element();
    expect(button.className).toContain("rounded-full");
    expect(button.hasAttribute("data-composer-run-in")).toBe(false);
  });
});

describe("+ menu", () => {
  function panel(input: {
    temporary?: boolean | null;
    fast?: boolean;
    supportsFast?: boolean;
    onToggleTemporary?: () => void;
    mode?: "default" | "plan" | "debug";
  }) {
    return (
      <ComposerExtrasPanel
        panelId="extras"
        interactionMode={input.mode ?? "default"}
        supportsFastMode={input.supportsFast ?? true}
        fastModeEnabled={input.fast ?? false}
        onAddAttachments={() => {}}
        onToggleFastMode={() => {}}
        onInteractionModeChange={() => {}}
        onInsertGoal={() => {}}
        onClose={() => {}}
        temporaryChat={
          input.temporary === null || input.temporary === undefined
            ? null
            : { enabled: input.temporary, onToggle: input.onToggleTemporary ?? (() => {}) }
        }
      />
    );
  }

  it.each([false, true])("renders Fast mode as a switch, checked=%s", async (fast) => {
    await mount(true, panel({ fast }));
    await expect
      .element(page.getByRole("switch", { name: "Fast mode" }))
      .toHaveAttribute("aria-checked", String(fast));
  });

  it("leaves Fast mode out when the model has none", async () => {
    await mount(true, panel({ supportsFast: false }));
    expect(document.body.textContent).not.toContain("Fast mode");
  });

  it.each([false, true])("renders Temporary chat as a switch, checked=%s", async (enabled) => {
    const onToggleTemporary = vi.fn();
    await mount(true, panel({ temporary: enabled, onToggleTemporary }));
    const row = page.getByRole("switch", { name: "Temporary chat" });
    await expect.element(row).toHaveAttribute("aria-checked", String(enabled));
    await row.click();
    expect(onToggleTemporary).toHaveBeenCalledOnce();
  });

  it("has no Temporary chat row once the chat has messages", async () => {
    await mount(true, panel({ temporary: null }));
    expect(document.body.textContent).not.toContain("Temporary chat");
  });

  it.each(["plan", "debug"] as const)("checks only the active mode row (%s)", async (mode) => {
    await mount(true, panel({ mode }));
    await expect
      .element(page.getByRole("option", { name: "Plan mode" }))
      .toHaveAttribute("aria-checked", String(mode === "plan"));
    await expect
      .element(page.getByRole("option", { name: "Debug mode" }))
      .toHaveAttribute("aria-checked", String(mode === "debug"));
  });

  it("shows the goal description and drops the Turn on/off copy", async () => {
    await mount(true, panel({}));
    await expect.element(page.getByText("Set a goal to keep pursuing")).toBeVisible();
    expect(document.body.textContent).not.toContain("Turn plan mode");
  });

  it("keeps today's rows with the switch off, with no switches", async () => {
    await mount(false, panel({ temporary: false }));
    await expect.element(page.getByText("Turn plan mode on")).toBeVisible();
    expect(document.querySelector('[role="switch"]')).toBeNull();
    expect(document.querySelector("[aria-checked]")).toBeNull();
  });
});

describe("temporary tile", () => {
  it("is an icon-only action tile that keeps the chat", async () => {
    const onKeep = vi.fn();
    await mount(true, <ComposerTemporaryTile onKeep={onKeep} />);
    const tile = page.getByRole("button", {
      name: "Not saved: deleted when you leave. Click to keep it.",
    });
    expect(tile.element().hasAttribute("aria-pressed")).toBe(false);
    expect(box(tile.element())).toEqual({ width: 28, height: 28, radius: "8px" });
    await tile.click();
    expect(onKeep).toHaveBeenCalledOnce();
  });

  it("shows its tooltip on hover", async () => {
    await mount(true, <ComposerTemporaryTile onKeep={() => {}} />);
    await page
      .getByRole("button", { name: "Not saved: deleted when you leave. Click to keep it." })
      .hover();
    await expect
      .element(page.getByText("Not saved: deleted when you leave. Click to keep it."))
      .toBeVisible();
  });
});
