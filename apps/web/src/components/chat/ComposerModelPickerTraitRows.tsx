// FILE: ComposerModelPickerTraitRows.tsx
// Purpose: Footer of the composer model picker — one "<Trait> … <value> ›" row per control
//   the selected model exposes (thinking, context, effort, speed, agent).
// Layer: Chat composer presentation
// Depends on: composer trait resolution, the shared trait commit hook, and menu primitives.

import {
  type ProviderAgentDescriptor,
  type ProviderInstanceId,
  type ProviderKind,
  type ProviderModelDescriptor,
  type ThreadId,
} from "@spacevibe/contracts";
import { useState, type ReactNode } from "react";

import { FastModeIcon, FastModeOutlineIcon, ResetIcon } from "~/lib/icons";
import type { FastModeNotice } from "~/lib/fastModeState";
import { cn } from "~/lib/utils";
import { type ProviderOptions } from "../../providerModelOptions";
import { MenuRadioGroup, MenuRadioItem, MenuSub, MenuSubTrigger } from "../ui/menu";
import { Tooltip, TooltipPopup, TooltipTrigger } from "../ui/tooltip";
import { ComposerEffortSliderCard, ComposerEffortStepBar } from "./ComposerEffortSliderCard";
import { resolveModelMenuEffortBar } from "./ComposerModelPicker.logic";
import { ComposerPickerMenuSubPopup } from "./ComposerPickerMenuPopup";
import { ComposerUltrafastMenu } from "./ComposerUltrafastMenu";
import { COMPOSER_MUTED_ACCENT_TEXT_CLASS_NAME } from "./composerPickerStyles";
import {
  getComposerTraitSelection,
  planComposerEffortChange,
  resolveComposerTraitStatusLabel,
  showsComposerFastModeBadge,
  supportsComposerFastModeControl,
} from "./composerTraits";
import { defaultAgentForProvider, getAgentOptions, getSelectedAgentValue } from "./TraitsPicker";
import { useComposerTraitCommit } from "./useComposerTraitCommit";
import { useTranslation } from "~/i18n";

// Footer row "<Trait> ……… <value> ›" opening a radio submenu. Picking a value closes
// only the submenu, so the user can compose model + traits and then star the result.
// "bar" is the redesigned model menu: Fast, a segmented effort bar and reset on one row.
export type ComposerEffortControl = "menu" | "slider" | "bar";

const BAR_BUTTON_CLASS_NAME =
  "relative flex h-7 shrink-0 cursor-pointer items-center justify-center gap-1 rounded-md px-2 text-ui text-[var(--color-text-foreground-secondary)] outline-none transition-colors hover:bg-row-hover hover:text-foreground focus-visible:ring-2 focus-visible:ring-[color:var(--color-border-focus)] focus-visible:ring-inset data-popup-open:bg-row-hover disabled:pointer-events-none disabled:opacity-40 @max-[26rem]/model-menu:px-1 pointer-coarse:h-11 pointer-coarse:min-w-11";
const BAR_BUTTON_ACTIVE_CLASS_NAME = "bg-open-item text-foreground hover:bg-open-item";

