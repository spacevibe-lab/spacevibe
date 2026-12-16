import "../../index.css";

import { type ModelSlug, type ProviderInstanceId, type ProviderKind } from "@spacevibe/contracts";
import { page, userEvent } from "vitest/browser";
import { describe, expect, it, vi } from "vitest";

import { useComposerDraftStore } from "../../composerDraftStore";
import { setFeatureFlagEnabled } from "../../featureFlags";
import { STARRED_MODELS_STORAGE_KEY } from "../../lib/starredModels";
import { isMacNavigatorPlatform } from "../../lib/utils";
import {
  CODEX_ACCOUNTS,
  EMPTY_BY_PROVIDER,
  GPT_5_4,
  GPT_5_5,
  MODEL_OPTIONS_BY_PROVIDER,
  THREAD_ID,
  WORK_ACCOUNT_STATUS,
  installModelMenuTestLifecycle,
  menuRoot,
  mountMenu,
  railTab,
  readyProvider,
  tile,
} from "./ComposerModelMenuPanel.testHarness";
import { type ProviderModelPickerInstance } from "./ProviderModelPicker";

installModelMenuTestLifecycle();

describe("model menu switch", () => {
  it("renders the shipped list picker while the switch is off", async () => {
    setFeatureFlagEnabled("workspace-model-menu", false);
    const screen = await mountMenu();
    try {
      await expect.element(page.getByRole("searchbox", { name: "Search models" })).toBeVisible();
      await expect.element(page.getByRole("button", { name: "Add providers" })).toBeVisible();
      await expect.element(page.getByRole("slider", { name: "Reasoning effort" })).toBeVisible();
      expect(menuRoot()).toBeNull();
      expect(document.querySelector("[data-model-tile]")).toBeNull();
      expect(document.querySelector("[data-effort-bar]")).toBeNull();
      expect(page.getByRole("button", { name: "Add agent" }).elements()).toHaveLength(0);
    } finally {
      await screen.unmount();
    }
  });

  it("swaps an open picker live when the switch flips", async () => {
    const screen = await mountMenu();
    try {
      await vi.waitFor(() => expect(menuRoot()).not.toBeNull());
      setFeatureFlagEnabled("workspace-model-menu", false);
      await vi.waitFor(() => expect(menuRoot()).toBeNull());
    } finally {
      await screen.unmount();
    }
  });
});

