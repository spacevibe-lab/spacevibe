// FILE: DiffPanelWorkspaceEmptyState.tsx
// Purpose: Centred empty state for the workspace Diff pane: one title, one muted line, at most one next step.
// Layer: Web diff presentation

import { useTranslation } from "~/i18n";
import { Button } from "./ui/button";

export type DiffWorkspaceEmptyStateKind = "noChanges" | "noTurns" | "noNetChanges";

export interface DiffWorkspaceEmptyStateCopy {
  titleKey: string;
  descriptionKey: string | null;
  /** Interpolation values for `descriptionKey`. */
  descriptionValues?: { source: string };
  actionKey: string | null;
}

/** Which copy a kind shows. `sourceLabel` names the source for `noChanges` (null means working tree). */
export function resolveDiffWorkspaceEmptyStateCopy(
  kind: DiffWorkspaceEmptyStateKind,
  sourceLabel: string | null = null,
): DiffWorkspaceEmptyStateCopy {
  switch (kind) {
    case "noChanges":
      return {
        titleKey: "common:diffWorkspace_noChanges",
        ...(sourceLabel === null
          ? { descriptionKey: "common:diffWorkspace_noChangesWorkingTree" }
          : {
              descriptionKey: "common:diffWorkspace_noChangesInSource",
              descriptionValues: { source: sourceLabel },
            }),
        actionKey: "common:diffWorkspace_compareWith",
      };
    case "noTurns":
      return {
        titleKey: "common:diffWorkspace_noTurns",
        descriptionKey: "common:diffWorkspace_noTurnsBody",
        actionKey: "common:diffWorkspace_showWorkingTree",
      };
    case "noNetChanges":
      return {
        titleKey: "common:diffWorkspace_noNetChanges",
        descriptionKey: null,
        actionKey: null,
      };
  }
}

export function DiffPanelWorkspaceEmptyState(props: {
  kind: DiffWorkspaceEmptyStateKind;
  /** Name of the source being viewed; omit for the working tree. */
  sourceLabel?: string | null;
  onCompareWith?: () => void;
  onShowWorkingTree?: () => void;
}) {
  const { t } = useTranslation();
  const copy = resolveDiffWorkspaceEmptyStateCopy(props.kind, props.sourceLabel ?? null);
  const onAction =
    props.kind === "noChanges"
      ? props.onCompareWith
      : props.kind === "noTurns"
        ? props.onShowWorkingTree
        : undefined;

  return (
    <div
      data-diff-workspace-empty-state={props.kind}
      className="flex min-h-0 flex-1 flex-col items-center justify-center gap-1 px-6 py-6 text-center text-ui leading-snug"
    >
      <p className="font-medium text-foreground">{t(copy.titleKey)}</p>
      {copy.descriptionKey ? (
        <p className="text-muted-foreground">{t(copy.descriptionKey, copy.descriptionValues)}</p>
      ) : null}
      {copy.actionKey && onAction ? (
        <Button type="button" variant="outline" size="sm" className="mt-3" onClick={onAction}>
          {t(copy.actionKey)}
        </Button>
      ) : null}
    </div>
  );
}
