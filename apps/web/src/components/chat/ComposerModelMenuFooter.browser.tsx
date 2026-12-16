import "../../index.css";

import { type ModelSlug } from "@spacevibe/contracts";
import { page, userEvent } from "vitest/browser";
import { describe, expect, it, vi } from "vitest";

import { useComposerDraftStore } from "../../composerDraftStore";
import type { FastModeNotice } from "../../lib/fastModeState";
import {
  EMPTY_BY_PROVIDER,
  GPT_5_5,
  OPUS_4_8,
  SONNET,
  THREAD_ID,
  installModelMenuTestLifecycle,
  mountMenu,
  railTab,
  readyProvider,
  segment,
  stickyOptions,
  tile,
  wheelOver,
  GPT_5_4,
} from "./ComposerModelMenuPanel.testHarness";

installModelMenuTestLifecycle();

describe("model menu keyboard", () => {
  it("moves with Tab from search to rail, grid and footer", async () => {
    const screen = await mountMenu({}, { reasoningEffort: "medium" });
    try {
      await expect
        .element(page.getByRole("searchbox", { name: "Search all models" }))
        .toHaveFocus();
      await userEvent.keyboard("{Tab}");
      await expect.element(railTab("Codex")).toHaveFocus();
      await userEvent.keyboard("{Tab}");
      await expect.element(tile(/GPT-5\.5/u)).toHaveFocus();
      await userEvent.keyboard("{Tab}");
      await expect.element(page.getByRole("button", { name: "Fast mode" })).toHaveFocus();
      await userEvent.keyboard("{Tab}");
      await expect
        .element(page.getByRole("searchbox", { name: "Search all models" }))
        .toHaveFocus();
    } finally {
      await screen.unmount();
    }
  });

  it("walks the rail with up and down", async () => {
    const screen = await mountMenu();
    try {
      await expect
        .element(page.getByRole("searchbox", { name: "Search all models" }))
        .toHaveFocus();
      await userEvent.keyboard("{Tab}");
      await userEvent.keyboard("{ArrowDown}");
      await expect.element(railTab("Claude")).toHaveFocus();
      await expect.element(railTab("Claude")).toHaveAttribute("aria-selected", "true");
      await expect.element(tile(/Claude Sonnet/u)).toBeVisible();
    } finally {
      await screen.unmount();
    }
  });

  it("moves in two dimensions in the grid and picks with Enter", async () => {
    const onProviderModelChange = vi.fn();
    const screen = await mountMenu({ onProviderModelChange });
    try {
      await expect
        .element(page.getByRole("searchbox", { name: "Search all models" }))
        .toHaveFocus();
      await userEvent.keyboard("{ArrowDown}");
      await expect.element(tile(/GPT-5\.5/u)).toHaveFocus();
      await userEvent.keyboard("{ArrowRight}");
      await expect.element(tile(/GPT-5\.4/u)).toHaveFocus();
      await userEvent.keyboard("{ArrowDown}");
      await expect.element(tile(/GPT-5\.2/u)).toHaveFocus();
      await userEvent.keyboard("{ArrowLeft}");
      await expect.element(tile(/GPT-5\.3 Codex/u)).toHaveFocus();
      await userEvent.keyboard("{ArrowUp}{ArrowUp}");
      await expect
        .element(page.getByRole("searchbox", { name: "Search all models" }))
        .toHaveFocus();
      await userEvent.keyboard("{ArrowDown}{ArrowRight}{Enter}");
      expect(onProviderModelChange).toHaveBeenCalledExactlyOnceWith("codex", GPT_5_4, {
        instanceId: "codex",
      });
    } finally {
      await screen.unmount();
    }
  });

  it("moves along the effort bar with left and right, and picks with Enter", async () => {
    const screen = await mountMenu({}, { reasoningEffort: "medium" });
    try {
      await expect.element(segment("Medium")).toHaveAttribute("aria-checked", "true");
      segment("Medium").element().focus();
      await userEvent.keyboard("{ArrowRight}");
      await expect.element(segment("High")).toHaveFocus();
      await userEvent.keyboard("{Enter}");
      await expect.element(segment("High")).toHaveAttribute("aria-checked", "true");
      expect(stickyOptions("codex").reasoningEffort).toBe("high");
    } finally {
      await screen.unmount();
    }
  });
});

