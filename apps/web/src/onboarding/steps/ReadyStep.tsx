// FILE: ReadyStep.tsx
// Purpose: Last onboarding step: open a project. With imported work it leads with the
//          project used last and its recent conversations; without, the pane's one action
//          is choosing a folder (desktop: browse or drop anywhere; browser build: a typed
//          path). Chips above say which agents are ready and which still need something.
// Layer: Web UI component

import type { ProjectId, ProviderKind, ThreadId } from "@spacevibe/contracts";
import { useMemo, useState, type FormEvent } from "react";

import { APP_BASE_NAME } from "~/branding";
import { ProviderIcon } from "~/components/ProviderIcon";
import { Button } from "~/components/ui/button";
import { InputGroup, InputGroupAddon, InputGroupInput } from "~/components/ui/input-group";
import { ScrollArea } from "~/components/ui/scroll-area";
import { Spinner } from "~/components/ui/spinner";
import { isElectron } from "~/env";
import { useTranslation } from "~/i18n";
import { CheckIcon, FolderIcon, TriangleAlertIcon } from "~/lib/icons";
import { formatRelativeTime, formatRelativeTimeAgo } from "~/lib/relativeTime";
import { cn, isMacNavigatorPlatform } from "~/lib/utils";
import { isOrdinarySpaceProject } from "~/lib/spaces";
import { useStore } from "~/store";
import { useWorkspacePathsStore } from "~/workspacePathsStore";
import type { ProviderSetupRow } from "../useProviderSetup";
import {
  ONBOARDING_CARD_CLASS_NAME,
  OnboardingScreen,
  WithDisabledReason,
} from "../OnboardingScreen";
import { type OnboardingProjectResult, useProjectAdder } from "../useProjectAdder";

const RECENT_CHAT_LIMIT = 6;

interface RecentChat {
  readonly id: ThreadId;
  readonly title: string;
  readonly provider: ProviderKind | null;
  readonly at: string;
}

interface RecentProject {
  readonly id: ProjectId;
  readonly name: string;
  readonly cwd: string;
  readonly at: string;
  readonly chats: readonly RecentChat[];
}

/** Ordinary projects with conversations, the one used last first. */
function useRecentProjects(): readonly RecentProject[] {
  const projects = useStore((store) => store.projects);
  const threads = useStore((store) => store.sidebarThreadSummaryById);
  const homeDir = useWorkspacePathsStore((store) => store.homeDir);
  const chatWorkspaceRoot = useWorkspacePathsStore((store) => store.chatWorkspaceRoot);
  const studioWorkspaceRoot = useWorkspacePathsStore((store) => store.studioWorkspaceRoot);
  const groupsWorkspaceRoot = useWorkspacePathsStore((store) => store.groupsWorkspaceRoot);
  return useMemo(() => {
    const byProject = new Map<ProjectId, RecentChat[]>();
    for (const thread of Object.values(threads)) {
      if (thread.archivedAt || thread.parentThreadId) continue;
      const list = byProject.get(thread.projectId) ?? [];
      list.push({
        id: thread.id,
        title: thread.title,
        provider: thread.modelSelection?.provider ?? null,
        at: thread.updatedAt ?? thread.createdAt,
      });
      byProject.set(thread.projectId, list);
    }
    return (
      projects
        // Ordinary projects only: not the Home chat or Groups containers.
        .filter((project) =>
          isOrdinarySpaceProject(project, {
            homeDir,
            chatWorkspaceRoot,
            studioWorkspaceRoot,
            groupsWorkspaceRoot,
          }),
        )
        .flatMap((project) => {
          const chats = (byProject.get(project.id) ?? []).toSorted((a, b) =>
            b.at.localeCompare(a.at),
          );
          const latest = chats[0];
          if (!latest) return [];
          return [
            {
              id: project.id,
              name: project.name,
              cwd: project.cwd,
              at: latest.at,
              chats: chats.slice(0, RECENT_CHAT_LIMIT),
            },
          ];
        })
        .toSorted((a, b) => b.at.localeCompare(a.at))
    );
  }, [projects, threads, homeDir, chatWorkspaceRoot, studioWorkspaceRoot, groupsWorkspaceRoot]);
}

