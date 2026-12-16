// FILE: SidebarActivityView.tsx
// Purpose: The sidebar's flat views (Recent, Done, Snoozed): two-line thread rows (title and
//          status glyph, then the agent logo, project and chips) with settle, pin and archive.
// Layer: Sidebar UI component
// Exports: SidebarActivityView, ActivityThreadRow

import {
  useCallback,
  useEffect,
  useEffectEvent,
  useMemo,
  useRef,
  useState,
  type MouseEvent,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
  type Ref,
} from "react";

import type { OrchestrationThreadPullRequest, ProjectId, ThreadId } from "@spacevibe/contracts";
import { resolveThreadEnvironmentPresentation } from "~/lib/threadEnvironment";

import { WorktreeIcon } from "~/lib/icons";
import { beginThreadDrag, endThreadDrag } from "~/lib/threadDrag";
import { cn } from "~/lib/utils";
import {
  SIDEBAR_ROW_ACTIVE_CLASS_NAME,
  SIDEBAR_ROW_FOCUS_CLASS_NAME,
  SIDEBAR_ROW_HOVER_CLASS_NAME,
  SIDEBAR_ROW_SNOOZE_REMINDER_CLASS_NAME,
  sidebarHoverRevealHideClassName,
  SIDEBAR_EMPTY_STATE_CLASS_NAME,
} from "../sidebarRowStyles";
import { resolveThreadPullRequestFallback } from "../hooks/useThreadPullRequests";
import { useThreadIdsWithPendingDraft } from "../composerDraftStore";
import { useNowMs } from "../hooks/useNowMs";
import type { Project, SidebarThreadSummary } from "../types";
import type { WorkspaceThreadEntry } from "../lib/hosts/workspaceSidebar";
import { WorkspaceThreadActions } from "./hosts/WorkspaceProjects";
import { SnoozeCountdown } from "./SnoozeCountdown";
import { PrStateChip, PrStateCountChip } from "./pullRequest/PrStateChip";
import {
  createSidebarThreadHoverAnchorId,
  resolveSidebarThreadListPaging,
  resolveThreadContextProjectLabel,
  resolveThreadStatusTrailingIndicator,
  type ThreadStatusPill,
} from "./Sidebar.logic";
import {
  buildActivityViewModel,
  resolveActivitySectionRows,
  isThreadSettledForActivity,
  resolveActivityRowPullRequests,
  resolveActivityThreadReadAt,
} from "./SidebarActivityView.logic";
import { sidebarGlyphClass } from "./sidebarGlyphs";
import { SIDEBAR_HOVER_CARD_TRIGGER_PROPS } from "./sidebarHoverCardStyles";
import {
  createSidebarThreadRowGestures,
  type SidebarRowContextMenuPosition,
  type SidebarThreadRowGestureProps,
} from "./sidebarThreadRowGestures";
import { SidebarSectionLabel, SidebarShowMoreRow } from "./SidebarListSection";
import { SidebarStatusShapeGlyph } from "./SidebarStatusTrailingGlyph";
import { SidebarThreadRowTwoLineContent } from "./SidebarThreadRowContent";
import { ThreadRowQuickActions } from "./ThreadRowQuickActions";
import {
  buildWorkspaceDoneThreads,
  buildWorkspaceRecentSections,
  type WorkspaceSidebarFlatView,
} from "./workspaceSidebarViews.logic";
import { ShortcutKbd } from "./ui/kbd";
import { Tooltip, TooltipTrigger } from "./ui/tooltip";
import { useTranslation } from "~/i18n";

// The two-line row's first line is centred 16px down (6px padding, 20px line); the status
// glyph and hover actions sit at its right.
const ACTIVITY_ROW_TITLE_SLOT_CLASS_NAME = "absolute top-1.5 right-1";
const ACTIVITY_ROW_ACTIONS_REVEAL_CLASS_NAME =
  "inline-flex opacity-0 transition-opacity group-hover/activity-row:opacity-100 group-focus-within/activity-row:opacity-100";
// The project line's PR, its own press target above the row's.
const ACTIVITY_ROW_PULL_REQUEST_CLASS_NAME =
  "pointer-events-auto text-ui-xs min-h-5 min-w-5 shrink-0 justify-center [&_svg]:size-3";
const ACTIVITY_LIST_BASE_LIMIT = 20;
const ACTIVITY_LIST_PAGE_SIZE = 20;
const EMPTY_THREADS: SidebarThreadSummary[] = [];

