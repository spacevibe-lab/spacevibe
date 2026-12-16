// FILE: ComposerEffortSliderCard.tsx
// Purpose: Slider-style effort control for the composer model picker's footer (fast toggle,
//   effort label, reset, and a stepped slider).
// Layer: Chat composer presentation
// Depends on: shared trait resolution + effort-change planning, the trait commit hook,
//   the shared effort wheel hook, and the shared Slider primitive.

import type {
  ProviderInstanceId,
  ProviderKind,
  ProviderModelDescriptor,
  ThreadId,
} from "@spacevibe/contracts";

import { ChevronDownIcon, ResetIcon } from "~/lib/icons";
import { cn } from "~/lib/utils";
import type { ProviderOptions } from "../../providerModelOptions";
import { MenuRadioGroup, MenuRadioItem, MenuSub, MenuSubTriggerBase } from "../ui/menu";
import { Slider } from "../ui/slider";
import { type ModelMenuEffortBar, modelMenuEffortShortLabel } from "./ComposerModelPicker.logic";
import { ComposerPickerMenuPopup } from "./ComposerPickerMenuPopup";
import type { FastModeNotice } from "~/lib/fastModeState";
import { Tooltip, TooltipPopup, TooltipTrigger } from "../ui/tooltip";
import {
  getComposerTraitSelection,
  planComposerEffortChange,
  resolveComposerEffortLadderIndex,
  resolveComposerTraitStatusLabel,
  supportsComposerFastModeControl,
} from "./composerTraits";
import { FastModeToggle } from "./TraitsPicker";
import { ComposerUltrafastMenu } from "./ComposerUltrafastMenu";
import { stepEffortLadderIndex } from "./ComposerEffortBars.logic";
import { useComposerTraitCommit } from "./useComposerTraitCommit";
import { useEffortWheelStep } from "./useEffortWheelStep";
import { useState } from "react";
import { useTranslation } from "~/i18n";

type ComposerEffortSliderCardProps = {
  provider: ProviderKind;
  providerInstanceId?: ProviderInstanceId | null | undefined;
  threadId: ThreadId;
  model: string | null | undefined;
  runtimeModel?: ProviderModelDescriptor | undefined;
  modelOptions: ProviderOptions | null | undefined;
  prompt: string;
  onPromptChange: (prompt: string) => void;
  fastModeNotice?: FastModeNotice | null | undefined;
};

const CARD_ICON_BUTTON_CLASS_NAME =
  "flex size-6 shrink-0 cursor-pointer items-center justify-center rounded-lg transition-colors hover:bg-[color-mix(in_srgb,var(--foreground)_6%,transparent)] focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[color:var(--color-border-focus)]/60 disabled:pointer-events-none disabled:opacity-35";