describe("model menu footer", () => {
  it("shows short labels with the full name as the accessible name", async () => {
    const screen = await mountMenu({}, { reasoningEffort: "medium" });
    try {
      await expect.element(segment("Medium")).toHaveTextContent("Med");
      await expect.element(segment("Extra High")).toHaveTextContent("XHigh");
    } finally {
      await screen.unmount();
    }
  });

  it("steps effort one level per wheel notch and clamps", async () => {
    const screen = await mountMenu({}, { reasoningEffort: "medium" });
    try {
      await expect.element(segment("Medium")).toHaveAttribute("aria-checked", "true");
      for (const expected of ["High", "Extra High", "Extra High"]) {
        expect(wheelOver(document.querySelector("[data-effort-bar]")!, -100)).toBe(true);
        await expect.element(segment(expected)).toHaveAttribute("aria-checked", "true");
      }
      expect(stickyOptions("codex").reasoningEffort).toBe("xhigh");
      expect(wheelOver(tile(/GPT-5\.4/u).element(), 100)).toBe(false);
    } finally {
      await screen.unmount();
    }
  });

  it("toggles Fast through the composer's own trait setting and resets both controls", async () => {
    const screen = await mountMenu({}, { reasoningEffort: "xhigh" });
    try {
      const fast = page.getByRole("button", { name: "Fast mode" });
      await expect.element(fast).toHaveTextContent("Fast");
      await fast.click();
      await expect.element(fast).toHaveAttribute("aria-pressed", "true");
      expect(stickyOptions("codex").fastMode).toBe(true);

      const reset = page.getByRole("button", { name: "Reset effort and speed" });
      await reset.click();
      await expect.element(fast).toHaveAttribute("aria-pressed", "false");
      await expect.element(segment("Medium")).toHaveAttribute("aria-checked", "true");
      await expect.element(reset).toBeDisabled();
    } finally {
      await screen.unmount();
    }
  });

  it("opens Standard, Fast and Ultrafast for a model that offers Ultrafast", async () => {
    const runtimeModel = {
      slug: GPT_5_5,
      name: "GPT-5.5",
      supportsFastMode: true,
      supportsUltrafastMode: true,
    };
    const screen = await mountMenu({ runtimeModel });
    try {
      const speed = page.getByRole("menuitem", { name: "Speed", exact: true });
      await expect.element(speed).toHaveAttribute("aria-description", "Standard");
      await speed.click();
      for (const name of ["Standard", "Fast", "Ultrafast"]) {
        await expect.element(page.getByRole("menuitemradio", { name, exact: true })).toBeVisible();
      }
      await page.getByRole("menuitemradio", { name: "Ultrafast", exact: true }).click();
      await expect.element(speed).toHaveAttribute("aria-description", "Ultrafast");
      expect(stickyOptions("codex").serviceTier).toBe("ultrafast");
    } finally {
      await screen.unmount();
    }
  });

  it("explains a Fast request the provider is not serving", async () => {
    const notice: FastModeNotice = {
      kind: "cooldown",
      label: "Fast mode paused",
      detail: "Fast is rate limited.",
    };
    const screen = await mountMenu(
      {
        provider: "claudeAgent",
        model: OPUS_4_8,
        fastModeNotice: notice,
        runtimeModel: { slug: OPUS_4_8, name: "Claude Opus 4.8", supportsFastMode: true },
      },
      { fastMode: true },
    );
    try {
      await expect.element(page.getByText("Fast is rate limited.")).toBeVisible();
    } finally {
      await screen.unmount();
    }
  });

  it("puts Ultrathink and Ultracode behind the last segment and locks the bar once pinned", async () => {
    const screen = await mountMenu({ provider: "claudeAgent", model: OPUS_4_8 });
    try {
      expect(page.getByRole("radio", { name: "Ultrathink" }).elements()).toHaveLength(0);
      expect(page.getByRole("radio", { name: "Ultracode" }).elements()).toHaveLength(0);
      const more = page.getByRole("menuitem", { name: "More effort modes" });
      await more.click();
      await expect
        .element(page.getByRole("menuitemradio", { name: "Ultracode", exact: true }))
        .toHaveAttribute("aria-description", "xhigh + workflows");
      await page.getByRole("menuitemradio", { name: "Ultrathink", exact: true }).click();

      expect(useComposerDraftStore.getState().draftsByThreadId[THREAD_ID]?.prompt).toMatch(
        /^Ultrathink/u,
      );
      await expect
        .element(page.getByText("Remove Ultrathink from the prompt to change effort."))
        .toBeVisible();
      for (const radio of document.querySelectorAll('[data-effort-bar] [role="radio"]')) {
        expect(radio.getAttribute("aria-disabled")).toBe("true");
      }
      expect(wheelOver(document.querySelector("[data-effort-bar]")!, 100)).toBe(true);
      expect(stickyOptions("claudeAgent").effort).toBeUndefined();
    } finally {
      await screen.unmount();
    }
  });

  it("lists one row per trait the model exposes", async () => {
    const screen = await mountMenu({ provider: "claudeAgent", model: SONNET });
    try {
      await expect.element(page.getByRole("menuitem", { name: /^Auto-compact/u })).toBeVisible();
      expect(page.getByRole("menuitem", { name: /^Effort/u }).elements()).toHaveLength(0);
      expect(page.getByRole("menuitem", { name: /^Speed/u }).elements()).toHaveLength(0);
    } finally {
      await screen.unmount();
    }
  });

  it("keeps OpenCode's variant as a row, with its agent row", async () => {
    const model = "openai/gpt-5" as ModelSlug;
    const screen = await mountMenu({
      provider: "opencode",
      model,
      providers: [readyProvider("opencode")],
      modelOptionsByProvider: {
        ...EMPTY_BY_PROVIDER,
        opencode: [{ slug: model, name: "GPT-5" }],
      },
      runtimeModel: {
        slug: model,
        name: "GPT-5",
        optionDescriptors: [
          {
            id: "variant",
            label: "Variant",
            type: "select",
            options: [
              { id: "fast-pass", label: "Fast pass", isDefault: true },
              { id: "deep", label: "Deep" },
            ],
          },
        ],
      },
      runtimeAgents: [
        { name: "build", displayName: "Build" },
        { name: "plan", displayName: "Plan" },
      ] as never,
    });
    try {
      await expect.element(page.getByRole("menuitem", { name: /^Variant/u })).toBeVisible();
      await expect.element(page.getByRole("menuitem", { name: /^Agent/u })).toBeVisible();
      expect(document.querySelector("[data-effort-bar]")).toBeNull();
    } finally {
      await screen.unmount();
    }
  });
});
