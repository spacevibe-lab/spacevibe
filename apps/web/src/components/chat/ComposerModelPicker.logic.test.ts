import { describe, expect, it } from "vitest";

import {
  normalizeStarredModels,
  starredModelKey,
  toggleStarredModel,
  unstarModel,
  type StarredModel,
} from "~/lib/starredModels";
import {
  buildProviderTabRows,
  buildStarredModelOptionsPatch,
  buildStarredTabRows,
  composerModelDisplayName,
  modelMenuEffortShortLabel,
  modelPickerShortcutRowIndex,
  resolveModelMakerId,
  resolveModelMenuContextLabel,
  resolveModelMenuDisplayTab,
  resolveModelMenuEffortBar,
  resolveModelMenuGridStep,
} from "./ComposerModelPicker.logic";
import { getComposerTraitSelection } from "./composerTraits";

const CODEX_HIGH_FAST: StarredModel = {
  provider: "codex",
  model: "gpt-5.5",
  effort: "high",
  fastMode: true,
  thinking: null,
};

describe("starred model presets", () => {
  it("skips traits the target model does not expose", () => {
    const selection = getComposerTraitSelection("codex", "gpt-5.5", "", undefined);
    expect(
      buildStarredModelOptionsPatch({
        provider: "codex",
        selection,
        starred: { effort: "not-a-level", fastMode: null, thinking: false },
      }),
    ).toEqual({});
  });

  it("keeps one star per model + traits combination", () => {
    const lowEffort = { ...CODEX_HIGH_FAST, effort: "low" };
    const both = toggleStarredModel(toggleStarredModel([], CODEX_HIGH_FAST), lowEffort);
    expect(both.map(starredModelKey)).toEqual([
      starredModelKey(CODEX_HIGH_FAST),
      starredModelKey(lowEffort),
    ]);
    expect(toggleStarredModel(both, CODEX_HIGH_FAST)).toEqual([lowEffort]);
  });

  it("unstars every preset of a model and keeps the provider's other models", () => {
    const lowEffort = { ...CODEX_HIGH_FAST, effort: "low" };
    const otherModel = { ...CODEX_HIGH_FAST, model: "gpt-5.4" };
    expect(unstarModel([CODEX_HIGH_FAST, otherModel, lowEffort], CODEX_HIGH_FAST)).toEqual([
      otherModel,
    ]);
  });

  it("drops stored entries for unknown providers and duplicates", () => {
    expect(
      normalizeStarredModels([
        CODEX_HIGH_FAST,
        CODEX_HIGH_FAST,
        { ...CODEX_HIGH_FAST, provider: "retired-provider" },
      ]),
    ).toEqual([CODEX_HIGH_FAST]);
  });
});

describe("account-scoped starred presets", () => {
  const WORK_HIGH_FAST: StarredModel = { ...CODEX_HIGH_FAST, instanceId: "codex_work" };

  it("stars the same model and traits separately per account", () => {
    const both = toggleStarredModel(toggleStarredModel([], CODEX_HIGH_FAST), WORK_HIGH_FAST);
    expect(both).toEqual([CODEX_HIGH_FAST, WORK_HIGH_FAST]);
    expect(unstarModel(both, WORK_HIGH_FAST)).toEqual([CODEX_HIGH_FAST]);
  });

  it("stores the default account implicitly so older presets keep their meaning", () => {
    expect(normalizeStarredModels([{ ...CODEX_HIGH_FAST, instanceId: "codex" }])).toEqual([
      CODEX_HIGH_FAST,
    ]);
    expect(starredModelKey({ ...CODEX_HIGH_FAST, instanceId: "codex" })).toBe(
      starredModelKey(CODEX_HIGH_FAST),
    );
  });

  it("builds starred rows from each account's catalog and labels non-default accounts", () => {
    const rows = buildStarredTabRows({
      starredModels: [CODEX_HIGH_FAST, WORK_HIGH_FAST],
      modelOptionsFor: (_provider, instanceId) =>
        instanceId === "codex_work"
          ? [{ slug: "gpt-5.5", name: "GPT-5.5 (work)" }]
          : [{ slug: "gpt-5.5", name: "GPT-5.5" }],
      accountLabelFor: (instanceId) => (instanceId === "codex_work" ? "Work" : undefined),
      query: "",
      current: {
        provider: "codex",
        instanceId: "codex_work",
        model: "gpt-5.5",
        effort: "high",
        fastMode: true,
        thinking: null,
      },
      effortLevelsFor: () => [],
    });

    expect(rows.map((row) => [row.instanceId, row.name, row.selected])).toEqual([
      [undefined, "GPT-5.5", false],
      ["codex_work", "GPT-5.5 (work)", true],
    ]);
    expect(rows[1]?.detail?.startsWith("Work")).toBe(true);
  });

  it("matches a query across provider and account when no provider label is passed", () => {
    const rows = buildStarredTabRows({
      starredModels: [CODEX_HIGH_FAST, WORK_HIGH_FAST],
      modelOptionsFor: () => [{ slug: "gpt-5.5", name: "GPT-5.5" }],
      accountLabelFor: (instanceId) => (instanceId === "codex_work" ? "Work" : undefined),
      query: "codex work",
      current: {
        provider: "codex",
        instanceId: "codex",
        model: "gpt-5.5",
        effort: "high",
        fastMode: true,
        thinking: null,
      },
      effortLevelsFor: () => [],
    });

    expect(rows.map((row) => row.instanceId)).toEqual(["codex_work"]);
  });
});