describe("model menu rail", () => {
  it("lists Starred, one icon per agent and Add agent last", async () => {
    const screen = await mountMenu();
    try {
      await expect.element(railTab("Codex")).toHaveAttribute("aria-selected", "true");
      expect(
        [...document.querySelectorAll('[data-model-menu-region="rail"] [role="tab"]')].map((tab) =>
          tab.getAttribute("aria-label"),
        ),
      ).toEqual(["Starred", "Codex", "Claude"]);
      await expect.element(page.getByRole("button", { name: "Add agent" })).toBeVisible();
    } finally {
      await screen.unmount();
    }
  });

  it("opens on Starred when presets exist", async () => {
    const screen = await mountMenu({}, undefined, [
      { provider: "codex", model: GPT_5_4, effort: "low", fastMode: true, thinking: null },
    ]);
    try {
      await expect.element(railTab("Starred")).toHaveAttribute("aria-selected", "true");
      await expect.element(tile(/GPT-5\.4, Codex · Low · Fast/u)).toBeVisible();
    } finally {
      await screen.unmount();
    }
  });

  it("gives each account of a provider its own dotted icon", async () => {
    const onProviderModelChange = vi.fn();
    const screen = await mountMenu({
      providers: [readyProvider("codex"), WORK_ACCOUNT_STATUS, readyProvider("claudeAgent")],
      providerInstances: CODEX_ACCOUNTS,
      modelOptionsByProviderInstance: {
        codex_work: [{ slug: "gpt-5-work" as ModelSlug, name: "GPT-5 Work" }],
      },
      onProviderModelChange,
    });
    try {
      for (const name of ["Codex", "Codex · Work"]) {
        expect(railTab(name).element().querySelector("span.rounded-full")).not.toBeNull();
      }
      expect(railTab("Claude").element().querySelector("span.rounded-full")).toBeNull();
      await railTab("Codex · Work").click();
      await tile(/GPT-5 Work/u).click();
      expect(onProviderModelChange).toHaveBeenCalledWith("codex", "gpt-5-work", {
        instanceId: "codex_work",
      });
    } finally {
      await screen.unmount();
    }
  });

  it("keeps a locked thread on its own agent and account, without Add agent", async () => {
    const screen = await mountMenu({
      lockedProvider: "codex",
      providers: [readyProvider("codex"), WORK_ACCOUNT_STATUS, readyProvider("claudeAgent")],
      providerInstances: CODEX_ACCOUNTS,
    });
    try {
      await expect.element(railTab("Codex")).toBeVisible();
      expect(
        [...document.querySelectorAll('[data-model-menu-region="rail"] [role="tab"]')].map((tab) =>
          tab.getAttribute("aria-label"),
        ),
      ).toEqual(["Starred", "Codex"]);
      expect(page.getByRole("button", { name: "Add agent" }).elements()).toHaveLength(0);
    } finally {
      await screen.unmount();
    }
  });

  it("dims an account that is still being checked and keeps it closed", async () => {
    const screen = await mountMenu({
      providers: [readyProvider("codex"), readyProvider("claudeAgent")],
      providerInstances: CODEX_ACCOUNTS,
    });
    try {
      const checking = railTab("Codex · Work");
      await expect.element(checking).toHaveAttribute("aria-disabled", "true");
      await expect
        .element(checking)
        .toHaveAttribute("aria-description", "Codex · Work — Checking.");
      await checking.click({ force: true });
      await expect.element(railTab("Codex")).toHaveAttribute("aria-selected", "true");
    } finally {
      await screen.unmount();
    }
  });
});