export function ReadyStep(props: {
  readonly rows: readonly ProviderSetupRow[];
  readonly detecting: boolean;
  readonly onSignIn: (provider: ProviderKind) => void;
  readonly onOpenSettings: () => void;
  readonly onRedetect: () => void;
  readonly onSetUpAgents: () => void;
  readonly onOpenThread: (threadId: ThreadId) => void;
  readonly onProjectAdded: (result: OnboardingProjectResult) => void;
  readonly onExplore: () => void;
  readonly onBack: () => void;
  readonly onBusyChange: (busy: boolean) => void;
}) {
  const { t } = useTranslation();
  const adder = useProjectAdder({
    onResult: props.onProjectAdded,
    onBusyChange: props.onBusyChange,
  });
  const [path, setPath] = useState("");
  const recentProjects = useRecentProjects();
  const [top, ...others] = recentProjects;
  const onMac = isMacNavigatorPlatform();
  const web = !isElectron;
  const pathEmpty = path.trim().length === 0;

  const submitPath = (event?: FormEvent) => {
    event?.preventDefault();
    if (pathEmpty) return;
    void adder.addProject(path);
  };

  const connected = props.rows.filter((row) => row.state === "connected").length;
  const fixes = props.rows.flatMap((row) => {
    const name = row.descriptor.displayName;
    if (row.state === "needs-sign-in") {
      return [
        {
          key: row.descriptor.kind,
          label: t("onboarding:readyAgentFix", {
            agent: name,
            action: t("chat:providerModelPicker_signIn"),
          }),
          onClick: () => props.onSignIn(row.descriptor.kind),
        },
      ];
    }
    if (row.state === "unavailable") {
      return [
        {
          key: row.descriptor.kind,
          label: t("onboarding:readyAgentFix", {
            agent: name,
            action: t("onboarding:providerSettings"),
          }),
          onClick: props.onOpenSettings,
        },
      ];
    }
    if (row.state === "check-failed") {
      return [
        {
          key: row.descriptor.kind,
          label: t("onboarding:readyAgentFix", { agent: name, action: t("onboarding:reDetect") }),
          onClick: props.onRedetect,
        },
      ];
    }
    return [];
  });
  const warnIcon = <TriangleAlertIcon className="text-warning" aria-hidden />;
  const chips = (
    <div className="flex shrink-0 flex-wrap gap-2">
      {props.detecting ? (
        <span className="inline-flex h-7 items-center gap-2 rounded-md bg-[var(--color-background-button-secondary)] px-3 text-ui-sm text-muted-foreground">
          <Spinner className="size-3.5" aria-hidden />
          {t("onboarding:readyCheckingAgents")}
        </span>
      ) : connected === 0 ? (
        <Button size="sm" variant="subtle" disabled={adder.busy} onClick={props.onSetUpAgents}>
          {warnIcon}
          {t("onboarding:readyNoAgents")}
        </Button>
      ) : (
        <>
          <span className="inline-flex h-7 items-center gap-2 rounded-md bg-[var(--color-background-button-secondary)] px-3 text-ui-sm text-muted-foreground">
            <CheckIcon className="size-3.5 text-success" aria-hidden />
            {t("onboarding:readyAgentsReady", { count: connected })}
          </span>
          {fixes.map((fix) => (
            <Button
              key={fix.key}
              size="sm"
              variant="subtle"
              disabled={adder.busy}
              onClick={fix.onClick}
            >
              {warnIcon}
              {fix.label}
            </Button>
          ))}
        </>
      )}
    </div>
  );

  const pathField = (size: "sm" | "default", label: string, id?: string) => (
    <InputGroup className={cn("min-w-0 flex-1", size === "sm" ? "h-7" : "h-8")}>
      <InputGroupAddon>
        <FolderIcon className="size-4 text-muted-foreground" aria-hidden />
      </InputGroupAddon>
      <InputGroupInput
        id={id}
        value={path}
        onChange={(event) => {
          setPath(event.target.value);
          adder.clearError();
        }}
        placeholder={
          adder.homeDir
            ? t("onboarding:codeMyRepo", { value0: adder.homeDir })
            : t("onboarding:pathToRepository")
        }
        aria-label={label}
        spellCheck={false}
        autoCorrect="off"
        autoCapitalize="off"
        disabled={adder.submitting}
      />
    </InputGroup>
  );
  const openPath = (size: "sm" | "default") => (
    <WithDisabledReason reason={t("onboarding:readyTypePath")} disabled={pathEmpty}>
      <Button type="submit" size={size} variant="outline" disabled={pathEmpty || adder.busy}>
        {t("onboarding:readyOpen")}
      </Button>
    </WithDisabledReason>
  );
  const dropHighlight =
    adder.isDropTarget &&
    "outline-2 -outline-offset-2 outline-dashed outline-[color-mix(in_srgb,var(--color-text-accent)_50%,transparent)]";

  let content;
  if (top) {
    content = (
      <>
        <div className={cn(ONBOARDING_CARD_CLASS_NAME, "flex-[0_1_auto]")}>
          <div className="flex shrink-0 items-center gap-3 px-2 py-3">
            <FolderIcon className="size-5 shrink-0 text-muted-foreground" aria-hidden />
            <span className="flex min-w-0 flex-1 flex-col">
              <span className="truncate text-ui-lg font-medium text-foreground">{top.name}</span>
              <span className="truncate text-ui-sm text-muted-foreground">
                {t("onboarding:readyProjectMeta", {
                  path: top.cwd,
                  ago: formatRelativeTimeAgo(top.at),
                })}
              </span>
            </span>
            {others.length > 0 ? (
              <span className="hidden shrink-0 text-ui-sm text-muted-foreground max-sm:inline">
                {t("onboarding:readyMoreImported", { count: others.length })}
              </span>
            ) : null}
          </div>
          <ScrollArea scrollFade className="min-h-27">
            <ul aria-label={t("onboarding:readyRecentChats")} className="flex flex-col pb-2">
              {top.chats.map((chat) => (
                <li key={chat.id}>
                  <button
                    type="button"
                    disabled={adder.busy}
                    className="flex min-h-9 w-full cursor-pointer items-center gap-3 rounded-md px-2 py-1 text-start hover:bg-[var(--color-background-button-secondary-hover)] disabled:pointer-events-none disabled:opacity-64"
                    onClick={() => props.onOpenThread(chat.id)}
                  >
                    <ProviderIcon provider={chat.provider} className="size-3.5 shrink-0" />
                    <span className="min-w-0 flex-1 truncate text-ui text-foreground">
                      {chat.title || t("workspace:untitledConversation")}
                    </span>
                    <span className="shrink-0 text-ui-sm text-muted-foreground tabular-nums">
                      {formatRelativeTime(chat.at)}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </ScrollArea>
        </div>
        {others.length > 0 ? (
          <span className="shrink-0 truncate text-ui-sm text-muted-foreground max-sm:hidden">
            {t("onboarding:readyAlsoImported", {
              names: others.map((project) => project.name).join(", "),
            })}
          </span>
        ) : null}
        {web ? (
          <form
            onSubmit={submitPath}
            className="flex shrink-0 items-center gap-2 rounded-[var(--radius-input)] bg-[var(--color-background-button-secondary)] p-1 ps-3 text-ui-sm text-muted-foreground"
          >
            <span className="shrink-0">{t("onboarding:readyAnotherFolder")}</span>
            {pathField("sm", t("onboarding:readyAnotherFolder"))}
            {openPath("sm")}
          </form>
        ) : (
          <div
            className={cn(
              "flex min-h-8 shrink-0 items-center gap-2 rounded-[var(--radius-input)] bg-[var(--color-background-button-secondary)] p-1 ps-3 text-ui-sm text-muted-foreground",
              dropHighlight,
            )}
          >
            <FolderIcon className="size-3.5" aria-hidden />
            <span className="min-w-0 flex-1 truncate">{t("onboarding:readyDropAnother")}</span>
            <Button
              size="sm"
              variant="ghost"
              disabled={adder.busy}
              onClick={() => void adder.browse()}
            >
              {t(onMac ? "onboarding:readyChooseInFinder" : "onboarding:readyChooseInExplorer")}
            </Button>
          </div>
        )}
      </>
    );
  } else if (web) {
    content = (
      <form
        onSubmit={submitPath}
        className="flex min-h-0 flex-1 flex-col items-center justify-center gap-3 text-center text-ui text-muted-foreground"
      >
        <span className="font-medium text-foreground">{t("onboarding:readyWebTitle")}</span>
        <span>{t("onboarding:readyDropDescription", { app: APP_BASE_NAME })}</span>
        <div className="flex w-full max-w-105 flex-col gap-1.5 text-start">
          <label className="text-ui-sm" htmlFor="onboarding-folder-path">
            {t("onboarding:readyFolderPath")}
          </label>
          <div className="flex gap-2">
            {pathField("default", t("onboarding:readyFolderPath"), "onboarding-folder-path")}
            {openPath("default")}
          </div>
        </div>
      </form>
    );
  } else {
    content = (
      <div
        className={cn(
          "flex min-h-0 flex-1 flex-col items-center justify-center gap-3 rounded-[var(--radius-card)] bg-[var(--color-background-button-secondary)] p-6 text-center text-ui text-muted-foreground",
          dropHighlight,
        )}
      >
        <FolderIcon className="size-5" aria-hidden />
        <span className="font-medium text-foreground">{t("onboarding:readyDropTitle")}</span>
        <span>{t("onboarding:readyDropDescription", { app: APP_BASE_NAME })}</span>
        <Button variant="outline" disabled={adder.busy} onClick={() => void adder.browse()}>
          <FolderIcon aria-hidden />
          {t("onboarding:readyChooseFolder")}
        </Button>
      </div>
    );
  }

  const primary = top
    ? {
        label: t("onboarding:readyOpenProject", { project: top.name }),
        onClick: () => {
          const latest = top.chats[0];
          if (latest) props.onOpenThread(latest.id);
        },
        disabled: adder.busy,
      }
    : web
      ? {
          label: t("onboarding:readyOpen"),
          onClick: () => submitPath(),
          disabled: pathEmpty,
          busy: adder.submitting,
          disabledReason: t("onboarding:readyTypePath"),
        }
      : {
          label: t("onboarding:readyChooseFolder"),
          onClick: () => void adder.browse(),
          busy: adder.busy,
        };

  return (
    <OnboardingScreen
      title={t("onboarding:readyTitle")}
      description={t(
        top ? "onboarding:readyDescriptionRecent" : "onboarding:readyDescriptionEmpty",
      )}
      back={{ label: t("common:app_back"), onClick: props.onBack, disabled: adder.busy }}
      primary={primary}
      extra={
        <Button variant="ghost" disabled={adder.busy} onClick={props.onExplore}>
          {t("onboarding:readyExploreFirst")}
        </Button>
      }
    >
      {chips}
      {content}
      {adder.error ? (
        <p role="alert" className="shrink-0 text-ui text-destructive">
          {adder.error}
        </p>
      ) : null}
    </OnboardingScreen>
  );
}
