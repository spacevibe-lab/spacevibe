// FILE: ImportStep.tsx
// Purpose: Onboarding step that brings Codex and Claude Code work into SpaceVibe: a short
//          list of the most recent ordinary projects the background scan found (the recent
//          ones checked), and a one-click import of the checked ones with progress in place.
//          Everything else (worktrees, tool and parent folders, missing folders, older work)
//          is one click away in the full Import projects dialog. The step also covers the scan
//          still running, a source that could not be read, finding nothing, and failing.
// Layer: Web UI component (onboarding)

import type {
  ProjectId,
  ProjectImportProject,
  ProjectImportProvider,
  ThreadId,
} from "@spacevibe/contracts";
import { useEffect, useEffectEvent, useRef, useState, type ReactNode } from "react";

import { ProviderIcon } from "~/components/ProviderIcon";
import { abbreviateHomePath } from "~/components/sidebarHoverCardAnchors";
import { Button } from "~/components/ui/button";
import { Checkbox } from "~/components/ui/checkbox";
import { ScrollArea } from "~/components/ui/scroll-area";
import { Skeleton } from "~/components/ui/skeleton";
import { Tooltip, TooltipPopup, TooltipTrigger } from "~/components/ui/tooltip";
import { useTranslation } from "~/i18n";
import { FolderIcon, TriangleAlertIcon } from "~/lib/icons";
import { formatRelativeTime } from "~/lib/relativeTime";
import { cn } from "~/lib/utils";
import {
  IMPORT_PROVIDER_LABELS,
  isProjectImportLinkOnly,
  pendingProjectImportCount,
  setProjectImportPicked,
  type ProjectImportPicks,
  type ProjectImportScope,
} from "~/projectImport/logic";
import { useProjectImportDialogStore } from "~/projectImport/projectImportDialogStore";
import { ProjectImportRunStatus } from "~/projectImport/ProjectImportRunStatus";
import {
  prepareProjectImportQueue,
  useProjectImportRun,
} from "~/projectImport/useProjectImportRun";
import { useStore } from "~/store";
import { useWorkspacePathsStore } from "~/workspacePathsStore";
import { type OnboardingImportShortlist, shortlistOnboardingImport } from "../importShortlist";
import { ONBOARDING_CARD_CLASS_NAME, OnboardingScreen } from "../OnboardingScreen";
import type { OnboardingImportScanState } from "../useOnboardingImportScan";

const SKELETON_ROWS = 5;
const SKELETON_WIDTHS = ["w-3/5", "w-2/5", "w-1/2", "w-1/3", "w-2/5"] as const;

/** What one import created, so the tour can offer Undo. */
export interface OnboardingImportOutcome {
  readonly projectCount: number;
  /** Projects that did not exist before this import. */
  readonly createdProjectIds: readonly ProjectId[];
  readonly importedThreadIds: readonly ThreadId[];
}

function hasPendingWork(project: ProjectImportProject): boolean {
  return project.importedCount < project.threadCount || isProjectImportLinkOnly(project);
}

function ImportMessage(props: {
  readonly title: string;
  readonly description: string;
  readonly action?: ReactNode;
}) {
  return (
    <div className="flex flex-col items-center gap-2 px-6 py-10 text-center text-ui text-muted-foreground">
      <FolderIcon className="size-5" aria-hidden />
      <span className="font-medium text-foreground">{props.title}</span>
      <span>{props.description}</span>
      {props.action}
    </div>
  );
}

function uniqueProviders(
  sources: ReadonlyArray<{ readonly provider: ProjectImportProvider }>,
): ProjectImportProvider[] {
  return [...new Set(sources.map((source) => source.provider))];
}