interface ExternalActivityRow {
  hostName: string;
  onOpen: () => void;
  status: ThreadStatusPill | null;
  entry?: WorkspaceThreadEntry;
}

export function ActivityThreadRow({
  thread,
  project,
  external,
  isActive,
  isOpen = isActive,
  isSettled,
  isPinned,
  pr,
  status,
  threadJumpLabel,
  onOpen,
  onOpenPullRequest,
  onSetSettled,
  onReturnSnoozed,
  onTogglePinned,
  onArchive,
  onRename,
  onRenamePointerUp,
  onContextMenu,
  renderHoverCard,
  rowRef,
}: {
  thread: SidebarThreadSummary;
  project: Project | undefined;
  external?: ExternalActivityRow | undefined;
  isActive: boolean;
  isOpen?: boolean;
  isSettled: boolean;
  isPinned: boolean;
  pr: OrchestrationThreadPullRequest | null;
  status: ThreadStatusPill | null;
  threadJumpLabel: string | null;
  onOpen: () => void;
  onOpenPullRequest: (event: MouseEvent<HTMLElement>, pr: OrchestrationThreadPullRequest) => void;
  onSetSettled: (settled: boolean) => void;
  onReturnSnoozed: () => void;
  onTogglePinned: () => void;
  onArchive: () => void;
  onRename: (threadId: ThreadId) => void;
  onRenamePointerUp: (event: ReactPointerEvent<HTMLElement>, threadId: ThreadId) => void;
  onContextMenu: (threadId: ThreadId, position: SidebarRowContextMenuPosition) => void;
  renderHoverCard: (anchorId: string) => ReactNode;
  rowRef?: Ref<HTMLButtonElement>;
}) {
  const { t } = useTranslation();

  const hoverAnchorId = createSidebarThreadHoverAnchorId({
    scope: "activity",
    threadId: thread.id,
  });
  const actionToneClassName = "text-[var(--color-text-foreground-tertiary)]";
  // One trailing slot, top-right, shared by every status: the accent dot for an
  // unread completion and the running spinner (or state dot) for everything
  // else — same rule and same glyphs the classic thread/project rows use.
  const trailingStatus = resolveThreadStatusTrailingIndicator({
    status,
    isActive: isOpen,
    slotOccupied: Boolean(threadJumpLabel),
  });
  // Rename/context-menu gestures live on the row wrapper (not the row button) so
  // they also fire over the trailing status and hover-action cluster, which are
  // absolutely positioned siblings of the button.
  const rowGestures = external
    ? undefined
    : createSidebarThreadRowGestures({
        threadId: thread.id,
        onRename,
        onRenamePointerUp,
        onContextMenu,
      });
  // A worktree is marked beside the title, as on the project list's thread rows.
  const { worktreeBadgeLabel } = resolveThreadEnvironmentPresentation({
    envMode: thread.envMode,
    worktreePath: thread.worktreePath,
  });
  // Remote rows show no PR; several PRs share one chip that lists them.
  const [rowPullRequest, ...otherPullRequests] = resolveActivityRowPullRequests(
    external ? null : pr,
    thread.pullRequests,
  );
  // The whole row is one press target, so the PR chip is the only other one. Its content
  // is drawn above it and lets presses through everywhere but the chip.
  const rowButton = (
    <button
      ref={rowRef}
      aria-current={isActive ? "page" : undefined}
      type="button"
      onClick={onOpen}
      title={external ? `${thread.title} — ${external.hostName}` : undefined}
      aria-label={external ? `${thread.title}, ${external.hostName}` : thread.title}
      // Same native drag as the classic thread rows: drop on a chat pane to
      // split, or on a composer to @mention the chat. The visible row is the image.
      draggable={!external}
      onDragStart={
        external
          ? undefined
          : (event) =>
              beginThreadDrag(event, thread.id, event.currentTarget.closest("[data-thread-item]"))
      }
      onDragEnd={external ? undefined : endThreadDrag}
      data-testid={`activity-thread-${thread.id}`}
      className={cn(
        "absolute inset-0 cursor-pointer rounded-lg select-none",
        SIDEBAR_ROW_FOCUS_CLASS_NAME,
        isActive ? SIDEBAR_ROW_ACTIVE_CLASS_NAME : SIDEBAR_ROW_HOVER_CLASS_NAME,
        status?.label === "Reminder" && !isActive && SIDEBAR_ROW_SNOOZE_REMINDER_CLASS_NAME,
      )}
    />
  );
  const localQuickActions = !external ? (
    <span
      className={cn(ACTIVITY_ROW_TITLE_SLOT_CLASS_NAME, ACTIVITY_ROW_ACTIONS_REVEAL_CLASS_NAME)}
    >
      <ThreadRowQuickActions
        threadId={thread.id}
        isPinned={isPinned}
        isSettled={isSettled}
        isSnoozed={thread.snoozedUntil != null}
        toneClassName={actionToneClassName}
        onTogglePinned={onTogglePinned}
        onArchive={onArchive}
        onDone={() => {
          if (thread.snoozedUntil != null) onReturnSnoozed();
          else onSetSettled(!isSettled);
        }}
      />
    </span>
  ) : null;
  // A row outside its project names it on line 2; a remote one adds its computer (D49, D58).
  const projectLabel = resolveThreadContextProjectLabel(project, t("workspace:sidebar_noProject"));
  const hasRowActions = !external || Boolean(external.entry);
  const rowContent = (
    <>
      {rowButton}
      <div className="pointer-events-none relative flex min-w-0 px-2 py-1.5 select-none">
        <SidebarThreadRowTwoLineContent
          thread={thread}
          terminalEntryPoint={false}
          terminalStatus={null}
          terminalCount={0}
          isActive={isActive}
          statusSlot={
            <span
              className={cn(
                "flex min-w-3 shrink-0 items-center justify-end",
                hasRowActions &&
                  "group-hover/activity-row:min-w-[4.25rem] group-focus-within/activity-row:min-w-[4.25rem]",
              )}
            >
              {threadJumpLabel ? (
                <ShortcutKbd
                  shortcutLabel={threadJumpLabel}
                  title={threadJumpLabel}
                  groupClassName={sidebarHoverRevealHideClassName("activity-row")}
                />
              ) : trailingStatus ? (
                <span
                  className={cn(
                    "inline-flex",
                    hasRowActions && sidebarHoverRevealHideClassName("activity-row"),
                  )}
                >
                  <SidebarStatusShapeGlyph status={trailingStatus} playsFinishTransition />
                </span>
              ) : null}
            </span>
          }
          contextLabel={external ? `${projectLabel} · ${external.hostName}` : projectLabel}
          chips={
            <>
              {thread.snoozedUntil != null ? (
                <span className="shrink-0 text-ui-sm leading-4 text-muted-foreground tabular-nums">
                  <SnoozeCountdown snoozedUntil={thread.snoozedUntil} variant="remaining" />
                </span>
              ) : null}
              {worktreeBadgeLabel ? (
                <WorktreeIcon
                  className={sidebarGlyphClass("meta", "shrink-0 text-muted-foreground")}
                  aria-label={worktreeBadgeLabel}
                />
              ) : null}
              {rowPullRequest && otherPullRequests.length > 0 ? (
                <PrStateCountChip
                  pullRequests={[rowPullRequest, ...otherPullRequests]}
                  className={ACTIVITY_ROW_PULL_REQUEST_CLASS_NAME}
                  onOpen={onOpenPullRequest}
                />
              ) : rowPullRequest ? (
                <PrStateChip
                  pr={rowPullRequest}
                  className={ACTIVITY_ROW_PULL_REQUEST_CLASS_NAME}
                  onOpen={(event) => onOpenPullRequest(event, rowPullRequest)}
                />
              ) : null}
            </>
          }
        />
      </div>
      {localQuickActions}
    </>
  );

  // Every row, local or on another computer, opens the same hover card.
  const withHoverCard = (children: ReactNode, rowProps?: SidebarThreadRowGestureProps) => (
    <Tooltip>
      <TooltipTrigger
        {...SIDEBAR_HOVER_CARD_TRIGGER_PROPS}
        render={
          <div
            data-thread-hover-anchor={hoverAnchorId}
            className="group/activity-row relative"
            data-thread-item
            {...rowProps}
          />
        }
      >
        {children}
      </TooltipTrigger>
      {renderHoverCard(hoverAnchorId)}
    </Tooltip>
  );
  if (external?.entry) {
    return (
      <WorkspaceThreadActions entry={external.entry}>
        {({ rowEvents, quickActions }) =>
          withHoverCard(
            <>
              {rowContent}
              <span
                className={cn(
                  ACTIVITY_ROW_TITLE_SLOT_CLASS_NAME,
                  ACTIVITY_ROW_ACTIONS_REVEAL_CLASS_NAME,
                )}
              >
                {quickActions}
              </span>
            </>,
            rowEvents,
          )
        }
      </WorkspaceThreadActions>
    );
  }
  return withHoverCard(rowContent, external ? undefined : rowGestures);
}

