// FILE: ComposerModelPicker.logic.ts
// Purpose: Pure helpers turning composer trait state into starred presets and back.
// Layer: Chat composer state helpers
// Depends on: composer trait resolution and the starred model storage shape.

import {
  CLAUDE_CODE_MODE_OPTIONS,
  type ModelSlug,
  type ProviderInstanceId,
  type ProviderKind,
} from "@spacevibe/contracts";
import { resolveSelectableModel } from "@spacevibe/shared/model";

import { t } from "~/i18n";
import { type StarredModel, starredModelInstanceId, starredModelKey } from "~/lib/starredModels";
import {
  formatProviderModelOptionName,
  getOmpModelSelectionIssue,
  groupProviderModelOptions,
  type ProviderModelOption,
} from "../../providerModelOptions";
import {
  type getComposerTraitSelection,
  planComposerEffortChange,
  supportsComposerFastModeControl,
} from "./composerTraits";

type ComposerTraitSelection = ReturnType<typeof getComposerTraitSelection>;
type StarredTraits = Pick<StarredModel, "effort" | "fastMode" | "serviceTier" | "thinking">;

/** Tab id of the starred presets list; every other tab id is a provider account
 *  (instance id; a provider's default account shares the provider id). */
// The colon keeps it outside the account id alphabet, so no account can claim it.
export const STARRED_TAB = ":starred";
export type ComposerModelPickerTab = typeof STARRED_TAB | ProviderInstanceId;

// First-party family prefix each provider's icon already stands for.
const COMPOSER_MODEL_FAMILY_PREFIX_BY_PROVIDER: Partial<Record<ProviderKind, RegExp>> = {
  claudeAgent: /^claude\s+(?=\S)/iu,
  codex: /^gpt-(?=\S)/iu,
};

/**
 * Model name as the composer shows it beside its provider icon: the family prefix repeats
 * the icon, so "Claude Opus 5" reads "Opus 5" and "GPT-5.5" reads "5.5". Gateways (Cursor,
 * OpenCode, …) keep full names, since their icon names the gateway and not the family.
 * Display only: search and accessible labels keep the full name.
 */
export function composerModelDisplayName(provider: ProviderKind, name: string): string {
  const prefix = COMPOSER_MODEL_FAMILY_PREFIX_BY_PROVIDER[provider];
  return prefix ? name.replace(prefix, "") : name;
}

/** Marks the open picker so global mod+digit handlers (thread jump) yield to its rows. */
export const MODEL_PICKER_POPUP_ATTRIBUTE = "data-model-picker-popup";

export function isModelPickerShortcutScopeActive(): boolean {
  return (
    typeof document !== "undefined" &&
    document.querySelector(`[${MODEL_PICKER_POPUP_ATTRIBUTE}]`) !== null
  );
}

/** Rows beyond this index get no ⌘N hint. */
export const MODEL_PICKER_SHORTCUT_ROW_LIMIT = 9;

// Snapshot the traits a star should restore. Controls the model does not expose stay
// `null` so applying the preset never invents an option the provider would reject.
export function resolveStarredTraits(
  selection: Pick<
    ComposerTraitSelection,
    | "caps"
    | "effort"
    | "effortLevels"
    | "fastModeDescriptor"
    | "fastModeEnabled"
    | "supportsUltrafastMode"
    | "ultrafastModeEnabled"
    | "thinkingEnabled"
  >,
): StarredTraits {
  return {
    effort: selection.effortLevels.length > 0 ? selection.effort : null,
    fastMode:
      supportsComposerFastModeControl(selection) || selection.supportsUltrafastMode
        ? selection.fastModeEnabled
        : null,
    ...(selection.ultrafastModeEnabled ? { serviceTier: "ultrafast" } : {}),
    thinking: selection.thinkingEnabled,
  };
}

