// FILE: DiffPanelWorkspaceHeader.tsx
// Purpose: Two-row header of the workspace-layout Diff pane. Row 1 holds one merged source menu
//          (Changes, Turns, Compare with) and the git actions; row 2 holds the file and line
//          counts and the 28px review tools. No close button: the tab closes the pane.
// Layer: Diff panel UI
// Depends on: the DiffPanelToolbar menus and helpers, shared with the classic toolbar.

import { type TurnId } from "@spacevibe/contracts";
import { useState, type ReactNode } from "react";

import GitActionsControl from "~/components/GitActionsControl";
import {
  ChangesIcon,
  ChevronDownIcon,
  Columns2Icon,
  CopyIcon,
  DiffIcon,
  EllipsisIcon,
  FolderIcon,
  FoldersIcon,
  GitCommitIcon,
  RefreshCwIcon,
  Rows3Icon,
} from "~/lib/icons";
import { cn } from "~/lib/utils";
import { ELEVATED_HOVER_SURFACE_RAISED_TEXT_CLASS_NAME } from "~/surfaceStyles";
import { REPO_DIFF_SCOPE_LABELS } from "~/repoDiffScopeStore";
import { formatShortTimestamp } from "~/timestampFormat";
import { useTranslation } from "~/i18n";
import {
  DIFF_PANEL_PICKER_SCOPE_OPTIONS,
  isDiffPanelRepoScopeOption,
  resolveDiffPanelPickerLabel,
  resolveDiffPanelScopePickerValue,
} from "./DiffPanel.logic";
import { DiffPanelChangeNavigationButtons } from "./DiffPanelChangeNavigation";
import { DiffPanelCompareRefMenuSection } from "./DiffPanelCompareRefMenuSection";
import { DiffPanelFileJumpMenu } from "./DiffPanelFileJumpMenu";
import {
  DIFF_PANEL_MENU_ICON_CLASS_NAME,
  INITIAL_VISIBLE_TURN_COUNT,
  ScopeCountBadge,
  TURN_SHOW_MORE_INCREMENT,
  resolveScopeMenuIcon,
  resolveTurnNumber,
  type DiffPanelToolbarProps,
} from "./DiffPanelToolbar";
import { ComposerPickerMenuPopup } from "./chat/ComposerPickerMenuPopup";
import { Button } from "./ui/button";
import { TOOLBAR_ICON_BUTTON_TONE_CLASS_NAME } from "./ui/button-group";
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

export type DiffPanelWorkspaceHeaderProps = Omit<DiffPanelToolbarProps, "onClosePanel">;

const TURN_VALUE_PREFIX = "turn:";

// 28px square ghost buttons with a 16px glyph, regardless of the viewport breakpoint.
const HEADER_ICON_BUTTON_CLASS_NAME = cn(
  TOOLBAR_ICON_BUTTON_TONE_CLASS_NAME,
  "size-7 sm:size-7 [&_svg]:size-4",
);

// Diff colour roles live in index.css; the fallbacks keep the counts readable before they land.
const ADDED_TEXT_CLASS_NAME = "text-[color:var(--diff-added-text,var(--color-decoration-added))]";
const REMOVED_TEXT_CLASS_NAME =
  "text-[color:var(--diff-removed-text,var(--color-decoration-deleted))]";