describe("model menu tiles", () => {
  it("draws the maker's logo, and a neutral glyph for a maker it does not know", async () => {
    const screen = await mountMenu({
      modelOptionsByProvider: {
        ...EMPTY_BY_PROVIDER,
        codex: [
          { slug: GPT_5_5, name: "GPT-5.5" },
          { slug: "private-model" as ModelSlug, name: "Private Model" },
        ],
      },
    });
    try {
      await expect.element(tile(/GPT-5\.5/u)).toBeVisible();
      expect(
        tile(/GPT-5\.5/u)
          .element()
          .querySelector('[data-model-maker="openai"]'),
      ).not.toBeNull();
      expect(
        tile(/Private Model/u)
          .element()
          .querySelector('[data-model-maker="unknown"]'),
      ).not.toBeNull();
    } finally {
      await screen.unmount();
    }
  });

  it("shows the model's context size on the second line", async () => {
    const screen = await mountMenu();
    try {
      await railTab("Claude").click();
      await expect.element(tile(/Claude Sonnet 4\.6, /u)).toBeVisible();
      expect(tile(/Claude Sonnet 4\.6/u).element().textContent).toMatch(/\d+(?:\.\d+)?[KM]/u);
    } finally {
      await screen.unmount();
    }
  });

  it("keeps the menu open after picking a model with an effort ladder, and closes on the selected tile", async () => {
    const onProviderModelChange = vi.fn((_provider: ProviderKind, model: ModelSlug) => {
      useComposerDraftStore.getState().setModelSelection(THREAD_ID, {
        provider: "codex",
        model,
        options: { reasoningEffort: "medium" },
      });
    });
    const screen = await mountMenu({ onProviderModelChange }, { reasoningEffort: "medium" });
    try {
      const other = tile(/GPT-5\.4/u);
      await other.click();
      expect(onProviderModelChange).toHaveBeenCalledWith("codex", GPT_5_4, { instanceId: "codex" });
      await expect.element(other).toHaveAttribute("aria-current", "true");
      expect(menuRoot()).not.toBeNull();

      await other.click();
      await vi.waitFor(() => expect(menuRoot()).toBeNull());
    } finally {
      await screen.unmount();
    }
  });

  it("closes right away when the picked model has no effort ladder", async () => {
    const model = "pi:plain" as ModelSlug;
    const onProviderModelChange = vi.fn();
    const screen = await mountMenu({
      onProviderModelChange,
      providers: [readyProvider("codex"), readyProvider("pi")],
      modelOptionsByProvider: {
        ...MODEL_OPTIONS_BY_PROVIDER,
        pi: [{ slug: model, name: "Plain" }],
      },
    });
    try {
      await railTab("Pi").click();
      await tile(/Plain/u).click();
      expect(onProviderModelChange).toHaveBeenCalledWith("pi", model, { instanceId: "pi" });
      await vi.waitFor(() => expect(menuRoot()).toBeNull());
    } finally {
      await screen.unmount();
    }
  });

  it("closes on Escape", async () => {
    const screen = await mountMenu();
    try {
      await expect
        .element(page.getByRole("searchbox", { name: "Search all models" }))
        .toHaveFocus();
      await userEvent.keyboard("{Escape}");
      await vi.waitFor(() => expect(menuRoot()).toBeNull());
    } finally {
      await screen.unmount();
    }
  });

  it("applies a starred preset's saved effort and speed", async () => {
    const onProviderModelChange = vi.fn();
    const screen = await mountMenu({ onProviderModelChange }, { reasoningEffort: "medium" }, [
      { provider: "codex", model: GPT_5_4, effort: "low", fastMode: true, thinking: null },
    ]);
    try {
      await tile(/GPT-5\.4/u).click();
      expect(onProviderModelChange).toHaveBeenCalledWith("codex", GPT_5_4, {
        modelOptions: { reasoningEffort: "low", fastMode: true },
        instanceId: "codex",
      });
    } finally {
      await screen.unmount();
    }
  });

  it("stars a tile with the current traits and un-stars every preset of it", async () => {
    const screen = await mountMenu({}, { reasoningEffort: "high" });
    try {
      await page
        .getByRole("button", { name: "Star GPT-5.5 with its current effort and speed" })
        .click({ force: true });
      expect(JSON.parse(localStorage.getItem(STARRED_MODELS_STORAGE_KEY) ?? "[]")).toEqual([
        { provider: "codex", model: GPT_5_5, effort: "high", fastMode: false, thinking: null },
      ]);
      await page.getByRole("button", { name: "Remove GPT-5.5 from starred" }).click();
      expect(JSON.parse(localStorage.getItem(STARRED_MODELS_STORAGE_KEY) ?? "[]")).toEqual([]);
    } finally {
      await screen.unmount();
    }
  });

  it("stars the focused tile with S and reaches Add agent with Tab", async () => {
    const screen = await mountMenu({}, { reasoningEffort: "high" });
    try {
      const search = page.getByRole("searchbox", { name: "Search all models" });
      await expect.element(search).toHaveFocus();
      await userEvent.keyboard("{Tab}");
      await expect.element(railTab("Codex")).toHaveFocus();
      await userEvent.keyboard("{Tab}");
      await expect.element(page.getByRole("button", { name: "Add agent" })).toHaveFocus();

      (tile(/GPT-5\.5/u).element() as HTMLElement).focus();
      await userEvent.keyboard("s");
      expect(JSON.parse(localStorage.getItem(STARRED_MODELS_STORAGE_KEY) ?? "[]")).toEqual([
        { provider: "codex", model: GPT_5_5, effort: "high", fastMode: false, thinking: null },
      ]);
      expect(menuRoot()).not.toBeNull();
    } finally {
      await screen.unmount();
    }
  });

  it("keeps a retired preset removable while blocking clicks and shortcuts", async () => {
    const onProviderModelChange = vi.fn();
    const screen = await mountMenu(
      {
        onProviderModelChange,
        modelOptionsByProvider: {
          ...MODEL_OPTIONS_BY_PROVIDER,
          codex: [{ slug: GPT_5_5, name: "GPT-5.5" }],
        },
      },
      undefined,
      [{ provider: "codex", model: GPT_5_4, effort: "low", fastMode: null, thinking: null }],
    );
    try {
      const retired = tile(/GPT-5\.4, .*Unavailable/u);
      await expect.element(retired).toHaveAttribute("aria-disabled", "true");
      retired.element().dispatchEvent(new MouseEvent("click", { bubbles: true }));
      await userEvent.keyboard("{Control>}1{/Control}");
      expect(onProviderModelChange).not.toHaveBeenCalled();
      await page.getByRole("button", { name: "Remove GPT-5.4 from starred" }).click();
      expect(JSON.parse(localStorage.getItem(STARRED_MODELS_STORAGE_KEY) ?? "[]")).toEqual([]);
    } finally {
      await screen.unmount();
    }
  });
});