// Option patch that restores a preset's traits on its model. `selection` must be the
// target model's trait selection so option ids and supported levels come from it.
export function buildStarredModelOptionsPatch(input: {
  provider: ProviderKind;
  selection: ComposerTraitSelection;
  starred: StarredTraits;
}): Record<string, unknown> {
  const { provider, selection, starred } = input;
  const patch: Record<string, unknown> = {};
  if (starred.effort !== null) {
    const plan = planComposerEffortChange({
      provider,
      // A preset is applied independently of the prompt's Ultrathink lock.
      selection: { ...selection, ultrathinkPromptControlled: false },
      prompt: "",
      value: starred.effort,
    });
    if (plan?.kind === "options") {
      Object.assign(patch, plan.patch);
    }
  }
  if (provider === "codex" && starred.serviceTier === "ultrafast") {
    if (selection.supportsUltrafastMode) patch.serviceTier = starred.serviceTier;
    else patch.fastMode = false;
  } else if (
    starred.fastMode !== null &&
    (supportsComposerFastModeControl(selection) ||
      (starred.fastMode === false && selection.supportsUltrafastMode))
  ) {
    patch.fastMode = starred.fastMode;
  }
  if (starred.thinking !== null && selection.thinkingEnabled !== null) {
    patch.thinking = starred.thinking;
  }
  return patch;
}

// "High · Fast" style summary of a preset, labelled through the target model's ladder.
export function formatStarredTraitsLabel(
  starred: StarredTraits,
  effortLevels: ComposerTraitSelection["effortLevels"],
): string {
  const effortLabel =
    starred.effort !== null
      ? (effortLevels.find((level) => level.value === starred.effort)?.label ?? starred.effort)
      : null;
  return [
    effortLabel,
    effortLabel === null && starred.thinking !== null
      ? `Thinking ${starred.thinking ? "On" : "Off"}`
      : null,
    starred.serviceTier === "ultrafast"
      ? t("chat:traitsPicker_ultrafast")
      : starred.fastMode
        ? "Fast"
        : null,
  ]
    .filter((part): part is string => part !== null)
    .join(" · ");
}

// A preset counts as "current" when every trait it pins matches the composer's.
export function starredTraitsMatch(starred: StarredTraits, current: StarredTraits): boolean {
  return (
    (starred.effort === null || starred.effort === current.effort) &&
    (starred.serviceTier || starred.fastMode !== null
      ? starred.serviceTier === current.serviceTier && starred.fastMode === current.fastMode
      : true) &&
    (starred.thinking === null || starred.thinking === current.thinking)
  );
}

// One row of the picker list, already resolved to what selecting it commits.
export type ComposerModelPickerRow = {
  key: string;
  provider: ProviderKind;
  /** Non-default account the row runs in; undefined means the default account. */
  instanceId?: string;
  model: string;
  selectableModel: ModelSlug | null;
  name: string;
  /** Muted text after the name: the trait summary of a starred preset. */
  detail: string | null;
  selected: boolean;
  groupLabel: string | null;
  /** Present on starred rows: the preset to restore and to un-star. */
  preset: StarredModel | null;
};

export function buildProviderTabRows(input: {
  provider: ProviderKind;
  /** The tab's selected account; the default account is left implicit. */
  instanceId?: string;
  options: ReadonlyArray<ProviderModelOption>;
  query: string;
  selectedModel: string | null;
}): ComposerModelPickerRow[] {
  const { provider, query } = input;
  const filteredOptions =
    query.length > 0
      ? input.options.filter((option) =>
          // Descriptions are not shown, so they must not produce invisible matches.
          [option.name, option.slug, option.upstreamProviderName, option.upstreamProviderId]
            .join(" ")
            .toLowerCase()
            .includes(query),
        )
      : input.options;
  return groupProviderModelOptions(filteredOptions).flatMap((group) =>
    group.options.map((option) => ({
      key: `${input.instanceId ?? provider}:${option.slug}`,
      provider,
      ...(input.instanceId && input.instanceId !== provider
        ? { instanceId: input.instanceId }
        : {}),
      model: option.slug,
      selectableModel:
        provider === "omp" && getOmpModelSelectionIssue(option.slug, input.options)
          ? null
          : option.slug,
      name: option.name,
      detail: null,
      selected: option.slug === input.selectedModel,
      groupLabel: group.label,
      preset: null,
    })),
  );
}

