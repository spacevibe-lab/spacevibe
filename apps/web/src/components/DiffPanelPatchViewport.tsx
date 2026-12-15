// FILE: DiffPanelPatchViewport.tsx
// Purpose: Memoized diff body for the review panel — only re-renders when the active
//          patch or display settings change, not on unrelated chat activity.
// Layer: Diff panel UI

import type { FileDiffMetadata } from "@pierre/diffs/react";
import { memo, type ReactNode } from "react";
import { cn } from "~/lib/utils";
import type { RenderablePatch } from "~/lib/diffRendering";
import { DiffPanelFileList, type DiffFileChatActions } from "./DiffPanelFileList";
import type { DiffLineBlameTarget } from "./DiffLineBlamePopover";
import { DiffPanelLoadingState } from "./DiffPanelShell";
import { PanelStateMessage } from "./chat/PanelStateMessage";
import { useTranslation } from "~/i18n";

type DiffRenderMode = "stacked" | "split";

export const DiffPanelPatchViewport = memo(
  function DiffPanelPatchViewport(props: {
    renderablePatch: RenderablePatch | null;
    renderableFiles: ReadonlyArray<FileDiffMetadata>;
    resolvedTheme: "light" | "dark";
    diffRenderMode: DiffRenderMode;
    diffWordWrap: boolean;
    workspaceRoot: string | null;
    collapsedFiles: ReadonlySet<string>;
    onToggleFileCollapsed: (fileKey: string) => void;
    chatActions?: DiffFileChatActions | undefined;
    onBlameLine?: ((target: DiffLineBlameTarget) => void) | undefined;
    workspaceLayout?: boolean | undefined;
    /** Workspace layout: replaces the plain "no changes" label when the selection is empty. */
    emptyState?: ReactNode;
    isLoading: boolean;
    hasNoChanges: boolean;
    error: string | null;
    refreshStatus?: string | null;
    loadingLabel: string;
    emptyLabel: string;
    unavailableLabel: string;
    viewKind: "repo" | "turn";
  }) {
    const { t } = useTranslation();

    const viewportClassName = "flex h-full min-h-0 w-full flex-1 flex-col";
    const refreshStatus = props.refreshStatus ? (
      <p
        role="status"
        className="shrink-0 px-3 py-2 text-ui-xs text-[var(--color-text-foreground-tertiary)]"
      >
        {props.refreshStatus}
      </p>
    ) : null;

    if (props.error && !props.renderablePatch) {
      return (
        <div className={viewportClassName}>
          <PanelStateMessage
            density="compact"
            fill="flex"
            className="items-start justify-start px-3 pt-3"
          >
            <p className="text-left text-ui-sm text-red-500/80">{props.error}</p>
          </PanelStateMessage>
        </div>
      );
    }

    if (!props.renderablePatch) {
      if (refreshStatus) {
        return (
          <div className={viewportClassName}>
            <PanelStateMessage density="compact" fill="flex">
              {refreshStatus}
            </PanelStateMessage>
          </div>
        );
      }
      if (props.isLoading) {
        return (
          <div className={viewportClassName}>
            <DiffPanelLoadingState label={props.loadingLabel} />
          </div>
        );
      }
      if (props.hasNoChanges && props.emptyState) {
        return <div className={viewportClassName}>{props.emptyState}</div>;
      }
      return (
        <div className={viewportClassName}>
          <PanelStateMessage density="compact" fill="flex">
            <p>
              {props.hasNoChanges
                ? props.emptyLabel
                : props.viewKind === "repo"
                  ? props.unavailableLabel
                  : t("common:noPatchAvailableForThisSelection")}
            </p>
          </PanelStateMessage>
        </div>
      );
    }

    if (props.renderablePatch.kind === "files") {
      return (
        <div className={viewportClassName}>
          {refreshStatus}
          <DiffPanelFileList
            renderableFiles={props.renderableFiles}
            resolvedTheme={props.resolvedTheme}
            diffRenderMode={props.diffRenderMode}
            diffWordWrap={props.diffWordWrap}
            workspaceRoot={props.workspaceRoot}
            collapsedFiles={props.collapsedFiles}
            onToggleFileCollapsed={props.onToggleFileCollapsed}
            chatActions={props.chatActions}
            onBlameLine={props.onBlameLine}
            workspaceLayout={props.workspaceLayout}
          />
        </div>
      );
    }

    return (
      <div className={cn(viewportClassName, "overflow-auto p-2")}>
        {refreshStatus}
        <div className="space-y-2">
          <p className="text-ui-sm text-[var(--color-text-foreground-tertiary)]">
            {props.renderablePatch.reason}
          </p>
          <pre
            className={cn(
              "max-h-[72vh] rounded-md border border-border bg-background/70 p-3 font-mono text-ui-sm leading-relaxed text-muted-foreground",
              props.diffWordWrap
                ? "overflow-auto whitespace-pre-wrap wrap-break-word"
                : "overflow-auto",
            )}
          >
            {props.renderablePatch.text}
          </pre>
        </div>
      </div>
    );
  },
  (previous, next) => {
    return (
      previous.renderablePatch === next.renderablePatch &&
      previous.renderableFiles === next.renderableFiles &&
      previous.resolvedTheme === next.resolvedTheme &&
      previous.diffRenderMode === next.diffRenderMode &&
      previous.diffWordWrap === next.diffWordWrap &&
      previous.workspaceRoot === next.workspaceRoot &&
      previous.collapsedFiles === next.collapsedFiles &&
      previous.onToggleFileCollapsed === next.onToggleFileCollapsed &&
      previous.chatActions === next.chatActions &&
      previous.onBlameLine === next.onBlameLine &&
      previous.workspaceLayout === next.workspaceLayout &&
      previous.emptyState === next.emptyState &&
      previous.isLoading === next.isLoading &&
      previous.hasNoChanges === next.hasNoChanges &&
      previous.error === next.error &&
      previous.refreshStatus === next.refreshStatus &&
      previous.loadingLabel === next.loadingLabel &&
      previous.emptyLabel === next.emptyLabel &&
      previous.unavailableLabel === next.unavailableLabel &&
      previous.viewKind === next.viewKind
    );
  },
);
