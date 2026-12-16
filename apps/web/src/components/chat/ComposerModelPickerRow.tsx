// FILE: ComposerModelPickerRow.tsx
// Purpose: One model tile of the composer model menu — maker logo, name, context or preset
//   summary, mod+digit hint and star toggle.
// Layer: Chat composer presentation
// Depends on: composer trait resolution, starred model keys, and shared menu primitives.

import { type ProviderModelDescriptor } from "@spacevibe/contracts";

import { CheckIcon, SkillCubeIcon } from "~/lib/icons";
import { type StarredModel, starredModelSlotKey } from "~/lib/starredModels";
import { cn } from "~/lib/utils";
import { type ProviderOptions } from "../../providerModelOptions";
import {
  DeepSeekMark,
  GeminiMark,
  KimiMark,
  MetaMark,
  MiniMaxMark,
  MistralMark,
  NvidiaMark,
  QwenMark,
  ZaiMark,
} from "../modelMakerGlyphs";
import {
  ClaudeIcon,
  CursorIcon,
  GrokIcon,
  OpenAIIcon,
  type ProviderGlyph,
} from "../providerIconGlyphs";
import { ShortcutKbd } from "../ui/kbd";
import { Tooltip, TooltipPopup, TooltipTrigger } from "../ui/tooltip";
import { MenuItem } from "../ui/menu";
import {
  type ComposerModelPickerRow as PickerRow,
  composerModelDisplayName,
  type ModelMakerId,
  resolveModelMakerId,
  resolveModelMenuContextLabel,
  resolveStarredTraits,
} from "./ComposerModelPicker.logic";
import { getComposerTraitSelection } from "./composerTraits";
import { ModelStarButton } from "./ModelStarButton";
import { resolveRuntimeModelDescriptor } from "./runtimeModelCapabilities";
import { useTranslation } from "~/i18n";

const MODEL_MAKER_GLYPHS: Readonly<Record<ModelMakerId, ProviderGlyph>> = {
  anthropic: ClaudeIcon,
  cursor: CursorIcon,
  deepseek: DeepSeekMark,
  google: GeminiMark,
  meta: MetaMark,
  minimax: MiniMaxMark,
  mistral: MistralMark,
  moonshot: KimiMark,
  nvidia: NvidiaMark,
  openai: OpenAIIcon,
  qwen: QwenMark,
  xai: GrokIcon,
  zai: ZaiMark,
};

function ModelMakerLogo(props: { slug: string; name: string }) {
  const maker = resolveModelMakerId(props);
  // An unknown maker gets a neutral glyph: the agent's logo would claim the model is theirs.
  const Glyph = maker === null ? SkillCubeIcon : MODEL_MAKER_GLYPHS[maker];
  return (
    <Glyph
      aria-hidden="true"
      data-model-maker={maker ?? "unknown"}
      className="size-3.5 shrink-0 text-foreground opacity-100"
    />
  );
}

/** One model of the menu's grid: maker logo and name, then context (or a preset's summary). */
export function ComposerModelPickerTile(props: {
  row: PickerRow;
  /** "⌘1"-style hint while the modifier is held, otherwise null. */
  shortcutHint: string | null;
  providerOptions: ProviderOptions | undefined;
  runtimeModels: ReadonlyArray<ProviderModelDescriptor> | null | undefined;
  prompt: string;
  starredModelSlots: ReadonlySet<string>;
  onSelect: (row: PickerRow) => void;
  onToggleStar: (entry: StarredModel) => void;
  onUnstarModel: (entry: Pick<StarredModel, "provider" | "instanceId" | "model">) => void;
}) {
  const { t } = useTranslation();

  const { row } = props;
  const selection = getComposerTraitSelection(
    row.provider,
    row.model,
    props.prompt,
    props.providerOptions,
    resolveRuntimeModelDescriptor({
      provider: row.provider,
      model: row.model,
      runtimeModels: props.runtimeModels,
    }),
    t,
  );
  const starEntry: StarredModel = row.preset ?? {
    provider: row.provider,
    ...(row.instanceId ? { instanceId: row.instanceId } : {}),
    model: row.model,
    ...resolveStarredTraits(selection),
  };
  const starred = row.preset !== null || props.starredModelSlots.has(starredModelSlotKey(row));
  const detail = row.preset ? row.detail : resolveModelMenuContextLabel(selection);
  const disabled = row.selectableModel === null;

  return (
    <div className="group/model-tile relative min-w-0">
      <Tooltip>
        <TooltipTrigger
          render={
            <MenuItem
              data-model-tile=""
              aria-current={row.selected ? "true" : undefined}
              aria-keyshortcuts="S"
              aria-label={detail ? `${row.name}, ${detail}` : row.name}
              label={row.name}
              disabled={disabled}
              className={cn(
                // Important: the picker shell's size classes set a list row's height and padding.
                "flex h-auto min-h-12! flex-col items-stretch justify-between gap-0! rounded-md bg-[var(--color-background-button-secondary)] px-2! py-1.5!",
                "group-hover/model-tile:bg-open-item data-highlighted:bg-open-item",
                row.selected && "bg-open-item",
              )}
              // The picker decides whether a pick closes it.
              closeOnClick={false}
              onClick={() => props.onSelect(row)}
            />
          }
        >
          <span className="flex min-w-0 items-center gap-2 pe-5">
            <ModelMakerLogo slug={row.model} name={row.name} />
            <span className="min-w-0 truncate text-ui leading-tight text-foreground">
              {composerModelDisplayName(row.provider, row.name)}
            </span>
          </span>
          <span className="flex min-h-4 min-w-0 items-center justify-between gap-2">
            <span className="min-w-0 truncate text-ui-sm leading-tight text-[var(--color-text-foreground-secondary)]">
              {detail}
            </span>
            {row.selected || props.shortcutHint ? (
              <span className="flex shrink-0 items-center gap-1">
                {row.selected ? (
                  <CheckIcon aria-hidden="true" className="size-3.5 shrink-0 text-foreground" />
                ) : null}
                {props.shortcutHint ? (
                  <ShortcutKbd
                    shortcutLabel={props.shortcutHint}
                    className="h-4 min-w-4 rounded-md px-1 text-ui-sm"
                  />
                ) : null}
              </span>
            ) : null}
          </span>
        </TooltipTrigger>
        <TooltipPopup side="top" variant="picker">
          {row.name}
        </TooltipPopup>
      </Tooltip>
      {/* A sibling of the menu item, so a disabled preset can still be un-starred. */}
      <ModelStarButton
        starred={starred}
        iconClassName="size-3"
        className={cn(
          "absolute end-1 top-1 size-6 rounded-md pointer-coarse:after:absolute pointer-coarse:after:size-11",
          !starred &&
            "opacity-0 group-focus-within/model-tile:opacity-100 group-hover/model-tile:opacity-100 pointer-coarse:opacity-100",
        )}
        label={
          starred
            ? t("chat:removeFromStarred", { value0: row.name })
            : t("chat:starWithItsCurrentEffortAndSpeed", { value0: row.name })
        }
        onToggle={() =>
          row.preset === null && starred ? props.onUnstarModel(row) : props.onToggleStar(starEntry)
        }
      />
    </div>
  );
}