export function buildStarredTabRows(input: {
  starredModels: ReadonlyArray<StarredModel>;
  /** Model catalog of one account (instance id; the default shares the provider id). */
  modelOptionsFor: (
    provider: ProviderKind,
    instanceId: string,
  ) => ReadonlyArray<ProviderModelOption>;
  /** Name of the account a preset runs in; undefined while its provider has only one. */
  accountLabelFor?: (instanceId: string) => string | undefined;
  /** Agent name that leads a preset's summary; omitted where a provider icon names it. */
  providerLabelFor?: (provider: ProviderKind) => string | undefined;
  query: string;
  current: { provider: ProviderKind; instanceId: string; model: string } & StarredTraits;
  effortLevelsFor: (
    provider: ProviderKind,
    model: string,
    instanceId: string,
  ) => ComposerTraitSelection["effortLevels"];
  supportsUltrafastFor?: (model: string, instanceId: string) => boolean;
}): ComposerModelPickerRow[] {
  return input.starredModels.flatMap((entry) => {
    const instanceId = starredModelInstanceId(entry);
    const options = input.modelOptionsFor(entry.provider, instanceId);
    const accountLabel = input.accountLabelFor?.(instanceId);
    const providerLabel = input.providerLabelFor?.(entry.provider);
    const selectableModel =
      entry.provider === "omp" && getOmpModelSelectionIssue(entry.model, options)
        ? null
        : resolveSelectableModel(entry.provider, entry.model, options);
    const name =
      options.find((option) => option.slug === selectableModel)?.name ??
      formatProviderModelOptionName({ provider: entry.provider, slug: entry.model });
    if (
      input.query.length > 0 &&
      ![name, entry.model, entry.provider, providerLabel, accountLabel]
        .filter(Boolean)
        .join(" ")
        .toLowerCase()
        .includes(input.query)
    ) {
      return [];
    }
    const traitsLabel = formatStarredTraitsLabel(
      entry.serviceTier && !input.supportsUltrafastFor?.(entry.model, instanceId)
        ? { ...entry, serviceTier: undefined }
        : entry,
      input.effortLevelsFor(entry.provider, entry.model, instanceId),
    );
    return [
      {
        key: starredModelKey(entry),
        provider: entry.provider,
        ...(instanceId !== entry.provider ? { instanceId } : {}),
        model: entry.model,
        selectableModel,
        name,
        detail:
          selectableModel === null
            ? "Unavailable"
            : [providerLabel, accountLabel, traitsLabel].filter(Boolean).join(" · ") || null,
        selected:
          selectableModel !== null &&
          entry.provider === input.current.provider &&
          instanceId === input.current.instanceId &&
          selectableModel === input.current.model &&
          starredTraitsMatch(entry, input.current),
        groupLabel: null,
        preset: entry,
      },
    ];
  });
}

// Index (0-based) of the picker row a mod+digit chord addresses, or null.
export function modelPickerShortcutRowIndex(event: {
  key: string;
  metaKey: boolean;
  ctrlKey: boolean;
  altKey: boolean;
  shiftKey: boolean;
}): number | null {
  if (!(event.metaKey || event.ctrlKey) || event.altKey || event.shiftKey) return null;
  if (!/^[1-9]$/u.test(event.key)) return null;
  return Number(event.key) - 1;
}

// ── Model menu ───────────────────────────────────────────────────────────────────────