/** "23 more, including 8 worktrees and 1 missing folder", naming only the surprising groups. */
function useHiddenSummary(shortlist: OnboardingImportShortlist) {
  const { t } = useTranslation();
  const { hidden, hiddenTotal } = shortlist;
  const notable = [
    hidden.worktree > 0 ? t("onboarding:importHiddenWorktrees", { count: hidden.worktree }) : null,
    hidden.missingFolder > 0
      ? t("onboarding:importHiddenMissing", { count: hidden.missingFolder })
      : null,
  ].filter((part): part is string => part !== null);
  const line =
    notable.length === 0
      ? t("onboarding:importMore", { count: hiddenTotal })
      : t("onboarding:importMoreIncluding", {
          count: hiddenTotal,
          details:
            notable.length === 2
              ? t("onboarding:importAnd", { first: notable[0], second: notable[1] })
              : notable[0],
        });
  const breakdown = [
    hidden.worktree > 0 ? t("onboarding:importHiddenWorktrees", { count: hidden.worktree }) : null,
    hidden.hiddenFolder > 0
      ? t("onboarding:importHiddenToolFolders", { count: hidden.hiddenFolder })
      : null,
    hidden.parentFolder > 0
      ? t("onboarding:importHiddenParents", { count: hidden.parentFolder })
      : null,
    hidden.missingFolder > 0
      ? t("onboarding:importHiddenMissing", { count: hidden.missingFolder })
      : null,
    hidden.older > 0 ? t("onboarding:importHiddenOlder", { count: hidden.older }) : null,
  ]
    .filter((part): part is string => part !== null)
    .join(", ");
  return { line, breakdown };
}