describe("OMP picker rows", () => {
  it("does not reinterpret another provider's opaque role: model id", () => {
    const customOption = { slug: "role:custom", name: "Private Model", isCustom: true };
    expect(
      buildProviderTabRows({
        provider: "pi",
        instanceId: "pi_work",
        options: [customOption],
        query: "",
        selectedModel: "role:custom",
      })[0],
    ).toMatchObject({
      provider: "pi",
      instanceId: "pi_work",
      model: "role:custom",
      selectableModel: "role:custom",
      selected: true,
    });
  });

  it("selects the concrete catalog model on its own account without carrying role metadata", () => {
    const legacyOption = {
      slug: "upstream/catalog-model",
      name: "Catalog Model",
      upstreamProviderId: "upstream",
      upstreamProviderName: "Upstream",
      role: { name: "smol", model: "different/model", thinkingLevel: "high" },
    };
    expect(
      buildProviderTabRows({
        provider: "omp",
        instanceId: "omp_work",
        options: [legacyOption],
        query: "",
        selectedModel: "role:smol",
      }),
    ).toEqual([
      {
        key: "omp_work:upstream/catalog-model",
        provider: "omp",
        instanceId: "omp_work",
        model: "upstream/catalog-model",
        selectableModel: "upstream/catalog-model",
        name: "Catalog Model",
        detail: null,
        selected: false,
        groupLabel: "Upstream",
        preset: null,
      },
    ]);
  });

  it("marks stale starred role keys unavailable rather than ranking a replacement", () => {
    const role = {
      ...CODEX_HIGH_FAST,
      provider: "omp" as const,
      model: "role:smol",
      instanceId: "omp_work",
    };
    const customPlaceholder = { slug: "role:smol", name: "Role Smol", isCustom: true };
    const rows = buildStarredTabRows({
      starredModels: [role],
      modelOptionsFor: () => [
        customPlaceholder,
        { slug: "upstream/catalog-model", name: "Catalog Model" },
      ],
      query: "",
      current: { ...role, instanceId: "omp_work" },
      effortLevelsFor: () => [],
    });
    expect(rows[0]).toMatchObject({
      provider: "omp",
      instanceId: "omp_work",
      model: "role:smol",
      selectableModel: null,
      detail: "Unavailable",
      selected: false,
    });
    expect(
      buildProviderTabRows({
        provider: "omp",
        options: [customPlaceholder],
        query: "",
        selectedModel: "role:smol",
      })[0]?.selectableModel,
    ).toBeNull();
  });
});

describe("modelPickerShortcutRowIndex", () => {
  const base = { metaKey: false, ctrlKey: false, altKey: false, shiftKey: false };

  it("maps mod+digit to a zero-based row", () => {
    expect(modelPickerShortcutRowIndex({ ...base, key: "1", metaKey: true })).toBe(0);
    expect(modelPickerShortcutRowIndex({ ...base, key: "9", ctrlKey: true })).toBe(8);
  });

  it("ignores bare digits and other chords", () => {
    expect(modelPickerShortcutRowIndex({ ...base, key: "1" })).toBeNull();
    expect(modelPickerShortcutRowIndex({ ...base, key: "0", metaKey: true })).toBeNull();
    expect(
      modelPickerShortcutRowIndex({ ...base, key: "2", metaKey: true, altKey: true }),
    ).toBeNull();
  });
});

