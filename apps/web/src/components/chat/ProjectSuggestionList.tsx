// FILE: ProjectSuggestionList.tsx
// Purpose: The quiet list above the new-thread composer: up to three folders the user's agents
//          worked in, then a row that opens the project picker.
// Layer: Chat / empty-state entrypoint

import { memo } from "react";

import { CheckIcon, FolderIcon } from "~/lib/icons";
import { useTranslation } from "~/i18n";
import { formatRelativeTimeAgo } from "~/lib/relativeTime";
import { middleTruncatePath, type ProjectSuggestion } from "~/lib/newProjectPicker";
import { cn } from "~/lib/utils";
import { useWorkspacePathsStore } from "../../workspacePathsStore";
import { DisclosureRegion } from "../ui/DisclosureRegion";

/** Folders shown before the "Another folder" row. */
export const PROJECT_SUGGESTION_LIST_ROWS = 3;

const ROW_CLASS_NAME =
  "group/suggestion flex h-7 w-full min-w-0 items-center gap-2 rounded-lg px-3 text-left text-ui transition-colors disabled:cursor-not-allowed disabled:opacity-64 hover:bg-open-item focus-visible:bg-open-item focus-visible:outline-none dark:hover:bg-[var(--color-background-elevated-secondary)] dark:focus-visible:bg-[var(--color-background-elevated-secondary)]";

export const ProjectSuggestionList = memo(function ProjectSuggestionList(props: {
  suggestions: readonly ProjectSuggestion[];
  /** Root of the folder the draft picked, which takes the open-item fill. */
  pickedRoot: string | null;
  /** The picker is open: the list closes, so the dock sits right under the heading. */
  hidden: boolean;
  /** Why every row is held (a project is being added); null lets them be picked. */
  lockedReason?: string | null;
  onPick: (root: string) => void;
  onOpenPicker: () => void;
}) {
  const { t } = useTranslation();
  const homeDir = useWorkspacePathsStore((state) => state.homeDir);
  const rows = props.suggestions.slice(0, PROJECT_SUGGESTION_LIST_ROWS);
  if (rows.length === 0) return null;
  const locked = Boolean(props.lockedReason);
  return (
    <div data-landing-suggestions="">
      <DisclosureRegion open={!props.hidden}>
        <div
          role="list"
          aria-label={t("workspace:newProject_suggestionsLabel")}
          data-testid="project-suggestion-list"
          className="flex w-full flex-col rounded-lg border border-transparent pb-2"
        >
          {rows.map((suggestion) => {
            const picked = props.pickedRoot === suggestion.root;
            const time = formatRelativeTimeAgo(suggestion.lastActiveAt);
            return (
              <button
                key={suggestion.key}
                type="button"
                role="listitem"
                data-testid="project-suggestion-row"
                data-picked={picked ? "true" : undefined}
                className={cn(ROW_CLASS_NAME, picked && "bg-open-item dark:bg-open-item")}
                disabled={locked}
                title={props.lockedReason ?? undefined}
                onClick={() => props.onPick(suggestion.root)}
              >
                <FolderIcon className="size-4 shrink-0 text-muted-foreground" aria-hidden />
                <span
                  className={cn(
                    "min-w-0 truncate text-[var(--color-text-foreground)]",
                    picked && "font-medium",
                  )}
                >
                  {suggestion.name}
                </span>
                {picked ? <CheckIcon className="size-3.5 shrink-0" aria-hidden /> : null}
                {/* The detail slot keeps at most half the row, so the name always keeps the rest. */}
                <span className="ml-auto flex min-w-0 max-w-[50%] shrink justify-end text-ui-sm text-muted-foreground">
                  <span className="min-w-0 truncate group-hover/suggestion:hidden group-focus-visible/suggestion:hidden">
                    {t("workspace:newProject_agentAndTime", {
                      agent: suggestion.agentLabel,
                      time,
                    })}
                  </span>
                  <span
                    className="hidden min-w-0 truncate font-mono group-hover/suggestion:inline group-focus-visible/suggestion:inline"
                    title={suggestion.root}
                  >
                    {middleTruncatePath(suggestion.root, homeDir)}
                  </span>
                </span>
              </button>
            );
          })}
          <button
            type="button"
            role="listitem"
            data-testid="project-suggestion-another"
            className={cn(ROW_CLASS_NAME, "text-muted-foreground")}
            disabled={locked}
            title={props.lockedReason ?? undefined}
            onClick={props.onOpenPicker}
          >
            <FolderIcon className="size-4 shrink-0 text-muted-foreground" aria-hidden />
            <span className="min-w-0 truncate">{t("workspace:newProject_anotherFolder")}</span>
          </button>
        </div>
      </DisclosureRegion>
    </div>
  );
});
