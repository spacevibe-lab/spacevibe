// FILE: SidebarThreadRowContent.tsx
// Purpose: Owns the shared identity and status content rendered by every Sidebar thread row.
// Exports: SidebarThreadRowContent, its two-line redesign variant and the terminal-status type.

import type { ReactNode } from "react";

import { isGenericChatThreadTitle } from "@spacevibe/shared/chatThreads";
import { pluralize } from "~/i18n/pluralize";

import { useThreadHasPendingDraft } from "../composerDraftStore";
import { resolveThreadHandoffBadgeLabel } from "../lib/threadHandoff";
import { SIDEBAR_ROW_LABEL_TEXT_CLASS_NAME } from "../sidebarRowStyles";
import type { SidebarThreadSummary } from "../types";
import { TerminalIcon } from "../lib/icons";
import { cn } from "../lib/utils";
import { ProviderIcon } from "./ProviderIcon";
import { SidebarGlyph } from "./sidebarGlyphs";
import { SidebarDraftGlyph } from "./SidebarStatusTrailingGlyph";
import { Tooltip, TooltipPopup, TooltipTrigger } from "./ui/tooltip";
import { t, useTranslation } from "~/i18n";

export interface SidebarThreadTerminalStatus {
  label: "Terminal input needed" | "Terminal task completed" | "Terminal process running";
  colorClass: string;
  pulse: boolean;
}

const TERMINAL_STATUS_LABEL_KEYS: Record<SidebarThreadTerminalStatus["label"], string> = {
  "Terminal input needed": "workspace:terminalInputNeeded",
  "Terminal task completed": "workspace:terminal_taskCompleted",
  "Terminal process running": "workspace:terminal_processRunning",
};

function ProviderAvatarWithTerminal({
  thread,
  terminalStatus,
  terminalCount,
  monochrome = false,
}: {
  thread: SidebarThreadSummary;
  terminalStatus: SidebarThreadTerminalStatus | null;
  terminalCount: number;
  /** The redesign's line-2 logo: one muted tone whatever the provider mark's own colours. */
  monochrome?: boolean;
}) {
  const { t } = useTranslation();

  const provider = thread.session?.provider ?? thread.modelSelection.provider;
  const handoffSourceProvider = thread.handoff?.sourceProvider ?? null;
  const handoffTooltip = resolveThreadHandoffBadgeLabel(thread);
  const showBadge = terminalCount > 1 || terminalStatus !== null;
  const badgeTooltip =
    terminalCount > 1
      ? t("workspace:open3", {
          value0: terminalCount,
          value1: pluralize(terminalCount, "terminal"),
        })
      : terminalStatus
        ? t(TERMINAL_STATUS_LABEL_KEYS[terminalStatus.label])
        : t("workspace:status_terminalOpen");
  const badgeColorClass =
    terminalStatus?.colorClass ?? "text-[var(--color-text-foreground-tertiary)]";

  const hasHandoff = Boolean(handoffSourceProvider);
  const containerClass = cn(
    hasHandoff
      ? "relative inline-flex h-3 w-4.5 shrink-0 items-center"
      : "relative inline-flex size-3 shrink-0 items-center justify-center",
    monochrome && "text-muted-foreground grayscale [&_svg]:text-muted-foreground",
  );

  const avatarNode = hasHandoff ? (
    <span className={containerClass}>
      <span className="sidebar-icon-chip absolute left-0 top-1/2 inline-flex size-3 -translate-y-1/2 items-center justify-center rounded-full">
        <ProviderIcon provider={handoffSourceProvider!} className="size-2" />
      </span>
      <span className="sidebar-icon-chip absolute right-0 top-1/2 z-10 inline-flex size-3 -translate-y-1/2 items-center justify-center rounded-full">
        <ProviderIcon provider={provider} className="size-2" />
      </span>
    </span>
  ) : (
    <span className={containerClass}>
      <ProviderIcon provider={provider} className="size-3" />
    </span>
  );

  const wrappedAvatar =
    hasHandoff && handoffTooltip ? (
      <Tooltip>
        <TooltipTrigger render={avatarNode} />
        <TooltipPopup side="top">{handoffTooltip}</TooltipPopup>
      </Tooltip>
    ) : (
      avatarNode
    );

  return (
    <span className="relative inline-flex shrink-0 items-center">
      {wrappedAvatar}
      {showBadge ? (
        <Tooltip>
          <TooltipTrigger
            render={
              <span
                aria-label={badgeTooltip}
                className="sidebar-icon-chip absolute -top-1.5 -right-1.5 inline-flex size-3 min-w-3 items-center justify-center rounded-full px-px"
              >
                {terminalCount > 1 ? (
                  <span
                    className={cn(
                      "text-[8px] font-semibold leading-none tabular-nums",
                      badgeColorClass,
                    )}
                  >
                    {terminalCount}
                  </span>
                ) : (
                  <TerminalIcon className={cn("size-2.5", badgeColorClass)} />
                )}
              </span>
            }
          />
          <TooltipPopup side="top">{badgeTooltip}</TooltipPopup>
        </Tooltip>
      ) : null}
    </span>
  );
}

