// Purpose: Shared Local/Worktree chip and menu for the full and floating composers.
import type { ThreadEnvironmentMode } from "@spacevibe/contracts";
import type { ReactNode } from "react";
import { CheckIcon, ChevronDownIcon, HandoffIcon, WorktreeIcon } from "~/lib/icons";
import { NamedIcon } from "~/lib/namedIcons";
import type { ThreadEnvironmentPresentation } from "~/lib/threadEnvironment";
import { COMPOSER_TOOLBAR_PICKER_TRIGGER_CLASS_NAME } from "./composerPickerStyles";
import { composerTileTriggerClassName, useComposerTiles } from "./composerTiles";
import { ComposerPickerMenuPopup } from "./ComposerPickerMenuPopup";
import {
  ENVIRONMENT_ROW_CLASS_NAME,
  ENVIRONMENT_ROW_ICON_CLASS_NAME,
  EnvironmentRowBody,
  EnvironmentRowChevron,
} from "./environment/EnvironmentRow";
import { Menu, MenuGroup, MenuGroupLabel, MenuItem, MenuTrigger } from "../ui/menu";
import { useTranslation } from "~/i18n";

/** Leading glyph treatment shared by every "Work in" menu row (16px, muted). */
const ENV_MENU_ICON_CLASS_NAME = "size-3.5 text-muted-foreground";

/**
 * One row of the "Work in" menu: `[glyph] [label …grows] [✓ when selected]`.
 * Centralizes the icon/label/check treatment so the local, worktree, and handoff
 * entries stay on one grid instead of repeating the same class strings per row.
 */
function WorkInMenuItem({
  icon,
  label,
  selected: selectedProp,
  disabled: disabledProp,
  disabledReason,
  onSelect,
}: {
  icon: ReactNode;
  label: ReactNode;
  selected?: boolean;
  disabled?: boolean;
  /** Why the row cannot be chosen; shown as its tooltip and as a muted line. */
  disabledReason?: string | null | undefined;
  onSelect?: () => void;
}) {
  const selected = selectedProp ?? false;
  const disabled = disabledProp ?? false;
  return (
    <MenuItem
      disabled={disabled}
      {...(disabledReason ? { title: disabledReason } : {})}
      {...(onSelect ? { onClick: onSelect } : {})}
    >
      {icon}
      <span className="min-w-0 flex-1 truncate">{label}</span>
      {selected ? (
        <CheckIcon className="size-3.5 shrink-0 text-[var(--color-text-foreground)]" />
      ) : null}
    </MenuItem>
  );
}

interface ComposerEnvironmentPickerProps {
  environmentPresentation: ThreadEnvironmentPresentation;
  onEnvModeChange: (mode: ThreadEnvironmentMode) => void;
  canSwitchToWorktree: boolean;
  canHandoffToLocal?: boolean;
  canHandoffToWorktree?: boolean;
  onHandoffToLocal?: (() => void) | undefined;
  onHandoffToWorktree?: (() => void) | undefined;
  handoffBusy?: boolean | undefined;
  isPanel?: boolean;
  disabled?: boolean;
  /** Set while the draft's folder is not a project yet: "New worktree" is listed but disabled. */
  worktreeDisabledReason?: string | null | undefined;
  onOpenChange?: ((open: boolean) => void) | undefined;
  children?: ReactNode;
}