function TraitRow(props: {
  label: string;
  valueLabel: string;
  value: string;
  options: ReadonlyArray<{ value: string; label: string; isDefault?: boolean }>;
  disabled?: boolean;
  /** The model menu's footer row: 12px text on a 28px line. */
  compact?: boolean;
  onValueChange: (value: string) => void;
}) {
  const { t } = useTranslation();

  const [open, setOpen] = useState(false);
  return (
    <MenuSub open={open} onOpenChange={setOpen}>
      <MenuSubTrigger
        disabled={props.disabled ?? false}
        {...(props.compact
          ? { className: "rounded-md px-2 text-ui-sm sm:text-ui-sm pointer-coarse:min-h-11" }
          : {})}
      >
        <span className="flex min-w-0 flex-1 items-center justify-between gap-3">
          <span className="truncate">{props.label}</span>
          <span
            className={cn(
              "truncate",
              props.compact
                ? "text-[var(--color-text-foreground-secondary)]"
                : COMPOSER_MUTED_ACCENT_TEXT_CLASS_NAME,
            )}
          >
            {props.valueLabel}
          </span>
        </span>
      </MenuSubTrigger>
      <ComposerPickerMenuSubPopup>
        <MenuRadioGroup
          value={props.value}
          onValueChange={(value) => {
            props.onValueChange(value);
            setOpen(false);
          }}
        >
          {props.options.map((option) => (
            <MenuRadioItem key={option.value} value={option.value} onClick={() => setOpen(false)}>
              {option.label}
              {option.isDefault ? t("chat:traitsPicker_defaultSuffix") : ""}
            </MenuRadioItem>
          ))}
        </MenuRadioGroup>
      </ComposerPickerMenuSubPopup>
    </MenuSub>
  );
}