export const DiffPanelWorkspaceHeader = function DiffPanelWorkspaceHeader(
  props: DiffPanelWorkspaceHeaderProps,
) {
  const { t, formatLocale } = useTranslation();
  const [visibleTurnCount, setVisibleTurnCount] = useState(INITIAL_VISIBLE_TURN_COUNT);

  const turnsById = props.orderedTurnDiffSummaries;
  const activeTurnId =
    props.selectedTurnId ?? (props.viewSource.kind === "turn" ? props.viewSource.turnId : null);
  const activeTurnSummary = activeTurnId
    ? turnsById.find((summary) => summary.turnId === activeTurnId)
    : undefined;

  const turnNumberLabel = (turnId: TurnId) =>
    t("common:turn", {
      value0:
        activeTurnSummary && activeTurnSummary.turnId === turnId
          ? resolveTurnNumber(activeTurnSummary, props.inferredCheckpointTurnCountByTurnId)
          : (props.inferredCheckpointTurnCountByTurnId[turnId] ?? "?"),
    });

  const sourceLabel =
    props.viewSource.kind === "turn" && activeTurnId
      ? turnNumberLabel(activeTurnId)
      : resolveDiffPanelPickerLabel(props.viewSource, props.turnScopeIntent, props.compareRef);
  const sourceIcon: ReactNode =
    props.viewSource.kind === "turn" ? (
      <DiffIcon className="size-3.5 shrink-0" />
    ) : (
      <ChangesIcon className="size-3.5 shrink-0" />
    );

  const scopeCount =
    props.viewSource.kind === "repo" ? props.scopeFileCounts[props.viewSource.scope] : undefined;
  const fileCount = props.renderableFiles.length;
  const sourceDescription = [
    sourceLabel,
    scopeCount ? `${scopeCount} files` : null,
    props.activeStats ? `+${props.activeStats.additions} -${props.activeStats.deletions}` : null,
  ]
    .filter(Boolean)
    .join(", ");

  const latestTurnId = turnsById[0]?.turnId ?? null;
  const pickerValue = resolveDiffPanelScopePickerValue({
    viewSource: props.viewSource,
    latestTurnId,
    turnScopeIntent: props.turnScopeIntent,
    compareRef: props.compareRef,
  });
  const changesValue =
    pickerValue !== null && isDiffPanelRepoScopeOption(pickerValue) ? pickerValue : "";
  const turnsValue =
    pickerValue === "allTurns" || pickerValue === "lastTurn"
      ? pickerValue
      : props.viewSource.kind === "turn" && activeTurnId
        ? `${TURN_VALUE_PREFIX}${activeTurnId}`
        : "";

  const selectedTurnIndex = activeTurnId
    ? turnsById.findIndex((summary) => summary.turnId === activeTurnId)
    : -1;
  const effectiveVisibleTurnCount = Math.max(
    visibleTurnCount,
    selectedTurnIndex >= 0 ? selectedTurnIndex + 1 : 0,
  );
  const visibleTurnSummaries = turnsById.slice(0, effectiveVisibleTurnCount);
  const hiddenTurnCount = Math.max(0, turnsById.length - visibleTurnSummaries.length);
  const nextVisibleTurnCount = Math.min(
    turnsById.length,
    effectiveVisibleTurnCount + TURN_SHOW_MORE_INCREMENT,
  );

  const fileTreeLabel = props.fileTreeOpen
    ? t("common:diff_hideFileTree")
    : t("common:diff_showFileTree");

  return (
    <div className="flex w-full min-w-0 flex-col gap-1 px-3 pb-2 pt-1 [-webkit-app-region:no-drag]">
      <div className="flex h-7 min-w-0 items-center gap-2">
        <Menu
          {...(props.scopePickerOpen !== undefined ? { open: props.scopePickerOpen } : {})}
          onOpenChange={props.onScopePickerOpenChange}
        >
          <MenuTrigger
            render={
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="min-w-0 max-w-full justify-start gap-1.5 px-2 text-ui font-normal"
                aria-label={t("common:diff_chooseDiffSource")}
                aria-description={sourceDescription}
                title={sourceDescription}
              />
            }
          >
            {sourceIcon}
            <span className="min-w-0 truncate">{sourceLabel}</span>
            <ChevronDownIcon className="size-3.5 shrink-0 text-muted-foreground" />
          </MenuTrigger>
          <ComposerPickerMenuPopup
            align="start"
            side="bottom"
            sideOffset={6}
            className="w-60 min-w-60"
          >
            <MenuGroup>
              <MenuGroupLabel>{t("workspace:diffPane_changes")}</MenuGroupLabel>
              <MenuRadioGroup
                value={changesValue}
                onValueChange={(value) => {
                  if (isDiffPanelRepoScopeOption(value)) {
                    props.onSelectRepoScope(value);
                  }
                }}
              >
                {DIFF_PANEL_PICKER_SCOPE_OPTIONS.map((scope) => (
                  <MenuRadioItem key={scope} value={scope}>
                    {resolveScopeMenuIcon(scope)}
                    <span className="min-w-0 flex-1 truncate">{REPO_DIFF_SCOPE_LABELS[scope]}</span>
                    <ScopeCountBadge count={props.scopeFileCounts[scope]} />
                  </MenuRadioItem>
                ))}
              </MenuRadioGroup>
            </MenuGroup>
            <MenuGroup>
              <MenuGroupLabel>{t("common:diff_turns")}</MenuGroupLabel>
              <MenuRadioGroup
                value={turnsValue}
                onValueChange={(value) => {
                  if (value === "allTurns") {
                    props.onSelectAllTurns();
                    return;
                  }
                  if (value === "lastTurn") {
                    props.onSelectLastTurn();
                    return;
                  }
                  if (value.startsWith(TURN_VALUE_PREFIX)) {
                    props.onSelectTurn(value.slice(TURN_VALUE_PREFIX.length) as TurnId);
                  }
                }}
              >
                <MenuRadioItem value="allTurns">
                  <GitCommitIcon className={DIFF_PANEL_MENU_ICON_CLASS_NAME} />
                  <span className="min-w-0 flex-1 truncate">{t("common:diff_allTurns")}</span>
                </MenuRadioItem>
                <MenuRadioItem value="lastTurn">
                  {resolveScopeMenuIcon("lastTurn")}
                  <span className="min-w-0 flex-1 truncate">{t("common:diff_lastTurn")}</span>
                </MenuRadioItem>
                {visibleTurnSummaries.map((summary) => (
                  <MenuRadioItem
                    key={summary.turnId}
                    value={`${TURN_VALUE_PREFIX}${summary.turnId}`}
                  >
                    <DiffIcon className="size-2.5 shrink-0 text-muted-foreground" />
                    <span className="min-w-0 flex-1 truncate">
                      {t("common:diff_turn")}{" "}
                      {resolveTurnNumber(summary, props.inferredCheckpointTurnCountByTurnId)}
                    </span>
                    <span className="shrink-0 text-ui-xs text-muted-foreground tabular-nums">
                      {formatShortTimestamp(
                        summary.completedAt,
                        props.timestampFormat,
                        formatLocale,
                      )}
                    </span>
                  </MenuRadioItem>
                ))}
              </MenuRadioGroup>
              {hiddenTurnCount > 0 ? (
                <button
                  type="button"
                  className={cn(
                    "mx-1 mt-1 flex h-8 w-[calc(100%-0.5rem)] cursor-pointer items-center justify-center rounded-md px-2 text-ui-sm",
                    "text-muted-foreground",
                    ELEVATED_HOVER_SURFACE_RAISED_TEXT_CLASS_NAME,
                  )}
                  onClick={() => setVisibleTurnCount(nextVisibleTurnCount)}
                >
                  {t("chat:show")} {Math.min(TURN_SHOW_MORE_INCREMENT, hiddenTurnCount)}{" "}
                  {t("common:more2")}
                </button>
              ) : null}
            </MenuGroup>
            <DiffPanelCompareRefMenuSection
              cwd={props.activeCwd}
              open={props.scopePickerOpen ?? false}
              compareRef={props.compareRef}
              scopeIsRef={props.viewSource.kind === "repo" && props.viewSource.scope === "ref"}
              iconClassName={DIFF_PANEL_MENU_ICON_CLASS_NAME}
              onSelectCompareRef={props.onSelectCompareRef}
            />
          </ComposerPickerMenuPopup>
        </Menu>

        <div className="ml-auto flex shrink-0 items-center">
          {props.activeCwd ? (
            <GitActionsControl
              gitCwd={props.activeCwd}
              activeThreadId={props.activeThreadId}
              hideQuickActionLabel
            />
          ) : null}
        </div>
      </div>

      <div className="flex h-7 min-w-0 items-center gap-2">
        <div className="flex min-w-0 items-center gap-2 text-ui-sm tabular-nums">
          <span className="truncate text-muted-foreground">
            {t("workspace:diffPane_filesCount", { count: fileCount })}
          </span>
          {props.activeStats ? (
            <span className="inline-flex shrink-0 items-baseline gap-1.5">
              <span className={ADDED_TEXT_CLASS_NAME}>+{props.activeStats.additions}</span>
              <span className={REMOVED_TEXT_CLASS_NAME}>−{props.activeStats.deletions}</span>
            </span>
          ) : null}
        </div>

        <div className="ml-auto flex shrink-0 items-center gap-0.5">
          <DiffPanelChangeNavigationButtons
            navigation={props.changeNavigation}
            className={HEADER_ICON_BUTTON_CLASS_NAME}
          />

          <DiffPanelFileJumpMenu
            renderableFiles={props.renderableFiles}
            selectedFilePath={props.selectedFilePath}
            resolvedTheme={props.resolvedTheme}
            onSelectFile={props.onSelectFile}
          />

          <IconButton
            variant="ghost"
            size="icon-xs"
            className={cn(
              HEADER_ICON_BUTTON_CLASS_NAME,
              props.fileTreeOpen && "bg-open-item text-foreground hover:bg-open-item",
            )}
            aria-pressed={props.fileTreeOpen}
            label={fileTreeLabel}
            title={fileTreeLabel}
            onClick={props.onToggleFileTree}
          >
            <FoldersIcon />
          </IconButton>

          <IconButton
            variant="ghost"
            size="icon-xs"
            className={HEADER_ICON_BUTTON_CLASS_NAME}
            label={t("common:reloadDiff")}
            title={t("common:reloadDiff")}
            onClick={props.onReload}
          >
            <RefreshCwIcon className={cn(props.reloading && "animate-spin")} />
          </IconButton>

          <Menu>
            <MenuTrigger
              render={
                <IconButton
                  variant="ghost"
                  size="icon-xs"
                  className={HEADER_ICON_BUTTON_CLASS_NAME}
                  label={t("common:diff_viewOptions")}
                  title={t("common:diff_viewOptions")}
                >
                  <EllipsisIcon />
                </IconButton>
              }
            />
            <ComposerPickerMenuPopup
              align="end"
              side="bottom"
              sideOffset={6}
              className="w-60 min-w-60"
            >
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
                    <Rows3Icon className="size-3.5 shrink-0 text-[var(--color-text-foreground)]" />
                    <span>{t("common:diff_stacked")}</span>
                  </MenuRadioItem>
                  <MenuRadioItem value="split">
                    <Columns2Icon className="size-3.5 shrink-0 text-[var(--color-text-foreground)]" />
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
                  <MenuItem onClick={props.onCopyDiff}>
                    <CopyIcon className={DIFF_PANEL_MENU_ICON_CLASS_NAME} />
                    <span>{props.diffCopyLabel}</span>
                  </MenuItem>
                ) : null}
                {props.renderableFiles.length > 0 ? (
                  <MenuItem onClick={props.onToggleCollapseAll}>
                    <FolderIcon className={DIFF_PANEL_MENU_ICON_CLASS_NAME} />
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
        </div>
      </div>
    </div>
  );
};
