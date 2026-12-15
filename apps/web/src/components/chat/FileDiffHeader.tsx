// FILE: FileDiffHeader.tsx
// Purpose: SpaceVibe-styled file header for @pierre/diffs cards in side panels
//          (PR Code tab, review DiffPanel, Git pane). Replaces Pierre's default
//          path/+N chrome with the same icon / filename+dir / DiffStat language
//          used by the jump menu and explorer rows.
// Layer: Chat/diff UI primitives

import type { FileDiffMetadata } from "@pierre/diffs/react";
import { type ReactNode } from "react";

import {
  resolveFileDiffPath,
  splitRepoRelativePath,
  summarizeFileDiffStats,
} from "~/lib/diffRendering";
import { cn } from "~/lib/utils";
import { DiffStat } from "./DiffStatLabel";
import { FileEntryIcon } from "./FileEntryIcon";
import { useTranslation } from "~/i18n";

function stripPatchPathPrefix(path: string): string {
  return path.startsWith("a/") || path.startsWith("b/") ? path.slice(2) : path;
}

export const FileDiffHeader = function FileDiffHeader(props: {
  fileDiff: FileDiffMetadata;
  theme: "light" | "dark";
  /** Optional trailing chrome (file-actions menu, collapse chevron, etc.). */
  trailing?: ReactNode;
  /** Optional leading chrome (collapse chevron) shown before the file icon; workspace variant. */
  leading?: ReactNode;
  /** `workspace` is the redesigned diff pane row: New tag, role-token counts, 32px row. */
  variant?: "default" | "workspace";
}) {
  const { t } = useTranslation();

  const filePath = resolveFileDiffPath(props.fileDiff);
  const { dir, name } = splitRepoRelativePath(filePath);
  const changeType = props.fileDiff.type;
  const isRename = changeType === "rename-pure" || changeType === "rename-changed";
  const prevLeaf =
    isRename && props.fileDiff.prevName
      ? splitRepoRelativePath(stripPatchPathPrefix(props.fileDiff.prevName)).name
      : null;
  const prevPath =
    isRename && props.fileDiff.prevName ? stripPatchPathPrefix(props.fileDiff.prevName) : null;
  const stat = summarizeFileDiffStats([props.fileDiff]);

  if (props.variant === "workspace") {
    return (
      <div
        data-diff-file-header=""
        className="font-system-ui flex h-8 w-full min-w-0 items-center gap-2 px-2 text-ui text-foreground"
        title={prevPath ? t("chat:symbol9", { value0: prevPath, value1: filePath }) : filePath}
      >
        {props.leading ? (
          <span className="inline-flex shrink-0 items-center">{props.leading}</span>
        ) : null}
        <FileEntryIcon
          pathValue={filePath}
          kind="file"
          theme={props.theme}
          className="size-3.5 shrink-0 text-[var(--color-text-foreground)] opacity-70 dark:opacity-80"
        />
        <div className="flex min-w-0 flex-1 items-baseline gap-2 overflow-hidden">
          {prevLeaf ? (
            <>
              <span className="shrink-0 truncate text-ui-sm text-muted-foreground line-through">
                {prevLeaf}
              </span>
              <span className="shrink-0 text-ui-sm text-muted-foreground" aria-hidden>
                →
              </span>
            </>
          ) : null}
          <span className="shrink-0 truncate text-ui font-medium text-foreground">{name}</span>
          {dir ? (
            <span className="min-w-0 truncate text-ui-sm text-muted-foreground">{dir}</span>
          ) : null}
          {changeType === "new" ? (
            <span className="shrink-0 rounded-md bg-muted px-1.5 text-ui-xs text-muted-foreground">
              {t("chat:diff_newFileTag")}
            </span>
          ) : null}
        </div>
        {stat.additions > 0 || stat.deletions > 0 ? (
          <span className="inline-flex shrink-0 items-baseline gap-2 text-ui-sm tabular-nums">
            <span className="text-[color:var(--diff-added-text)]">+{stat.additions}</span>
            <span className="text-[color:var(--diff-removed-text)]">−{stat.deletions}</span>
          </span>
        ) : null}
        {props.trailing ? (
          <span className="inline-flex shrink-0 items-center gap-0.5">{props.trailing}</span>
        ) : null}
      </div>
    );
  }

  return (
    <div
      data-diff-file-header=""
      className={cn(
        "font-system-ui flex w-full min-w-0 items-center gap-2 px-2.5 py-1.5",
        "text-ui text-foreground",
      )}
      title={prevPath ? t("chat:symbol9", { value0: prevPath, value1: filePath }) : filePath}
    >
      <span className="inline-flex size-4 shrink-0 items-center justify-center text-[var(--color-text-foreground-tertiary)]">
        <FileEntryIcon
          pathValue={filePath}
          kind="file"
          theme={props.theme}
          className="size-3.5 text-[var(--color-text-foreground)] opacity-70 dark:opacity-80"
        />
      </span>
      <div className="flex min-w-0 flex-1 items-baseline gap-1.5 overflow-hidden">
        {prevLeaf ? (
          <>
            <span className="shrink-0 truncate text-ui-sm text-[var(--color-text-foreground-tertiary)] line-through">
              {prevLeaf}
            </span>
            <span
              className="shrink-0 text-ui-sm text-[var(--color-text-foreground-tertiary)]"
              aria-hidden
            >
              →
            </span>
          </>
        ) : null}
        <span className="shrink-0 truncate text-ui-sm font-medium text-foreground">{name}</span>
        {dir ? (
          <span className="min-w-0 truncate text-ui-sm text-[var(--color-text-foreground-tertiary)]">
            {dir}
          </span>
        ) : null}
      </div>
      <DiffStat
        additions={stat.additions}
        deletions={stat.deletions}
        className="shrink-0 text-ui-xs tabular-nums"
      />
      {props.trailing ? (
        <span className="inline-flex shrink-0 items-center gap-0.5">{props.trailing}</span>
      ) : null}
    </div>
  );
};