describe("composerModelDisplayName", () => {
  it("drops the family prefix the provider icon already shows", () => {
    expect(composerModelDisplayName("claudeAgent", "Claude Opus 5")).toBe("Opus 5");
    expect(composerModelDisplayName("codex", "GPT-6 Astra")).toBe("6 Astra");
    expect(composerModelDisplayName("codex", "GPT-5.3-Codex")).toBe("5.3-Codex");
  });

  it("keeps names without the prefix, bare family names, and gateway models", () => {
    expect(composerModelDisplayName("codex", "codex-mini-latest")).toBe("codex-mini-latest");
    expect(composerModelDisplayName("claudeAgent", "Claude")).toBe("Claude");
    expect(composerModelDisplayName("cursor", "Claude 4 Sonnet")).toBe("Claude 4 Sonnet");
    expect(composerModelDisplayName("opencode", "GPT-5")).toBe("GPT-5");
  });
});

describe("model menu makers", () => {
  it.each([
    ["gpt-5.5", "GPT-5.5", "openai"],
    ["claude-opus-4-8", "Claude Opus 4.8", "anthropic"],
    ["gemini-3-pro", "Gemini 3 Pro", "google"],
    ["grok-4", "Grok 4", "xai"],
    ["openrouter/deepseek/deepseek-v4", "DeepSeek V4", "deepseek"],
    ["kimi-k2.5", "Kimi K2.5", "moonshot"],
  ])("resolves %s", (slug, name, maker) => {
    expect(resolveModelMakerId({ slug, name })).toBe(maker);
  });

  it("returns null for a maker it does not know, so the tile draws the neutral glyph", () => {
    expect(resolveModelMakerId({ slug: "private-model", name: "Private Model" })).toBeNull();
  });
});

describe("resolveModelMenuContextLabel", () => {
  const base = {
    caps: {},
    contextWindow: null,
    contextWindowDescriptor: null,
    contextWindowOptions: [],
  };
  const label = (patch: object) =>
    resolveModelMenuContextLabel({ ...base, ...patch } as unknown as Parameters<
      typeof resolveModelMenuContextLabel
    >[0]);

  it("prefers the selected context-window option", () => {
    expect(
      label({
        contextWindow: "1m",
        contextWindowDescriptor: { id: "contextWindow" },
        contextWindowOptions: [{ value: "1m", label: "1m" }],
      }),
    ).toBe("1M");
  });

  it("falls back to the reported token count", () => {
    expect(label({ caps: { contextWindowTokens: 200_000 } })).toBe("200K");
    expect(label({ caps: { contextWindowTokens: 1_000_000 } })).toBe("1M");
  });

  it("shows nothing when the model reports no size", () => {
    expect(label({})).toBeNull();
  });
});

const levels = (...values: string[]) => values.map((value) => ({ value, label: value }));