/** Who trains a model, as far as its id and name tell. Drives the logo before its name. */
export type ModelMakerId =
  | "anthropic"
  | "cursor"
  | "deepseek"
  | "google"
  | "meta"
  | "minimax"
  | "mistral"
  | "moonshot"
  | "nvidia"
  | "openai"
  | "qwen"
  | "xai"
  | "zai";

// First match wins, so makers whose models carry another maker's word come first.
const MODEL_MAKER_PATTERNS: ReadonlyArray<readonly [ModelMakerId, RegExp]> = [
  ["cursor", /(?:^|[^a-z])composer(?:[^a-z]|$)/u],
  ["deepseek", /deepseek/u],
  ["qwen", /qwen|qwq/u],
  ["moonshot", /kimi|moonshot/u],
  ["minimax", /minimax/u],
  ["zai", /(?:^|[^a-z])(?:glm|z-ai|zai|zhipu)/u],
  ["nvidia", /nemotron|nvidia/u],
  ["meta", /llama/u],
  ["mistral", /mistral|devstral|codestral|magistral/u],
  ["google", /gemini|gemma/u],
  ["xai", /grok/u],
  ["anthropic", /claude|(?:^|[^a-z])(?:opus|sonnet|haiku|fable)(?:[^a-z]|$)/u],
  ["openai", /(?:^|[^a-z])(?:gpt|codex|openai)|(?:^|[^a-z0-9])o[134](?:[^a-z0-9]|$)/u],
];

/** Null when nothing in the id or name names a maker; the menu then draws a neutral glyph. */
export function resolveModelMakerId(input: { slug: string; name: string }): ModelMakerId | null {
  const text = `${input.slug} ${input.name}`.toLowerCase();
  return MODEL_MAKER_PATTERNS.find(([, pattern]) => pattern.test(text))?.[0] ?? null;
}

/** Context size on a tile's second line ("1M", "200K"); null when the model reports none. */
export function resolveModelMenuContextLabel(
  selection: Pick<
    ComposerTraitSelection,
    "caps" | "contextWindow" | "contextWindowDescriptor" | "contextWindowOptions"
  >,
): string | null {
  if (selection.contextWindowDescriptor?.id === "contextWindow" && selection.contextWindow) {
    const label =
      selection.contextWindowOptions.find((option) => option.value === selection.contextWindow)
        ?.label ?? selection.contextWindow;
    return /^\d+(?:\.\d+)?[km]$/iu.test(label) ? label.toUpperCase() : label;
  }
  const tokens = selection.caps.contextWindowTokens;
  if (!tokens) return null;
  return tokens >= 1_000_000
    ? `${Number((tokens / 1_000_000).toFixed(1))}M`
    : `${Math.round(tokens / 1_000)}K`;
}

type EffortLevel = ComposerTraitSelection["effortLevels"][number];

export type ModelMenuEffortBar = {
  /** API effort levels, one segment each. */
  steps: ReadonlyArray<EffortLevel>;
  /** Prompt and mode efforts (Ultrathink, Ultracode), behind the last "Ultra" segment. */
  extras: ReadonlyArray<EffortLevel>;
  activeValue: string | null;
  /** Ultrathink is pinned by the prompt; the bar is read-only until it is removed. */
  locked: boolean;
};

// Seven short labels are what fits between Fast and reset at 480px.
const MODEL_MENU_EFFORT_BAR_MAX_STEPS = 7;

/** Null when the model's effort is not a segmented bar: no ladder, OpenCode variants, or a
 *  ladder too long to draw as segments. Those stay a "<Trait> … value" row. */
