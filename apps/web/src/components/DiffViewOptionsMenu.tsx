// FILE: DiffViewOptionsMenu.tsx
// Purpose: The diff "view options" menu (stacked/split, whitespace, wrap, change markers, copy,
//          collapse all), shared by the classic toolbar and the workspace Diff header. Each caller
//          supplies its own trigger sizing.
// Layer: Diff panel UI

import type { FileDiffMetadata } from "@pierre/diffs/react";

import { useTranslation } from "~/i18n";
import { Columns2Icon, CopyIcon, EllipsisIcon, FolderIcon, Rows3Icon } from "~/lib/icons";
import { ComposerPickerMenuPopup } from "./chat/ComposerPickerMenuPopup";
import type { DiffRenderMode } from "./chat/chatHeaderControls";
import { IconButton } from "./ui/icon-button";
import {
  Menu,
  MenuCheckboxItem,
  MenuGroup,
  MenuGroupLabel,
  MenuItem,
  MenuRadioGroup,
  MenuRadioItem,
  MenuTrigger,
} from "./ui/menu";

const VIEW_MODE_ICON_CLASS_NAME = "size-3.5 shrink-0 text-[var(--color-text-foreground)]";
const ACTION_ICON_CLASS_NAME = "size-3.5 shrink-0 text-muted-foreground";

export interface DiffViewOptionsMenuProps {
  /** Class names for the ellipsis trigger button. */
  triggerClassName: string;
  /** Class names for the ellipsis glyph; the header sizes it from the button instead. */
  triggerIconClassName?: string;
  diffRenderMode: DiffRenderMode;
  diffWordWrap: boolean;
  diffIgnoreWhitespace: boolean;
  diffCopyText: string | null;
  diffCopyLabel: string;
  allFilesCollapsed: boolean;
  changeMarkersEnabled: boolean;
  renderableFiles: ReadonlyArray<FileDiffMetadata>;
  onDiffRenderModeChange: (mode: DiffRenderMode) => void;
  onDiffWordWrapChange: (enabled: boolean) => void;
  onDiffIgnoreWhitespaceChange: (enabled: boolean) => void;
  onChangeMarkersEnabledChange: (enabled: boolean) => void;
  onCopyDiff: () => void;
  onToggleCollapseAll: () => void;
}

export function DiffViewOptionsMenu(props: DiffViewOptionsMenuProps) {
  const { t } = useTranslation();

  return (
    <Menu>
      <MenuTrigger
        render={
          <IconButton
            variant="ghost"
            size="icon-xs"
            className={props.triggerClassName}
            label={t("common:diff_viewOptions")}
            title={t("common:diff_viewOptions")}
          >
            <EllipsisIcon className={props.triggerIconClassName} />
          </IconButton>
        }
      />
      <ComposerPickerMenuPopup align="end" side="bottom" sideOffset={6} className="w-60 min-w-60">
        <MenuGroup>
          <MenuGroupLabel>{t("common:diff_view")}</MenuGroupLabel>
          <MenuRadioGroup
            value={props.diffRenderMode}
            onValueChange={(value) => {
              if (value === "stacked" || value === "split") {
                props.onDiffRenderModeChange(value);
              }
            }}
          >
            <MenuRadioItem value="stacked">
              <Rows3Icon className={VIEW_MODE_ICON_CLASS_NAME} />
              <span>{t("common:diff_stacked")}</span>
            </MenuRadioItem>
            <MenuRadioItem value="split">
              <Columns2Icon className={VIEW_MODE_ICON_CLASS_NAME} />
              <span>{t("common:diff_split")}</span>
            </MenuRadioItem>
          </MenuRadioGroup>
          <MenuCheckboxItem
            checked={props.diffIgnoreWhitespace}
            variant="switch"
            onCheckedChange={(checked) => {
              props.onDiffIgnoreWhitespaceChange(checked === true);
            }}
          >
            {t("common:ignoreWhitespaceOnlyChanges")}
          </MenuCheckboxItem>
          <MenuCheckboxItem
            checked={props.diffWordWrap}
            variant="switch"
            onCheckedChange={(checked) => {
              props.onDiffWordWrapChange(checked === true);
            }}
          >
            {t("common:diff_wrapLongLines")}
          </MenuCheckboxItem>
          <MenuCheckboxItem
            checked={props.changeMarkersEnabled}
            variant="switch"
            onCheckedChange={(checked) => {
              props.onChangeMarkersEnabledChange(checked === true);
            }}
          >
            {t("common:changeMarkers")}
          </MenuCheckboxItem>
          {props.diffCopyText ? (
            <MenuItem
              onClick={() => {
                props.onCopyDiff();
              }}
            >
              <CopyIcon className={ACTION_ICON_CLASS_NAME} />
              <span>{props.diffCopyLabel}</span>
            </MenuItem>
          ) : null}
          {props.renderableFiles.length > 0 ? (
            <MenuItem
              onClick={() => {
                props.onToggleCollapseAll();
              }}
            >
              <FolderIcon className={ACTION_ICON_CLASS_NAME} />
              <span>
                {props.allFilesCollapsed
                  ? t("common:diff_expandAllFiles")
                  : t("common:diff_collapseAllFiles")}
              </span>
            </MenuItem>
          ) : null}
        </MenuGroup>
      </ComposerPickerMenuPopup>
    </Menu>
  );
}