export function SidebarThreadRowContent({
  thread,
  terminalEntryPoint,
  terminalStatus,
  terminalCount,
  isActive,
  variant,
  pendingStatusColorClass,
  suffix,
  hideLeadingGlyph = false,
}: {
  thread: SidebarThreadSummary;
  terminalEntryPoint: boolean;
  terminalStatus: SidebarThreadTerminalStatus | null;
  terminalCount: number;
  isActive: boolean;
  variant: "pinned" | "standard";
  pendingStatusColorClass?: string | null | undefined;
  suffix?: ReactNode;
  /**
   * Keeps the glyph's space but hides it, for a pinned parent whose child-count chip sits on
   * top of it. Rows without a glyph still reserve one, so the chip never covers the title.
   */
  hideLeadingGlyph?: boolean;
}) {
  const showThreadProviderAvatar = !isGenericChatThreadTitle(thread.title);
  const hasPendingDraft = useThreadHasPendingDraft(thread.id);

  const leadingGlyph = terminalEntryPoint ? (
    <SidebarGlyph icon={TerminalIcon} variant="chrome" />
  ) : showThreadProviderAvatar ? (
    <ProviderAvatarWithTerminal
      thread={thread}
      terminalStatus={terminalStatus}
      terminalCount={terminalCount}
    />
  ) : null;

  return (
    <>
      {hideLeadingGlyph ? (
        <span aria-hidden="true" className="invisible flex shrink-0 items-center">
          {leadingGlyph ?? <span className="size-3" />}
        </span>
      ) : (
        leadingGlyph
      )}
      <div className="flex min-w-0 flex-1 items-center gap-1.5 text-left">
        <span
          className={cn(
            // Pinned rows size the title from its text so the suffix yields width first.
            "min-w-0 truncate-fade text-ui leading-5",
            variant === "pinned" ? "flex-auto" : "flex-1",
            isActive ? "text-foreground" : SIDEBAR_ROW_LABEL_TEXT_CLASS_NAME,
          )}
          data-testid={variant === "pinned" ? `thread-title-${thread.id}` : undefined}
        >
          {thread.title}
        </span>
        {hasPendingDraft ? <SidebarDraftGlyph /> : null}
        {pendingStatusColorClass ? (
          <span
            aria-label={t("workspace:pendingApproval")}
            className={cn("shrink-0 text-ui-xs font-medium", pendingStatusColorClass)}
          >
            {t("workspace:pending")}
          </span>
        ) : null}
        {variant === "pinned" ? suffix : null}
      </div>
      {variant === "pinned" ? null : suffix}
    </>
  );
}

/**
 * The workspace redesign's two-line thread row (DESIGN.md section 9, `workspace-sidebar`
 * switch). Line 1: the child-count chip, the title, the draft pencil and the trailing status
 * slot at the right edge. Line 2: the monochrome agent logo, the branch (or another context
 * label) and the row chips at the right end; the label truncates first, the chips never do.
 */
export function SidebarThreadRowTwoLineContent({
  thread,
  terminalEntryPoint,
  terminalStatus,
  terminalCount,
  isActive,
  leading,
  titleAccessory,
  statusSlot,
  contextLabel,
  chips,
}: {
  thread: SidebarThreadSummary;
  terminalEntryPoint: boolean;
  terminalStatus: SidebarThreadTerminalStatus | null;
  terminalCount: number;
  isActive: boolean;
  /** In-flow control before the title (the child-thread count). */
  leading?: ReactNode;
  /** Quiet marker after the title (the temporary-chat glyph). */
  titleAccessory?: ReactNode;
  /** Line 1's right edge: status glyph, jump label or hover actions. */
  statusSlot?: ReactNode;
  /** Line 2's text after the logo: the branch, or the project where the row left its group. */
  contextLabel?: string | null;
  /** Line 2's right end: pull request, worktree, fork and automation chips. */
  chips?: ReactNode;
}) {
  const hasPendingDraft = useThreadHasPendingDraft(thread.id);
  const logo = terminalEntryPoint ? (
    <SidebarGlyph icon={TerminalIcon} variant="meta" className="text-muted-foreground" />
  ) : isGenericChatThreadTitle(thread.title) ? null : (
    <ProviderAvatarWithTerminal
      thread={thread}
      terminalStatus={terminalStatus}
      terminalCount={terminalCount}
      monochrome
    />
  );

  return (
    <div className="flex min-w-0 flex-1 flex-col gap-0.5 text-left">
      <div className="flex min-w-0 items-center gap-2">
        {leading}
        <span
          className={cn(
            "min-w-0 flex-1 truncate-fade text-ui leading-5",
            isActive ? "text-foreground" : SIDEBAR_ROW_LABEL_TEXT_CLASS_NAME,
          )}
        >
          {thread.title}
        </span>
        {titleAccessory}
        {hasPendingDraft ? (
          // D59: muted, so orange stays reserved for the needs-you glyphs.
          <SidebarDraftGlyph className="text-muted-foreground dark:text-muted-foreground" />
        ) : null}
        {statusSlot}
      </div>
      <div className="flex h-4 min-w-0 items-center gap-1.5">
        {logo}
        {contextLabel ? (
          <span className="min-w-0 flex-1 truncate text-ui-sm leading-4 text-muted-foreground">
            {contextLabel}
          </span>
        ) : (
          <span className="flex-1" />
        )}
        {chips}
      </div>
    </div>
  );
}