function shortcutHintCount(): number {
  return document.querySelectorAll('[data-model-menu] [data-slot="kbd"]').length;
}

describe("model menu search and shortcuts", () => {
  it("searches every agent, counts matches on the rail and shows the first agent with any", async () => {
    const screen = await mountMenu();
    try {
      await page.getByRole("searchbox", { name: "Search all models" }).fill("sonnet");
      await expect.element(tile(/Claude Sonnet 4\.6/u)).toBeVisible();
      await expect.element(railTab("Claude")).toHaveAttribute("aria-selected", "true");
      expect(
        railTab("Claude").element().querySelector("[data-model-match-count]")?.textContent,
      ).toBe("1");
      expect(railTab("Codex").element().querySelector("[data-model-match-count]")).toBeNull();
      expect(railTab("Codex").element().querySelector("svg.opacity-40")).not.toBeNull();
      await expect.element(page.getByText("1 match", { exact: true })).toBeVisible();

      await page.getByRole("button", { name: "Clear search" }).click();
      await expect.element(railTab("Codex")).toHaveAttribute("aria-selected", "true");
    } finally {
      await screen.unmount();
    }
  });

  it("says so when nothing matches anywhere", async () => {
    const screen = await mountMenu();
    try {
      await page.getByRole("searchbox", { name: "Search all models" }).fill("zzz");
      await expect.element(page.getByText("No models match “zzz”")).toBeVisible();
    } finally {
      await screen.unmount();
    }
  });

  it("shows the number hints only while the modifier is held", async () => {
    const screen = await mountMenu();
    const modifier = isMacNavigatorPlatform() ? "Meta" : "Control";
    try {
      await expect.element(tile(/GPT-5\.4/u)).toBeVisible();
      expect(shortcutHintCount()).toBe(0);
      await userEvent.keyboard(`{${modifier}>}`);
      await vi.waitFor(() => expect(shortcutHintCount()).toBe(4));
      await userEvent.keyboard(`{/${modifier}}`);
      await vi.waitFor(() => expect(shortcutHintCount()).toBe(0));
    } finally {
      await screen.unmount();
    }
  });

  it("picks the Nth tile with mod+digit", async () => {
    const onProviderModelChange = vi.fn();
    const screen = await mountMenu({ onProviderModelChange });
    try {
      await expect.element(tile(/GPT-5\.4/u)).toBeVisible();
      await userEvent.keyboard("{Control>}2{/Control}");
      expect(onProviderModelChange).toHaveBeenCalledWith("codex", GPT_5_4, { instanceId: "codex" });
    } finally {
      await screen.unmount();
    }
  });

  it("takes the top hit on Enter in the search field", async () => {
    const onProviderModelChange = vi.fn();
    const screen = await mountMenu({ onProviderModelChange });
    try {
      const search = page.getByRole("searchbox", { name: "Search all models" });
      await expect.element(search).toHaveFocus();
      await search.fill("5.4");
      await expect.element(tile(/GPT-5\.5/u)).not.toBeInTheDocument();
      await userEvent.keyboard("{Enter}");
      expect(onProviderModelChange).toHaveBeenCalledWith("codex", GPT_5_4, { instanceId: "codex" });
    } finally {
      await screen.unmount();
    }
  });
});