export function ComposerModelPickerTraitRows(props: {
  provider: ProviderKind;
  providerInstanceId?: ProviderInstanceId | null | undefined;
  threadId: ThreadId;
  model: string;
  runtimeModel: ProviderModelDescriptor | undefined;
  runtimeAgents: ReadonlyArray<ProviderAgentDescriptor> | null | undefined;
  modelOptions: ProviderOptions | undefined;
  prompt: string;
  onPromptChange: (prompt: string) => void;
  // "slider" uses the stepped effort card and its binary Fast toggle.
  effortControl: ComposerEffortControl;
  fastModeNotice?: FastModeNotice | null | undefined;
}) {
  const { t } = useTranslation();

  const { provider, threadId, model, modelOptions, prompt } = props;
  const selection = getComposerTraitSelection(
    provider,
    model,
    prompt,
    modelOptions,
    props.runtimeModel,
    t,
  );
  const commitTrait = useComposerTraitCommit({
    threadId,
    provider,
    providerInstanceId: props.providerInstanceId,
    model,
    modelOptions,
  });
  const agentOptions = getAgentOptions(provider, props.runtimeAgents);
  const defaultAgent = defaultAgentForProvider(provider);
  const selectedAgent = getSelectedAgentValue(provider, modelOptions) ?? defaultAgent ?? "";
  const contextWindowTraitId = selection.contextWindowDescriptor?.id ?? "contextWindow";
  const contextWindowValue = selection.contextWindow ?? selection.defaultContextWindow ?? "";

  const usesBar = props.effortControl === "bar";
  const compact = usesBar;
  const effortBar = usesBar ? resolveModelMenuEffortBar(provider, selection) : null;
  const usesEffortSlider = props.effortControl === "slider" && selection.effortLevels.length > 0;
  // Only a requested fast mode can be refused; otherwise there is nothing to explain.
  const fastModeNotice = showsComposerFastModeBadge(selection) ? props.fastModeNotice : null;

  const rows: ReactNode[] = [];
  if (selection.thinkingEnabled !== null) {
    rows.push(
      <TraitRow
        key="thinking"
        compact={compact}
        label={t("chat:timeline_thinking")}
        value={selection.thinkingEnabled ? "on" : "off"}
        valueLabel={
          selection.thinkingEnabled
            ? t("automation:modelEffort_thinkingOn")
            : t("automation:traitsPicker_off")
        }
        options={[
          { value: "on", label: t("automation:modelEffort_thinkingOn"), isDefault: true },
          { value: "off", label: t("automation:traitsPicker_off") },
        ]}
        onValueChange={(value) => commitTrait({ thinking: value === "on" })}
      />,
    );
  }
  if (selection.contextWindowOptions.length > 1) {
    rows.push(
      <TraitRow
        key="context"
        compact={compact}
        label={selection.contextWindowDescriptor?.label ?? t("chat:traitsPicker_context")}
        value={contextWindowValue}
        valueLabel={
          selection.contextWindowOptions.find((option) => option.value === contextWindowValue)
            ?.label ?? contextWindowValue
        }
        options={selection.contextWindowOptions.map((option) => ({
          value: option.value,
          label: option.label,
          isDefault: option.value === selection.defaultContextWindow,
        }))}
        onValueChange={(value) => commitTrait({ [contextWindowTraitId]: value })}
      />,
    );
  }
  if (selection.effortLevels.length > 0 && !usesEffortSlider && effortBar === null) {
    rows.push(
      <TraitRow
        key="effort"
        compact={compact}
        label={
          provider === "opencode" ? t("chat:traitsPicker_variant") : t("chat:traitsPicker_effort")
        }
        value={selection.effort ?? ""}
        valueLabel={resolveComposerTraitStatusLabel(selection, t) ?? ""}
        // Ultrathink is pinned by the prompt; the ladder is read-only until it is removed.
        disabled={selection.ultrathinkPromptControlled}
        options={selection.effortLevels.map((option) => ({
          value: option.value,
          label: option.label,
          isDefault: option.value === selection.defaultEffort,
        }))}
        onValueChange={(value) => {
          const plan = planComposerEffortChange({ provider, selection, prompt, value });
          if (!plan) return;
          if (plan.kind === "prompt") {
            props.onPromptChange(plan.prompt);
            return;
          }
          commitTrait(plan.patch);
        }}
      />,
    );
  }
  if (usesBar) {
    // Speed is the labelled control beside the effort bar.
  } else if (selection.supportsUltrafastMode && !usesEffortSlider) {
    rows.push(
      <ComposerUltrafastMenu
        key="speed"
        selection={selection}
        runtimeModel={props.runtimeModel}
        onChange={commitTrait}
      />,
    );
  } else if (supportsComposerFastModeControl(selection) && !usesEffortSlider) {
    rows.push(
      <TraitRow
        key="speed"
        label={t("chat:traitsPicker_speed")}
        value={selection.fastModeEnabled ? "on" : "off"}
        valueLabel={
          selection.fastModeEnabled
            ? (fastModeNotice?.label ?? t("chat:traitsPicker_fast"))
            : t("chat:standard")
        }
        options={[
          { value: "off", label: t("chat:standard"), isDefault: true },
          { value: "on", label: t("chat:traitsPicker_fast") },
        ]}
        onValueChange={(value) => commitTrait({ fastMode: value === "on" })}
      />,
    );
  }
  if (agentOptions.length > 0 && defaultAgent !== null) {
    rows.push(
      <TraitRow
        key="agent"
        compact={compact}
        label={t("chat:traitsPicker_agent")}
        value={selectedAgent}
        valueLabel={
          agentOptions.find((agent) => agent.name === selectedAgent)?.displayName ?? selectedAgent
        }
        options={agentOptions.map((agent) => ({
          value: agent.name,
          label: agent.displayName,
          isDefault: agent.name === defaultAgent,
        }))}
        onValueChange={(value) => {
          if (!value) return;
          commitTrait({ agent: value === defaultAgent ? undefined : value });
        }}
      />,
    );
  }

  if (usesBar) {
    const supportsFastMode = supportsComposerFastModeControl(selection);
    const speedControl = selection.supportsUltrafastMode ? (
      <ComposerUltrafastMenu
        labelled={{
          className: BAR_BUTTON_CLASS_NAME,
          activeClassName: BAR_BUTTON_ACTIVE_CLASS_NAME,
        }}
        selection={selection}
        runtimeModel={props.runtimeModel}
        onChange={commitTrait}
      />
    ) : supportsFastMode ? (
      <FastToggle
        enabled={selection.fastModeEnabled}
        notice={fastModeNotice}
        onToggle={() => commitTrait({ fastMode: !selection.fastModeEnabled })}
      />
    ) : null;
    if (rows.length === 0 && speedControl === null && effortBar === null) return null;

    const { effort, defaultEffort, ultrathinkPromptControlled } = selection;
    const effortIsDefault = ultrathinkPromptControlled || effort === defaultEffort;
    const speedIsDefault = !selection.fastModeEnabled && !selection.ultrafastModeEnabled;
    const reset = () => {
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
      <div data-model-menu-region="footer" className="flex flex-col gap-1">
        {effortBar ? (
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 @max-[26rem]/model-menu:gap-x-1">
            {/* Without a speed control the bar stays centred against reset. */}
            {speedControl ?? <span aria-hidden="true" className="size-7 shrink-0" />}
            <div className="flex flex-1 justify-center">
              <ComposerEffortStepBar
                bar={effortBar}
                promptInjectedValues={selection.promptInjectedValues}
                onSelect={(value) => {
                  const plan = planComposerEffortChange({ provider, selection, prompt, value });
                  if (!plan) return;
                  if (plan.kind === "prompt") {
                    props.onPromptChange(plan.prompt);
                    return;
                  }
                  commitTrait(plan.patch);
                }}
              />
            </div>
            <Tooltip>
              <TooltipTrigger
                render={
                  <button
                    type="button"
                    aria-label={t("chat:resetEffortAndSpeed")}
                    disabled={effortIsDefault && speedIsDefault}
                    className={cn(
                      BAR_BUTTON_CLASS_NAME,
                      "ml-auto w-7 px-0 @max-[26rem]/model-menu:px-0",
                    )}
                    onClick={reset}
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
        ) : speedControl ? (
          <div className="flex">{speedControl}</div>
        ) : null}
        {ultrathinkPromptControlled && selection.effortLevels.length > 0 ? (
          <p className="px-2 text-ui-sm leading-snug text-[var(--color-text-foreground-secondary)]">
            {t("chat:traitsPicker_removeUltrathink")}
          </p>
        ) : null}
        {rows.length > 0 ? <div className="flex flex-col gap-px">{rows}</div> : null}
        {fastModeNotice ? (
          <p className="px-2 text-ui-sm leading-snug text-[var(--color-text-foreground-secondary)]">
            {fastModeNotice.detail}
          </p>
        ) : null}
      </div>
    );
  }

  if (rows.length === 0 && !usesEffortSlider) return null;
  return (
    <div className="flex flex-col gap-px border-t border-border p-1">
      {usesEffortSlider ? (
        <ComposerEffortSliderCard
          provider={provider}
          providerInstanceId={props.providerInstanceId}
          threadId={threadId}
          model={model}
          runtimeModel={props.runtimeModel}
          modelOptions={modelOptions}
          prompt={prompt}
          onPromptChange={props.onPromptChange}
          fastModeNotice={fastModeNotice}
        />
      ) : null}
      {rows}
      {fastModeNotice ? (
        <div className="px-2 pt-1 pb-1.5 text-[var(--color-text-foreground-tertiary)] text-ui-sm leading-snug">
          {fastModeNotice.detail}
        </div>
      ) : null}
    </div>
  );
}

function FastToggle(props: {
  enabled: boolean;
  /** Requested but not serving: the control stays pressed with an outline bolt. */
  notice?: FastModeNotice | null | undefined;
  onToggle: () => void;
}) {
  const { t } = useTranslation();
  const Icon = props.enabled && !props.notice ? FastModeIcon : FastModeOutlineIcon;
  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <button
            type="button"
            aria-label={t("chat:sessionStatus_fastMode")}
            aria-pressed={props.enabled}
            className={cn(BAR_BUTTON_CLASS_NAME, props.enabled && BAR_BUTTON_ACTIVE_CLASS_NAME)}
            onClick={props.onToggle}
          />
        }
      >
        <Icon aria-hidden="true" className="size-3.5" />
        {t("chat:traitsPicker_fast")}
      </TooltipTrigger>
      <TooltipPopup side="top" variant="picker">
        {props.enabled ? (props.notice?.label ?? t("chat:fastModeOn")) : t("chat:fastModeOff")}
      </TooltipPopup>
    </Tooltip>
  );
}