// Effort ladder as a stepped slider. Every level the model exposes is one stop
// (including prompt-injected ones such as Ultrathink), so the ladder matches the
// radio menu exactly; changes commit immediately and keep the menu open so the label
// and thumb update in place. The wheel over the slider steps one level per notch.
export function ComposerEffortSliderCard(props: ComposerEffortSliderCardProps) {
  const { t } = useTranslation();

  const { provider, threadId, model, modelOptions, prompt, onPromptChange } = props;
  const selection = getComposerTraitSelection(
    provider,
    model,
    prompt,
    modelOptions,
    props.runtimeModel,
    t,
  );
  const { effortLevels, defaultEffort, effort, fastModeEnabled, ultrathinkPromptControlled } =
    selection;
  const supportsFastMode = supportsComposerFastModeControl(selection);
  const commitTrait = useComposerTraitCommit({
    threadId,
    provider,
    providerInstanceId: props.providerInstanceId,
    model,
    modelOptions,
  });

  const ladderIndex = resolveComposerEffortLadderIndex(selection);
  const activeLevel = effortLevels[ladderIndex];
  const statusLabel =
    resolveComposerTraitStatusLabel(selection, t) ??
    activeLevel?.label ??
    t("chat:traitsPicker_effort");
  const effortIsDefault = ultrathinkPromptControlled || effort === defaultEffort;
  const speedIsDefault = !fastModeEnabled && !selection.ultrafastModeEnabled;
  const canReset = !speedIsDefault || !effortIsDefault;

  const lastIndex = Math.max(effortLevels.length - 1, 0);

  const handleSliderChange = (nextIndex: number) => {
    if (nextIndex === ladderIndex) return;
    const nextLevel = effortLevels[nextIndex];
    if (!nextLevel) return;
    const plan = planComposerEffortChange({ provider, selection, prompt, value: nextLevel.value });
    if (!plan) return;
    if (plan.kind === "prompt") {
      onPromptChange(plan.prompt);
      return;
    }
    commitTrait(plan.patch);
  };

  // Same commit path as dragging, so prompt-injected levels (Ultrathink) behave alike.
  const sliderWheelRef = useEffortWheelStep<HTMLDivElement>({
    disabled: ultrathinkPromptControlled,
    onStep: (direction) => {
      const nextIndex = stepEffortLadderIndex(ladderIndex, direction, effortLevels.length);
      if (nextIndex !== null) handleSliderChange(nextIndex);
    },
  });

  const handleReset = () => {
    const effortPlan =
      defaultEffort && !effortIsDefault
        ? planComposerEffortChange({ provider, selection, prompt, value: defaultEffort })
        : null;
    commitTrait({
      ...(effortPlan?.kind === "options" ? effortPlan.patch : {}),
      ...(!speedIsDefault ? { fastMode: false } : {}),
    });
  };

  return (
    <div className="px-1 pt-0.5 pb-1" data-slot="effort-slider-card">
      <div className="grid grid-cols-[1.5rem_minmax(0,1fr)_1.5rem] items-center gap-1">
        {selection.supportsUltrafastMode ? (
          <ComposerUltrafastMenu
            compact
            selection={selection}
            runtimeModel={props.runtimeModel}
            onChange={commitTrait}
          />
        ) : supportsFastMode ? (
          <FastModeToggle
            tone="accent"
            enabled={fastModeEnabled}
            notice={props.fastModeNotice}
            onToggle={() => commitTrait({ fastMode: !fastModeEnabled })}
          />
        ) : (
          <span aria-hidden="true" className="size-6" />
        )}
        <span className="truncate text-center font-medium text-ui text-[var(--color-text-accent)]">
          {statusLabel}
        </span>
        <Tooltip>
          <TooltipTrigger
            render={
              <button
                type="button"
                aria-label={t("chat:resetEffortAndSpeed")}
                disabled={!canReset}
                className={cn(
                  CARD_ICON_BUTTON_CLASS_NAME,
                  "text-[var(--color-text-foreground-tertiary)] hover:text-[var(--color-text-foreground)]",
                )}
                onClick={handleReset}
              />
            }
          >
            <ResetIcon aria-hidden="true" className="size-3.5" />
          </TooltipTrigger>
          <TooltipPopup side="top" variant="picker">
            {t("chat:resetToDefaults")}
          </TooltipPopup>
        </Tooltip>
      </div>
      <div ref={sliderWheelRef} className="mt-1 px-0.5">
        <Slider
          value={ladderIndex}
          min={0}
          max={lastIndex}
          step={1}
          size="large"
          showStepMarks
          magnetic
          disabled={ultrathinkPromptControlled}
          aria-label={t("chat:reasoningEffort")}
          getAriaValueText={(index) => effortLevels[index]?.label ?? String(index)}
          onValueChange={handleSliderChange}
        />
      </div>
      {ultrathinkPromptControlled ? (
        <div className="px-1 pt-1 text-[var(--color-text-foreground-tertiary)] text-ui leading-snug">
          {t("chat:traitsPicker_removeUltrathink")}
        </div>
      ) : null}
    </div>
  );
}

// ── Model menu effort bar (dev-only `workspace-model-menu` switch) ───────────────────

const SEGMENT_CLASS_NAME =
  "relative flex h-6 min-w-6 cursor-pointer items-center justify-center gap-1 whitespace-nowrap rounded-[calc(var(--radius-md)-2px)] px-2 text-ui-sm text-[var(--color-text-foreground-secondary)] outline-none transition-colors hover:bg-row-hover hover:text-foreground focus-visible:ring-2 focus-visible:ring-[color:var(--color-border-focus)] focus-visible:ring-inset data-disabled:cursor-default data-disabled:hover:bg-transparent aria-disabled:cursor-default aria-disabled:hover:bg-transparent @max-[26rem]/model-menu:px-1 pointer-coarse:h-11";
const SEGMENT_ACTIVE_CLASS_NAME = "bg-open-item font-medium text-foreground hover:bg-open-item";
// Six segments only fit between Fast and reset at 380px with the inner spacing closed up.
const DENSE_SEGMENT_COUNT = 6;
const DENSE_SEGMENT_CLASS_NAME = "@max-[26rem]/model-menu:px-0.5";

/** The model menu's effort control: one segment per API level, hugging its steps, with
 *  Ultrathink and Ultracode behind a last "Ultra" segment. The wheel steps the API levels. */
