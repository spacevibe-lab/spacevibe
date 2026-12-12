// FILE: ImportStep.tsx
// Purpose: Onboarding step that brings Codex and Claude Code work into SpaceVibe: the
//          projects the background scan found, the recent ones checked, and a one-click
//          import of the checked ones with progress in place. "Choose which" opens the full
//          Import projects dialog. The step also covers the scan still running, finding
//          nothing, and failing.
// Layer: Web UI component (onboarding)

import type { ProjectId, ProjectImportProject, ThreadId } from "@spacevibe/contracts";
import { useEffect, useEffectEvent, useRef, useState, type ReactNode } from "react";

import { ProviderIcon } from "~/components/ProviderIcon";
import { Button } from "~/components/ui/button";
import { Checkbox } from "~/components/ui/checkbox";
import { ScrollArea } from "~/components/ui/scroll-area";
import { Skeleton } from "~/components/ui/skeleton";
import { Spinner } from "~/components/ui/spinner";
import { useTranslation } from "~/i18n";
import { FolderIcon } from "~/lib/icons";
import { formatRelativeTime } from "~/lib/relativeTime";
import { cn } from "~/lib/utils";
import {
  isProjectImportLinkOnly,
  pendingProjectImportCount,
  setProjectImportPicked,
  type ProjectImportPicks,
  type ProjectImportScope,
} from "~/projectImport/logic";
import { ProjectImportRunStatus } from "~/projectImport/ProjectImportRunStatus";
import {
  prepareProjectImportQueue,
  useProjectImportRun,
} from "~/projectImport/useProjectImportRun";
import { useStore } from "~/store";
import { ONBOARDING_CARD_CLASS_NAME, OnboardingScreen } from "../OnboardingScreen";
import type { OnboardingImportScanState } from "../useOnboardingImportScan";

const SKELETON_ROWS = 6;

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

  const result = scan.result;
  const projects = (result?.projects ?? [])
    .filter(hasPendingWork)
    .toSorted((a, b) => (b.lastActiveAt ?? "").localeCompare(a.lastActiveAt ?? ""));
  const scope: ProjectImportScope = {
    sources: new Set(
      (result?.sources ?? [])
        .filter((source) => source.enabled)
        .map((source) => source.providerInstanceId),
    ),
    includeArchived: false,
  };
  // The recent ones start checked; the user's own picks win once they touch a row.
  const selected =
    picked ?? new Set(projects.filter((project) => project.recommended).map((p) => p.key));
  const toggle = (key: string, checked: boolean) => {
    const next = new Set(selected);
    if (checked) next.add(key);
    else next.delete(key);
    setPicked(next);
  };

  const searching = scan.scan === "scanning" || (scan.scan === "idle" && props.detectionPending);
  const failed = scan.scan === "failed";
  const nothing = !searching && !failed && projects.length === 0 && !started;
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
    : nothing || failed || finishedWithFailures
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
      description={t("onboarding:importDescription")}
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
            <div className="flex min-h-8 shrink-0 items-center justify-between gap-2 ps-2 text-ui-sm font-medium text-muted-foreground">
              {searching ? (
                <span className="inline-flex items-center gap-1">
                  <Spinner className="size-3.5" aria-hidden />
                  {t("onboarding:importSearching")}
                </span>
              ) : (
                <span>
                  {t("onboarding:importSelected", {
                    selected: selected.size,
                    total: projects.length,
                  })}
                </span>
              )}
              <Button
                size="sm"
                variant="ghost"
                disabled={searching || run.running}
                onClick={props.onChooseWhich}
              >
                {t("onboarding:importChooseWhich")}
              </Button>
            </div>
            <ScrollArea scrollFade className="min-h-0">
              <ul aria-label={t("onboarding:importRecentProjects")} className="flex flex-col pb-2">
                {searching
                  ? Array.from({ length: SKELETON_ROWS }, (_, index) => (
                      <li key={index} className="flex min-h-12 items-center gap-3 px-2 py-1">
                        <Skeleton className="size-4 shrink-0 rounded-sm" />
                        <span className="flex flex-1 flex-col gap-1.5">
                          <Skeleton className="h-3 w-2/5 rounded-full" />
                          <Skeleton className="h-3 w-3/5 rounded-full" />
                        </span>
                      </li>
                    ))
                  : projects.map((project) => {
                      const checked = selected.has(project.key);
                      return (
                        <li key={project.key}>
                          <label className="flex min-h-12 cursor-pointer items-center gap-3 rounded-md px-2 py-1 hover:bg-[var(--color-background-button-secondary-hover)]">
                            <Checkbox
                              checked={checked}
                              disabled={run.running}
                              onCheckedChange={(next) => toggle(project.key, next === true)}
                            />
                            <span className="flex min-w-0 flex-1 flex-col">
                              <span className="truncate text-ui font-medium text-foreground">
                                {project.title}
                              </span>
                              <span className="truncate text-ui-sm text-muted-foreground">
                                {project.workspaceRoot}
                              </span>
                            </span>
                            <span className="shrink-0 text-ui-sm text-muted-foreground tabular-nums">
                              {t("workspace:projectImport_chatCount", {
                                count: pendingProjectImportCount(project, scope),
                              })}
                              {project.lastActiveAt
                                ? ` · ${formatRelativeTime(project.lastActiveAt)}`
                                : null}
                            </span>
                            <span className="flex shrink-0 gap-1">
                              {project.providers.map((provider) => (
                                <ProviderIcon
                                  key={provider}
                                  provider={provider}
                                  className="size-3.5"
                                />
                              ))}
                            </span>
                          </label>
                        </li>
                      );
                    })}
              </ul>
            </ScrollArea>
          </>
        )}
      </div>
      {finishedWithFailures ? <ProjectImportRunStatus run={run} /> : null}
    </OnboardingScreen>
  );
}