export function ImportStep(props: {
  readonly scan: OnboardingImportScanState;
  /** Agent detection is still running, so the scan may not have started yet. */
  readonly detectionPending: boolean;
  readonly onBack: () => void;
  readonly onNext: () => void;
  readonly onChooseWhich: () => void;
  readonly onImported: (outcome: OnboardingImportOutcome) => void;
  readonly onBusyChange: (busy: boolean) => void;
}) {
  const { t } = useTranslation();
  const { scan } = props;
  const createdBefore = useRef<ReadonlySet<ProjectId>>(new Set());
  const results = useRef<{ projectIds: Set<ProjectId>; threadIds: ThreadId[] }>({
    projectIds: new Set(),
    threadIds: [],
  });
  const run = useProjectImportRun({
    onBusyChange: props.onBusyChange,
    onResult: (result) => {
      if (result.status === "already-present") return;
      results.current.projectIds.add(result.projectId);
      if (result.threadId) results.current.threadIds.push(result.threadId);
    },
  });
  const [started, setStarted] = useState(false);
  const [picked, setPicked] = useState<ReadonlySet<string> | null>(null);

  const homeDir = useWorkspacePathsStore((store) => store.homeDir);
  const result = scan.result;
  const pending = (result?.projects ?? []).filter(hasPendingWork);
  const shortlist = shortlistOnboardingImport(pending, { homeDir });
  const projects = shortlist.shown;
  const hiddenSummary = useHiddenSummary(shortlist);
  const readSources = uniqueProviders((result?.sources ?? []).filter((source) => !source.error));
  const failedSources = uniqueProviders(
    (result?.sources ?? []).filter((source) => source.error !== null),
  ).filter((provider) => !readSources.includes(provider));
  const scannedSources = uniqueProviders(result?.sources ?? []);
  const sourceNames = (providers: readonly ProjectImportProvider[]) => {
    const names = (providers.length > 0 ? providers : (["claudeAgent", "codex"] as const)).map(
      (provider) => IMPORT_PROVIDER_LABELS[provider],
    );
    return names.length === 2
      ? t("onboarding:importAnd", { first: names[0], second: names[1] })
      : names.join(", ");
  };
  // Imports made in the full dialog drop out of this list once it closes.
  const fullDialogOpen = useProjectImportDialogStore((store) => store.isOpen);
  const wasFullDialogOpen = useRef(fullDialogOpen);
  useEffect(() => {
    if (wasFullDialogOpen.current && !fullDialogOpen) void scan.rescan();
    wasFullDialogOpen.current = fullDialogOpen;
  }, [fullDialogOpen, scan]);
  const scope: ProjectImportScope = {
    sources: new Set(
      (result?.sources ?? [])
        .filter((source) => source.enabled)
        .map((source) => source.providerInstanceId),
    ),
    includeArchived: false,
  };
  // The recent ones start checked; the user's own picks win once they touch a row.
  const shownKeys = new Set(projects.map((project) => project.key));
  const selected = new Set(
    [...(picked ?? projects.filter((project) => project.recommended).map((p) => p.key))].filter(
      (key) => shownKeys.has(key),
    ),
  );
  const toggle = (key: string, checked: boolean) => {
    const next = new Set(selected);
    if (checked) next.add(key);
    else next.delete(key);
    setPicked(next);
  };

  const searching = scan.scan === "scanning" || (scan.scan === "idle" && props.detectionPending);
  const failed = scan.scan === "failed";
  const nothing = !searching && !failed && pending.length === 0 && !started;
  const finished = started && !run.running;
  const finishedWithFailures = finished && run.failures.length > 0;

  // A clean import moves on by itself; a partial one stays so the user can retry.
  // A retry reports only what it added, so every Undo covers its own batch once.
  const reported = useRef<{ projectIds: Set<ProjectId>; threadIds: Set<ThreadId> }>({
    projectIds: new Set(),
    threadIds: new Set(),
  });
  const reportFinished = useEffectEvent((withFailures: boolean) => {
    const projectIds = [...results.current.projectIds].filter(
      (projectId) => !reported.current.projectIds.has(projectId),
    );
    const threadIds = results.current.threadIds.filter(
      (threadId) => !reported.current.threadIds.has(threadId),
    );
    for (const projectId of projectIds) reported.current.projectIds.add(projectId);
    for (const threadId of threadIds) reported.current.threadIds.add(threadId);
    props.onImported({
      projectCount: projectIds.length,
      createdProjectIds: projectIds.filter((projectId) => !createdBefore.current.has(projectId)),
      importedThreadIds: threadIds,
    });
    if (!withFailures) props.onNext();
  });
  const reportedRef = useRef(false);
  // A retry of failed items reports again when it settles.
  useEffect(() => {
    if (run.running) reportedRef.current = false;
  }, [run.running]);
  useEffect(() => {
    if (!finished || reportedRef.current) return;
    reportedRef.current = true;
    reportFinished(finishedWithFailures);
  }, [finished, finishedWithFailures]);

  const importSelected = () => {
    const batch = projects.filter((project) => selected.has(project.key));
    if (batch.length === 0) return;
    createdBefore.current = new Set(useStore.getState().projects.map((project) => project.id));
    results.current = { projectIds: new Set(), threadIds: [] };
    let picks: ProjectImportPicks = new Map();
    for (const project of batch) picks = setProjectImportPicked(picks, project.key, true);
    setStarted(true);
    void run.run((isStopped) =>
      prepareProjectImportQueue({
        projects: batch,
        picks,
        loadedThreads: (project) => project.threads,
        scope,
        relinkedRoots: {},
        isStopped,
        t,
      }),
    );
  };

  const progress = run.progress;
  const primary = searching
    ? {
        label: t("onboarding:importProjectsIdle"),
        onClick: importSelected,
        disabled: true,
        disabledReason: t("onboarding:importStillLooking"),
      }
    : nothing || failed || finishedWithFailures || (projects.length === 0 && !started)
      ? { label: t("git:continue"), onClick: props.onNext }
      : {
          label:
            run.running && progress && progress.current !== null
              ? t("onboarding:importProgress", {
                  current: progress.current,
                  total: progress.total,
                })
              : t("onboarding:importProjects", { count: selected.size }),
          onClick: importSelected,
          busy: run.running,
          disabled: selected.size === 0,
          disabledReason: t("onboarding:importSelectOne"),
        };

  const extra = (
    <>
      {finishedWithFailures && run.retryable.length > 0 ? (
        <Button variant="outline" onClick={() => void run.retry()}>
          {t("workspace:projectImport_retryFailed", { count: run.retryable.length })}
        </Button>
      ) : null}
      <Button variant="ghost" disabled={run.running} onClick={props.onNext}>
        {t("common:notNow")}
      </Button>
    </>
  );

  return (
    <OnboardingScreen
      title={searching ? t("onboarding:importSearchingTitle") : t("onboarding:importTitle")}
      description={
        searching
          ? t("onboarding:importSearchingDescription", { sources: sourceNames(scannedSources) })
          : t("onboarding:importDescription", { sources: sourceNames(readSources) })
      }
      back={{ label: t("common:app_back"), onClick: props.onBack, disabled: run.running }}
      primary={primary}
      extra={extra}
    >
      <div className={cn(ONBOARDING_CARD_CLASS_NAME, "flex-[0_1_auto]")}>
        {nothing ? (
          <ImportMessage
            title={t("onboarding:importNothingTitle")}
            description={t("onboarding:importNothingDescription")}
          />
        ) : failed ? (
          <ImportMessage
            title={t("onboarding:importFailedTitle")}
            description={t("onboarding:importFailedDescription")}
            action={
              <Button variant="outline" size="sm" onClick={() => void scan.rescan()}>
                {t("onboarding:importRetry")}
              </Button>
            }
          />
        ) : (
          <>
            {!searching && failedSources.length > 0 ? (
              <div className="flex min-h-7 shrink-0 items-center gap-2 ps-2 text-ui-sm text-muted-foreground">
                <TriangleAlertIcon className="size-3.5 shrink-0 text-warning" aria-hidden />
                <span className="min-w-0 flex-1 truncate">
                  {t("onboarding:importSourceFailed", { source: sourceNames(failedSources) })}
                </span>
                <Button
                  size="sm"
                  variant="ghost"
                  className="-me-2"
                  disabled={run.running}
                  onClick={() => void scan.rescan()}
                >
                  {t("onboarding:importRetry")}
                </Button>
              </div>
            ) : null}
            <ScrollArea scrollFade className="min-h-0">
              <ul
                aria-label={t("onboarding:importRecentProjects")}
                aria-busy={searching || undefined}
                className="flex flex-col"
              >
                {searching
                  ? SKELETON_WIDTHS.slice(0, SKELETON_ROWS).map((width, index) => (
                      <li key={index} className="flex min-h-7 items-center gap-3 px-2">
                        <Skeleton className="size-4 shrink-0 rounded-sm" />
                        <Skeleton className={cn("h-3 rounded-full", width)} />
                        <Skeleton className="ms-auto h-3 w-18 rounded-full" />
                      </li>
                    ))
                  : projects.map((project) => {
                      const checked = selected.has(project.key);
                      const path = abbreviateHomePath(project.workspaceRoot, homeDir);
                      return (
                        <li key={project.key}>
                          <label
                            className={cn(
                              "flex min-h-7 items-center gap-3 rounded-lg px-2",
                              run.running
                                ? "cursor-default"
                                : "cursor-pointer hover:bg-[var(--color-background-button-secondary-hover)]",
                            )}
                          >
                            <Checkbox
                              checked={checked}
                              disabled={run.running}
                              onCheckedChange={(next) => toggle(project.key, next === true)}
                            />
                            <span className="flex min-w-0 flex-1 items-baseline gap-2">
                              <span className="min-w-0 shrink truncate text-ui font-medium text-foreground">
                                {project.title}
                              </span>
                              <Tooltip>
                                <TooltipTrigger
                                  render={
                                    <span className="min-w-0 shrink-[10] truncate text-ui-sm text-muted-foreground" />
                                  }
                                >
                                  {path}
                                </TooltipTrigger>
                                <TooltipPopup>
                                  <p className="max-w-96 break-all">{path}</p>
                                </TooltipPopup>
                              </Tooltip>
                            </span>
                            {readSources.length > 1 ? (
                              <span className="flex shrink-0 gap-1">
                                {project.providers.map((provider) => (
                                  <ProviderIcon
                                    key={provider}
                                    provider={provider}
                                    className="size-3.5"
                                    aria-label={IMPORT_PROVIDER_LABELS[provider]}
                                  />
                                ))}
                              </span>
                            ) : null}
                            <span className="shrink-0 text-ui-sm text-muted-foreground tabular-nums">
                              {t("workspace:projectImport_chatCount", {
                                count: pendingProjectImportCount(project, scope),
                              })}
                              {project.lastActiveAt
                                ? ` · ${formatRelativeTime(project.lastActiveAt)}`
                                : null}
                            </span>
                          </label>
                        </li>
                      );
                    })}
              </ul>
            </ScrollArea>
            {!searching && shortlist.hiddenTotal > 0 ? (
              <div className="flex min-h-7 shrink-0 items-center gap-2 ps-2 text-ui-sm text-muted-foreground">
                <Tooltip>
                  <TooltipTrigger
                    render={<span tabIndex={0} className="min-w-0 flex-1 truncate outline-none" />}
                  >
                    {hiddenSummary.line}
                  </TooltipTrigger>
                  <TooltipPopup>
                    <p className="max-w-80">{hiddenSummary.breakdown}</p>
                  </TooltipPopup>
                </Tooltip>
                <Button
                  size="sm"
                  variant="ghost"
                  className="-me-2"
                  disabled={run.running}
                  onClick={props.onChooseWhich}
                >
                  {t("onboarding:importReviewAll", { count: pending.length })}
                </Button>
              </div>
            ) : null}
          </>
        )}
      </div>
      {finishedWithFailures ? <ProjectImportRunStatus run={run} /> : null}
    </OnboardingScreen>
  );
}
