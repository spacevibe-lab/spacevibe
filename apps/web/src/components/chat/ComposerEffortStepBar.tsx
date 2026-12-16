// FILE: ComposerEffortStepBar.tsx
// Purpose: The model menu's segmented effort bar, one segment per API level plus an "Ultra" submenu.
// Layer: Chat composer presentation
// Depends on: the model menu effort-bar resolver, the shared effort wheel hook, menu and tooltip primitives.

import { useState } from "react";

import { ChevronDownIcon } from "~/lib/icons";
import { cn } from "~/lib/utils";
import { MenuRadioGroup, MenuRadioItem, MenuSub, MenuSubTriggerBase } from "../ui/menu";
import { Tooltip, TooltipPopup, TooltipTrigger } from "../ui/tooltip";
import { stepEffortLadderIndex } from "./ComposerEffortBars.logic";
import { type ModelMenuEffortBar, modelMenuEffortShortLabel } from "./ComposerModelPicker.logic";
import { ComposerPickerMenuPopup } from "./ComposerPickerMenuPopup";
import { useEffortWheelStep } from "./useEffortWheelStep";
import { useTranslation } from "~/i18n";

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