export function resolveModelMenuEffortBar(
  provider: ProviderKind,
  selection: Pick<
    ComposerTraitSelection,
    "effort" | "effortLevels" | "promptInjectedValues" | "ultrathinkPromptControlled"
  >,
): ModelMenuEffortBar | null {
  if (provider === "opencode" || selection.effortLevels.length === 0) return null;
  const modeValues = new Set<string>(CLAUDE_CODE_MODE_OPTIONS);
  const isExtra = (level: EffortLevel) =>
    selection.promptInjectedValues.includes(level.value) || modeValues.has(level.value);
  const steps = selection.effortLevels.filter((level) => !isExtra(level));
  if (steps.length === 0 || steps.length > MODEL_MENU_EFFORT_BAR_MAX_STEPS) return null;
  const pinned = selection.ultrathinkPromptControlled
    ? selection.effortLevels.find((level) => selection.promptInjectedValues.includes(level.value))
    : undefined;
  return {
    steps,
    extras: selection.effortLevels.filter(isExtra),
    activeValue: pinned?.value ?? selection.effort,
    locked: selection.ultrathinkPromptControlled,
  };
}

// Only SpaceVibe's own long words are shortened; a provider's custom label stays as sent.
const MODEL_MENU_SHORT_EFFORT_LABELS: Readonly<
  Record<string, { full: ReadonlyArray<string>; key: string }>
> = {
  minimal: { full: ["Minimal"], key: "chat:modelMenuEffortShortMinimal" },
  medium: { full: ["Medium"], key: "chat:modelMenuEffortShortMedium" },
  xhigh: { full: ["Extra High"], key: "chat:modelMenuEffortShortExtraHigh" },
  max: { full: ["Maximum"], key: "chat:effortMax" },
};

export function modelMenuEffortShortLabel(
  level: Pick<EffortLevel, "value" | "label">,
  translate: typeof t = t,
): string {
  const short = MODEL_MENU_SHORT_EFFORT_LABELS[level.value];
  return short?.full.includes(level.label) ? translate(short.key) : level.label;
}

/** The rail entry whose tiles show while searching: the open one while it has matches,
 *  otherwise the first that does. */
export function resolveModelMenuDisplayTab<Tab extends string>(input: {
  tab: Tab;
  order: ReadonlyArray<Tab>;
  countFor: (tab: Tab) => number;
}): Tab {
  if (input.countFor(input.tab) > 0) return input.tab;
  return input.order.find((tab) => input.countFor(tab) > 0) ?? input.tab;
}

export type ModelMenuGridKey =
  | "ArrowUp"
  | "ArrowDown"
  | "ArrowLeft"
  | "ArrowRight"
  | "Home"
  | "End";

/**
 * Index of the tile an arrow key moves to, from the tiles' rendered positions, so it holds
 * for one column, two columns and group labels between rows. Null means the key leaves the
 * grid (up from the first row); the edges otherwise stay put.
 */
export function resolveModelMenuGridStep(
  tiles: ReadonlyArray<{ top: number; left: number }>,
  index: number,
  key: ModelMenuGridKey,
): number | null {
  const current = tiles[index];
  if (!current) return tiles.length > 0 ? 0 : null;
  switch (key) {
    case "Home":
      return 0;
    case "End":
      return tiles.length - 1;
    case "ArrowLeft":
      return Math.max(index - 1, 0);
    case "ArrowRight":
      return Math.min(index + 1, tiles.length - 1);
    case "ArrowUp":
    case "ArrowDown": {
      const direction = key === "ArrowDown" ? 1 : -1;
      // Sub-pixel layout can put two tiles of one row a fraction apart.
      const beyond = tiles.filter((tile) => (tile.top - current.top) * direction > 1);
      if (beyond.length === 0) return key === "ArrowUp" ? null : index;
      const rowTop =
        direction > 0
          ? Math.min(...beyond.map((t) => t.top))
          : Math.max(...beyond.map((t) => t.top));
      let best = index;
      let bestDistance = Number.POSITIVE_INFINITY;
      tiles.forEach((tile, candidate) => {
        if (Math.abs(tile.top - rowTop) > 1) return;
        const distance = Math.abs(tile.left - current.left);
        if (distance < bestDistance) {
          best = candidate;
          bestDistance = distance;
        }
      });
      return best;
    }
  }
}