describe("model menu states", () => {
  it("shows tile skeletons while an empty catalog loads", async () => {
    const screen = await mountMenu({
      modelOptionsByProvider: EMPTY_BY_PROVIDER,
      loadingModelProviders: { codex: true },
    });
    try {
      await expect.element(page.getByRole("status", { name: "Loading models" })).toBeVisible();
      expect(document.querySelectorAll("[data-model-tile-skeleton]")).toHaveLength(6);
    } finally {
      await screen.unmount();
    }
  });

  it("puts a refresh failure and Retry in the tile header", async () => {
    const onRefreshModels = vi.fn().mockRejectedValue(new Error("offline"));
    const screen = await mountMenu({ onRefreshModels });
    try {
      await expect.element(page.getByText("Couldn’t update models.")).toBeVisible();
      const header = document.querySelector('[data-model-menu-region="header"]')!;
      expect(header.textContent).toContain("Couldn’t update models.");
      onRefreshModels.mockResolvedValue(undefined);
      await page.getByRole("button", { name: "Retry" }).click();
      await expect.element(page.getByText("Couldn’t update models.")).not.toBeInTheDocument();
      expect(onRefreshModels).toHaveBeenLastCalledWith("codex", "codex", "now");
    } finally {
      await screen.unmount();
    }
  });

  it("keeps the discovery error line", async () => {
    const screen = await mountMenu({
      discoveryErrorsByProvider: { codex: "Model discovery timed out." },
    });
    try {
      await expect.element(page.getByText("Model discovery timed out.")).toBeVisible();
    } finally {
      await screen.unmount();
    }
  });

  it("says when an account has no models", async () => {
    const screen = await mountMenu({ modelOptionsByProvider: EMPTY_BY_PROVIDER });
    try {
      await expect.element(page.getByText("No models found")).toBeVisible();
    } finally {
      await screen.unmount();
    }
  });

  it("explains an empty Starred", async () => {
    const screen = await mountMenu();
    try {
      await railTab("Starred").click();
      await expect.element(page.getByText(/^Star a model to pin it here/u)).toBeVisible();
    } finally {
      await screen.unmount();
    }
  });

  it("offers sign-in on the primary button for an account that is not signed in", async () => {
    const screen = await mountMenu({
      providers: [
        readyProvider("codex"),
        { ...WORK_ACCOUNT_STATUS, authStatus: "unauthenticated", message: "Run codex login." },
      ],
      providerInstances: CODEX_ACCOUNTS,
    });
    try {
      await railTab("Codex · Work").click();
      await expect
        .element(page.getByText("Sign in to Codex · Work to use its models"))
        .toBeVisible();
      await expect
        .element(page.getByRole("button", { name: "Sign in", exact: true }))
        .toBeVisible();
      expect(document.querySelector("[data-model-tile]")).toBeNull();
    } finally {
      await screen.unmount();
    }
  });

  it("offers provider setup for an account that needs more than a sign-in", async () => {
    const screen = await mountMenu({
      providers: [
        readyProvider("codex"),
        {
          ...WORK_ACCOUNT_STATUS,
          status: "error",
          available: false,
          message: "Codex CLI is not installed.",
        },
      ],
      providerInstances: CODEX_ACCOUNTS as ReadonlyArray<ProviderModelPickerInstance>,
      selectedProviderInstanceId: "codex" as ProviderInstanceId,
    });
    try {
      await railTab("Codex · Work").click();
      await expect.element(page.getByText("Codex CLI is not installed.")).toBeVisible();
      await expect.element(page.getByRole("button", { name: "Open provider setup" })).toBeVisible();
    } finally {
      await screen.unmount();
    }
  });
});