/**
 * One of the sidebar's flat views (D45): Recent, Done or Snoozed, as two-line rows. The
 * sidebar's view row owns the controls; this lists only the threads the view shows.
 */
export function SidebarActivityView({
  threads,
  projectById,
  externalRows,
  activeThreadId,
  visualActiveThreadId = activeThreadId,
  pinnedThreadIdSet,
  settledOverrideByThreadId,
  threadsHydrated,
  resolveThreadStatus,
  onOpenThread,
  onOpenThreadPullRequest,
  onSetThreadSettled,
  onReturnSnoozedThread,
  onToggleThreadPinned,
  onArchiveThread,
  onMarkThreadRead,
  onRenameThread,
  onThreadRenamePointerUp,
  onThreadContextMenu,
  renderThreadHoverCard,
  prByThreadId,
  threadJumpLabelByThreadId,
  onVisibleThreadIdsChange,
  workspaceView,
}: {
  threads: readonly SidebarThreadSummary[];
  projectById: ReadonlyMap<ProjectId, Project>;
  externalRows?: ReadonlyMap<ThreadId, ExternalActivityRow> | undefined;
  activeThreadId: ThreadId | null;
  /** A hidden child can select its root row while the real chat still owns unread/draft state. */
  visualActiveThreadId?: ThreadId | null;
  pinnedThreadIdSet: ReadonlySet<ThreadId>;
  settledOverrideByThreadId: ReadonlyMap<ThreadId, boolean>;
  threadsHydrated: boolean;
  prByThreadId: ReadonlyMap<ThreadId, OrchestrationThreadPullRequest | null>;
  threadJumpLabelByThreadId: ReadonlyMap<ThreadId, string>;
  onVisibleThreadIdsChange: (threadIds: readonly ThreadId[]) => void;
  resolveThreadStatus: (thread: SidebarThreadSummary) => ThreadStatusPill | null;
  onOpenThread: (threadId: ThreadId) => void;
  /** PR chip click: plain click opens it in the thread, cmd/ctrl/middle-click on GitHub. */
  onOpenThreadPullRequest: (
    event: MouseEvent<HTMLElement>,
    thread: SidebarThreadSummary,
    pr: OrchestrationThreadPullRequest,
  ) => void;
  onSetThreadSettled: (threadId: ThreadId, settled: boolean) => void;
  onReturnSnoozedThread: (threadId: ThreadId) => void;
  onToggleThreadPinned: (threadId: ThreadId) => void;
  onArchiveThread: (threadId: ThreadId) => void;
  /** Records a completion or snooze reminder as seen (the sidebar's markThreadVisited). */
  onMarkThreadRead: (threadId: ThreadId, readAt?: string) => void;
  /** Double-click a row (the sidebar's rename gesture). */
  onRenameThread: (threadId: ThreadId) => void;
  /** Touch/pen double-tap fallback for the same rename gesture. */
  onThreadRenamePointerUp: (event: ReactPointerEvent<HTMLElement>, threadId: ThreadId) => void;
  /** Right-click a row: the full thread menu, including Copy Thread ID. */
  onThreadContextMenu: (threadId: ThreadId, position: SidebarRowContextMenuPosition) => void;
  /** Same rich hover card the project thread rows show at the sidebar edge. */
  renderThreadHoverCard: (thread: SidebarThreadSummary, anchorId: string) => ReactNode;
  /** Recent, Done or Snoozed. */
  workspaceView: WorkspaceSidebarFlatView;
}) {
  const { t } = useTranslation();

  const [earlierExtraPages, setEarlierExtraPages] = useState(0);

  // Remote rows carry the status resolved by their owner, never the controller's store.
  const resolveRowStatus = useCallback(
    (thread: SidebarThreadSummary) =>
      externalRows?.has(thread.id)
        ? externalRows.get(thread.id)!.status
        : resolveThreadStatus(thread),
    [externalRows, resolveThreadStatus],
  );
  const draftThreadIdSet = useThreadIdsWithPendingDraft();
  const preparingThreadIdSet = useMemo(
    () =>
      new Set(
        threads
          .filter((thread) => resolveRowStatus(thread)?.label === "Preparing worktree")
          .map((thread) => thread.id),
      ),
    [threads, resolveRowStatus],
  );

  // The flat views always span every project.
  const model = useMemo(
    () =>
      buildActivityViewModel({
        threads,
        pinnedThreadIdSet,
        draftThreadIdSet,
        preparingThreadIdSet,
        activeThreadId,
        settledOverrideByThreadId,
        projectFilterIds: null,
        includeIdleThreads: true,
      }),
    [
      activeThreadId,
      draftThreadIdSet,
      threads,
      preparingThreadIdSet,
      pinnedThreadIdSet,
      settledOverrideByThreadId,
    ],
  );
  // Coarse clock so the date bucketing memo stays effective across renders that
  // happen within the same minute; buckets are day-granular anyway. The shared clock
  // ticks each minute (reading Date.now() during render is impure).
  const clockMs = useNowMs(true, 60_000);
  const nowMs = Math.floor(clockMs / 60_000) * 60_000;
  const workspaceRecent = useMemo(
    () =>
      workspaceView === "recent"
        ? buildWorkspaceRecentSections(
            model,
            (thread) => isThreadSettledForActivity(thread, settledOverrideByThreadId),
            nowMs,
          )
        : null,
    [model, nowMs, settledOverrideByThreadId, workspaceView],
  );
  const workspaceDoneThreads = useMemo(
    () =>
      workspaceView === "done"
        ? buildWorkspaceDoneThreads(model, (thread) =>
            isThreadSettledForActivity(thread, settledOverrideByThreadId),
          )
        : EMPTY_THREADS,
    [model, settledOverrideByThreadId, workspaceView],
  );
  const workspaceListThreads =
    workspaceView === "recent"
      ? (workspaceRecent?.earlier ?? EMPTY_THREADS)
      : workspaceView === "done"
        ? workspaceDoneThreads
        : model.snoozed;
  // Recent pages its Earlier section; Done and Snoozed page their one list.
  const workspaceListPaging = resolveSidebarThreadListPaging({
    totalCount: workspaceListThreads.length,
    baseLimit: ACTIVITY_LIST_BASE_LIMIT,
    pageSize: ACTIVITY_LIST_PAGE_SIZE,
    requestedExtraPages: earlierExtraPages,
  });
  const workspaceListRows = useMemo(
    () =>
      resolveActivitySectionRows(workspaceListThreads, {
        open: true,
        previewLimit: workspaceListPaging.previewLimit,
        activeThreadId: visualActiveThreadId,
      }).visible,
    [visualActiveThreadId, workspaceListPaging.previewLimit, workspaceListThreads],
  );
  const visibleThreadIds = useMemo(
    () =>
      [...(workspaceRecent?.today ?? EMPTY_THREADS), ...workspaceListRows].map(
        (thread) => thread.id,
      ),
    [workspaceListRows, workspaceRecent],
  );
  const visibleThreadIdsFingerprint = visibleThreadIds.join("\0");
  const activeRowRef = useRef<HTMLButtonElement | null>(null);
  const lastActiveRevealKeyRef = useRef<string | null>(null);
  const activeRevealKey =
    visualActiveThreadId !== null && visibleThreadIds.includes(visualActiveThreadId)
      ? visualActiveThreadId
      : null;
  useEffect(() => {
    if (activeRevealKey === null) {
      lastActiveRevealKeyRef.current = null;
      return;
    }
    if (lastActiveRevealKeyRef.current === activeRevealKey) return;
    const frameId = window.requestAnimationFrame(() => {
      const row = activeRowRef.current;
      const viewport = row?.closest<HTMLElement>('[data-slot="scroll-area-viewport"]');
      if (!row || !viewport || viewport.clientHeight === 0 || row.getClientRects().length === 0) {
        return;
      }
      lastActiveRevealKeyRef.current = activeRevealKey;
      const rowBounds = row.getBoundingClientRect();
      const viewportBounds = viewport.getBoundingClientRect();
      // Move only this sidebar viewport and preserve focus in the chat/composer.
      // A later activity update must not pull a reader back to the selected row.
      if (rowBounds.top < viewportBounds.top) {
        viewport.scrollTop += rowBounds.top - viewportBounds.top;
      } else if (rowBounds.bottom > viewportBounds.bottom) {
        viewport.scrollTop += rowBounds.bottom - viewportBounds.bottom;
      }
    });
    return () => window.cancelAnimationFrame(frameId);
  }, [activeRevealKey, visibleThreadIdsFingerprint]);
  // Published per fingerprint, not per array identity; the effect event reads the latest ids.
  const readVisibleThreadIds = useEffectEvent(() => visibleThreadIds);
  useEffect(() => {
    onVisibleThreadIdsChange(readVisibleThreadIds());
  }, [externalRows, onVisibleThreadIdsChange, visibleThreadIdsFingerprint]);
  useEffect(
    () => () => {
      onVisibleThreadIdsChange([]);
    },
    [onVisibleThreadIdsChange],
  );

  const renderRow = (thread: SidebarThreadSummary) => {
    const external = externalRows?.get(thread.id);
    return (
      <ActivityThreadRow
        key={thread.id}
        thread={thread}
        project={projectById.get(thread.projectId)}
        external={external}
        {...(visualActiveThreadId === thread.id ? { rowRef: activeRowRef } : {})}
        isActive={visualActiveThreadId === thread.id}
        isOpen={activeThreadId === thread.id}
        isSettled={isThreadSettledForActivity(thread, settledOverrideByThreadId)}
        isPinned={pinnedThreadIdSet.has(thread.id)}
        threadJumpLabel={threadJumpLabelByThreadId.get(thread.id) ?? null}
        pr={
          external
            ? null
            : // An explicit null from the resolver means the persisted PR was ruled out (e.g. the
              // checkout moved on); falling back to raw lastKnownPr would resurrect that stale
              // badge. Rows not yet covered (revealed by paging a paint before the parent's map
              // catches up) get the same resolution without live status instead.
              prByThreadId.has(thread.id)
              ? (prByThreadId.get(thread.id) ?? null)
              : resolveThreadPullRequestFallback({
                  branch: thread.branch,
                  hasDedicatedWorktree: thread.worktreePath !== null,
                  lastKnownPr: thread.lastKnownPr ?? null,
                  pullRequests: thread.pullRequests,
                })
        }
        status={external ? external.status : resolveThreadStatus(thread)}
        onOpen={external?.onOpen ?? (() => onOpenThread(thread.id))}
        onOpenPullRequest={(event, pr) => onOpenThreadPullRequest(event, thread, pr)}
        onSetSettled={(settled) => {
          if (settled) onMarkThreadRead(thread.id, resolveActivityThreadReadAt(thread));
          onSetThreadSettled(thread.id, settled);
        }}
        onReturnSnoozed={() => onReturnSnoozedThread(thread.id)}
        onTogglePinned={() => onToggleThreadPinned(thread.id)}
        onArchive={() => onArchiveThread(thread.id)}
        onRename={onRenameThread}
        onRenamePointerUp={onThreadRenamePointerUp}
        onContextMenu={onThreadContextMenu}
        renderHoverCard={(anchorId) => renderThreadHoverCard(thread, anchorId)}
      />
    );
  };

  const workspaceEmpty =
    workspaceView === "recent"
      ? (workspaceRecent?.today.length ?? 0) === 0 && workspaceListThreads.length === 0
      : workspaceListThreads.length === 0;
  const workspaceEmptyLabel =
    workspaceView === "recent"
      ? t("workspace:noThreadsYet")
      : workspaceView === "done"
        ? t("workspace:sidebar_doneEmpty")
        : t("workspace:sidebar_snoozedEmpty");
  const listRows = (
    <div className="flex flex-col">
      {workspaceListRows.map(renderRow)}
      <SidebarShowMoreRow
        canShowMore={workspaceListPaging.canShowMore}
        canShowLess={workspaceListPaging.canShowLess}
        onShowMore={() => setEarlierExtraPages(workspaceListPaging.effectiveExtraPages + 1)}
        onShowLess={() =>
          setEarlierExtraPages(Math.max(0, workspaceListPaging.effectiveExtraPages - 1))
        }
      />
    </div>
  );
  if (workspaceEmpty) {
    return (
      <div className={SIDEBAR_EMPTY_STATE_CLASS_NAME}>
        {threadsHydrated ? workspaceEmptyLabel : t("workspace:sidebar_loadingThreads")}
      </div>
    );
  }
  if (workspaceView !== "recent") return listRows;
  // Pinned threads head Recent from the sidebar's own Pinned section, above the view row.
  return (
    <div className="flex flex-col gap-3">
      {workspaceRecent && workspaceRecent.today.length > 0 ? (
        <div>
          <SidebarSectionLabel label={t("workspace:today")} />
          <div className="flex flex-col">{workspaceRecent.today.map(renderRow)}</div>
        </div>
      ) : null}
      {workspaceListThreads.length > 0 ? (
        <div>
          <SidebarSectionLabel label={t("workspace:earlier")} />
          {listRows}
        </div>
      ) : null}
    </div>
  );
}