export function ComposerEffortStepBar(props: {
  bar: ModelMenuEffortBar;
  promptInjectedValues: ReadonlyArray<string>;
  onSelect: (value: string) => void;
}) {
  const { t } = useTranslation();
  const [extrasOpen, setExtrasOpen] = useState(false);
  const { steps, extras, activeValue, locked } = props.bar;

  const activeIndex = steps.findIndex((level) => level.value === activeValue);
  const extraActive = activeIndex === -1 && extras.some((level) => level.value === activeValue);
  const dense = steps.length + (extras.length > 0 ? 1 : 0) >= DENSE_SEGMENT_COUNT;
  const select = (value: string) => {
    if (!locked && value !== activeValue) props.onSelect(value);
  };

  const wheelRef = useEffortWheelStep<HTMLDivElement>({
    disabled: locked,
    onStep: (direction) => {
      // A mode sits above the ladder: wheeling down returns to the top API level.
      const nextIndex =
        activeIndex === -1
          ? direction === -1
            ? steps.length - 1
            : null
          : stepEffortLadderIndex(activeIndex, direction, steps.length);
      const next = nextIndex === null ? undefined : steps[nextIndex];
      if (next) select(next.value);
    },
  });

  // One segment is in the tab order: the selected one, or the first when none is.
  const focusableIndex = activeIndex >= 0 ? activeIndex : extraActive ? -1 : 0;

  return (
    <div
      ref={wheelRef}
      role="radiogroup"
      aria-label={t("chat:reasoningEffort")}
      data-effort-bar=""
      className={cn(
        "flex w-fit items-center gap-0.5 rounded-md bg-[var(--color-background-button-secondary)] p-0.5",
        dense && "@max-[26rem]/model-menu:gap-0",
      )}
    >
      {steps.map((level, index) => (
        <Tooltip key={level.value}>
          <TooltipTrigger
            render={
              <button
                type="button"
                role="radio"
                aria-checked={index === activeIndex}
                aria-label={level.label}
                // Not the native attribute: a pinned bar still names its levels on hover.
                aria-disabled={locked}
                tabIndex={index === focusableIndex ? 0 : -1}
                className={cn(
                  SEGMENT_CLASS_NAME,
                  dense && DENSE_SEGMENT_CLASS_NAME,
                  index === activeIndex && SEGMENT_ACTIVE_CLASS_NAME,
                )}
                onClick={() => select(level.value)}
              />
            }
          >
            {modelMenuEffortShortLabel(level, t)}
          </TooltipTrigger>
          <TooltipPopup side="top" variant="picker">
            {level.label}
          </TooltipPopup>
        </Tooltip>
      ))}
      {extras.length > 0 ? (
        <MenuSub open={extrasOpen} onOpenChange={setExtrasOpen}>
          <MenuSubTriggerBase
            disabled={locked}
            aria-label={t("chat:modelMenuEffortModes")}
            {...(extraActive
              ? { "aria-description": extras.find((level) => level.value === activeValue)?.label }
              : {})}
            className={cn(
              SEGMENT_CLASS_NAME,
              dense && DENSE_SEGMENT_CLASS_NAME,
              extraActive && SEGMENT_ACTIVE_CLASS_NAME,
            )}
          >
            {t("chat:effortUltra")}
            <ChevronDownIcon aria-hidden="true" className="size-3" />
          </MenuSubTriggerBase>
          <ComposerPickerMenuPopup
            side="top"
            align="end"
            sideOffset={6}
            className="w-[min(15rem,92vw)]"
          >
            <MenuRadioGroup value={activeValue ?? ""}>
              {extras.map((level) => {
                const description =
                  level.description ??
                  (props.promptInjectedValues.includes(level.value)
                    ? t("chat:modelMenuUltrathinkDescription")
                    : null);
                return (
                  <MenuRadioItem
                    key={level.value}
                    value={level.value}
                    label={level.label}
                    aria-label={level.label}
                    {...(description ? { "aria-description": description } : {})}
                    className="py-1.5"
                    onClick={() => {
                      select(level.value);
                      setExtrasOpen(false);
                    }}
                  >
                    <span className="flex min-w-0 flex-1 flex-col">
                      <span>{level.label}</span>
                      {description ? (
                        <span className="text-ui-sm leading-snug text-[var(--color-text-foreground-secondary)]">
                          {description}
                        </span>
                      ) : null}
                    </span>
                  </MenuRadioItem>
                );
              })}
            </MenuRadioGroup>
          </ComposerPickerMenuPopup>
        </MenuSub>
      ) : null}
    </div>
  );
}