export function ComposerEnvironmentPicker({
  environmentPresentation,
  onEnvModeChange,
  canSwitchToWorktree,
  canHandoffToLocal = false,
  canHandoffToWorktree = false,
  onHandoffToLocal,
  onHandoffToWorktree,
  handoffBusy = false,
  isPanel = false,
  disabled = false,
  worktreeDisabledReason = null,
  onOpenChange,
  children,
}: ComposerEnvironmentPickerProps) {
  const { t } = useTranslation();
  const tiles = useComposerTiles() && !isPanel;
  // A worktree that does not exist yet is named for what sending will do.
  const tileLabel =
    environmentPresentation.workspaceState === "worktree-pending"
      ? t("chat:general_newWorktree")
      : environmentPresentation.shortLabel;

  const envGlyph = (className: string) =>
    environmentPresentation.mode === "local" ? (
      <NamedIcon name="macbook-air" className={className} />
    ) : (
      <WorktreeIcon className={className} />
    );
  return (
    <Menu onOpenChange={onOpenChange}>
      <MenuTrigger
        disabled={disabled}
        render={
          <button
            type="button"
            {...(tiles ? { "data-composer-run-in": "" } : {})}
            className={
              isPanel
                ? ENVIRONMENT_ROW_CLASS_NAME
                : tiles
                  ? composerTileTriggerClassName("shrink-0")
                  : `${COMPOSER_TOOLBAR_PICKER_TRIGGER_CLASS_NAME} shrink-0`
            }
          />
        }
      >
        {isPanel ? (
          <EnvironmentRowBody
            icon={envGlyph(ENVIRONMENT_ROW_ICON_CLASS_NAME)}
            label={environmentPresentation.shortLabel}
            trailing={<EnvironmentRowChevron />}
          />
        ) : tiles ? (
          <>
            {envGlyph("size-3.5 text-muted-foreground")}
            {tileLabel}
            <ChevronDownIcon aria-hidden="true" className="size-3 text-muted-foreground" />
          </>
        ) : (
          <>
            {envGlyph("size-3.5")}
            {environmentPresentation.shortLabel}
            <ChevronDownIcon className="size-3 opacity-60" />
          </>
        )}
      </MenuTrigger>
      <ComposerPickerMenuPopup
        data-composer-environment-menu="true"
        align="start"
        side={isPanel ? "bottom" : "top"}
        sideOffset={6}
        className="w-60 min-w-60"
      >
        <MenuGroup>
          <MenuGroupLabel>{t("chat:workIn")}</MenuGroupLabel>
          {environmentPresentation.mode === "local" ? (
            <WorkInMenuItem
              icon={<NamedIcon name="macbook-air" className={ENV_MENU_ICON_CLASS_NAME} />}
              label={environmentPresentation.localOptionLabel}
              selected
            />
          ) : (
            <WorkInMenuItem
              icon={<NamedIcon name="macbook-air" className={ENV_MENU_ICON_CLASS_NAME} />}
              label={environmentPresentation.localOptionLabel}
              onSelect={() => onEnvModeChange("local")}
            />
          )}
          {canSwitchToWorktree ? (
            <WorkInMenuItem
              icon={<WorktreeIcon className={ENV_MENU_ICON_CLASS_NAME} />}
              label={t("chat:general_newWorktree")}
              disabled={worktreeDisabledReason !== null}
              disabledReason={worktreeDisabledReason}
              onSelect={() => onEnvModeChange("worktree")}
            />
          ) : null}
          {environmentPresentation.mode === "worktree" && !canHandoffToLocal ? (
            <WorkInMenuItem
              icon={<WorktreeIcon className={ENV_MENU_ICON_CLASS_NAME} />}
              label={environmentPresentation.worktreeOptionLabel}
              selected
            />
          ) : null}
          {canHandoffToWorktree && onHandoffToWorktree ? (
            <WorkInMenuItem
              icon={<WorktreeIcon className={ENV_MENU_ICON_CLASS_NAME} />}
              label={t("chat:handOffToNewWorktree")}
              disabled={handoffBusy}
              onSelect={() => onHandoffToWorktree()}
            />
          ) : null}
          {canHandoffToLocal && onHandoffToLocal ? (
            <WorkInMenuItem
              icon={<HandoffIcon className={ENV_MENU_ICON_CLASS_NAME} />}
              label={t("chat:handOffToLocal")}
              disabled={handoffBusy}
              onSelect={() => onHandoffToLocal()}
            />
          ) : null}
        </MenuGroup>

        {children}
      </ComposerPickerMenuPopup>
    </Menu>
  );
}