describe("resolveModelMenuEffortBar", () => {
  const selection = (
    values: string[],
    patch: Partial<Parameters<typeof resolveModelMenuEffortBar>[1]> = {},
  ): Parameters<typeof resolveModelMenuEffortBar>[1] => ({
    effort: "medium",
    effortLevels: levels(...values),
    promptInjectedValues: [],
    ultrathinkPromptControlled: false,
    ...patch,
  });

  it("draws one segment per API level", () => {
    const bar = resolveModelMenuEffortBar("codex", selection(["low", "medium", "high"]));
    expect(bar?.steps.map((level) => level.value)).toEqual(["low", "medium", "high"]);
    expect(bar?.extras).toEqual([]);
    expect(bar?.locked).toBe(false);
  });

  it("moves prompt and mode efforts behind the Ultra segment", () => {
    const bar = resolveModelMenuEffortBar(
      "claudeAgent",
      selection(["low", "high", "ultrathink", "ultracode"], {
        promptInjectedValues: ["ultrathink"],
      }),
    );
    expect(bar?.steps.map((level) => level.value)).toEqual(["low", "high"]);
    expect(bar?.extras.map((level) => level.value)).toEqual(["ultrathink", "ultracode"]);
  });

  it("locks on the pinned level while Ultrathink is in the prompt", () => {
    const bar = resolveModelMenuEffortBar(
      "claudeAgent",
      selection(["low", "high", "ultrathink"], {
        promptInjectedValues: ["ultrathink"],
        ultrathinkPromptControlled: true,
      }),
    );
    expect(bar?.activeValue).toBe("ultrathink");
    expect(bar?.locked).toBe(true);
  });

  it("leaves OpenCode, empty ladders and over-long ladders as trait rows", () => {
    expect(resolveModelMenuEffortBar("opencode", selection(["low", "high"]))).toBeNull();
    expect(resolveModelMenuEffortBar("codex", selection([]))).toBeNull();
    expect(
      resolveModelMenuEffortBar("codex", selection(["a", "b", "c", "d", "e", "f", "g", "h"])),
    ).toBeNull();
  });
});

describe("modelMenuEffortShortLabel", () => {
  const translate = ((key: string) => key) as unknown as Parameters<
    typeof modelMenuEffortShortLabel
  >[1];

  it("shortens the long standard labels", () => {
    expect(modelMenuEffortShortLabel({ value: "medium", label: "Medium" }, translate)).toBe(
      "chat:modelMenuEffortShortMedium",
    );
    expect(modelMenuEffortShortLabel({ value: "xhigh", label: "Extra High" }, translate)).toBe(
      "chat:modelMenuEffortShortExtraHigh",
    );
  });

  it("keeps a provider's own label for the same value", () => {
    expect(modelMenuEffortShortLabel({ value: "medium", label: "Balanced" }, translate)).toBe(
      "Balanced",
    );
    expect(modelMenuEffortShortLabel({ value: "high", label: "High" }, translate)).toBe("High");
  });
});

const counts = (values: Record<string, number>) => (tab: string) => values[tab] ?? 0;

describe("resolveModelMenuDisplayTab", () => {
  const order = ["starred", "codex", "claude"] as const;

  it("stays on the open tab while it has matches", () => {
    expect(
      resolveModelMenuDisplayTab({
        tab: "codex",
        order,
        countFor: counts({ codex: 1, claude: 3 }),
      }),
    ).toBe("codex");
  });

  it("moves to the first tab with matches", () => {
    expect(
      resolveModelMenuDisplayTab<(typeof order)[number]>({
        tab: "codex",
        order,
        countFor: counts({ claude: 3 }),
      }),
    ).toBe("claude");
  });

  it("stays put when nothing matches anywhere", () => {
    expect(resolveModelMenuDisplayTab({ tab: "codex", order, countFor: counts({}) })).toBe("codex");
  });
});

describe("resolveModelMenuGridStep", () => {
  // Two columns, then a group label gap before the last, lone tile.
  const tiles = [
    { top: 0, left: 0 },
    { top: 0, left: 200 },
    { top: 50, left: 0 },
    { top: 50, left: 200 },
    { top: 130, left: 0 },
  ];

  it.each([
    [0, "ArrowRight", 1],
    [0, "ArrowDown", 2],
    [1, "ArrowDown", 3],
    [3, "ArrowDown", 4],
    [4, "ArrowDown", 4],
    [4, "ArrowUp", 2],
    [3, "ArrowUp", 1],
    [2, "ArrowLeft", 1],
    [0, "ArrowLeft", 0],
    [4, "ArrowRight", 4],
    [2, "Home", 0],
    [2, "End", 4],
  ] as const)("from %i with %s goes to %i", (index, key, expected) => {
    expect(resolveModelMenuGridStep(tiles, index, key)).toBe(expected);
  });

  it("leaves the grid going up from the first row", () => {
    expect(resolveModelMenuGridStep(tiles, 1, "ArrowUp")).toBeNull();
  });

  it("starts at the first tile when none is focused", () => {
    expect(resolveModelMenuGridStep(tiles, -1, "ArrowDown")).toBe(0);
    expect(resolveModelMenuGridStep([], -1, "ArrowDown")).toBeNull();
  });
});
