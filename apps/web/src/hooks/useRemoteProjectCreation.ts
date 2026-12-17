// FILE: useRemoteProjectCreation.ts
// Purpose: Creates and clones projects on another computer for the New project picker: the
//          computer's folders, the GitHub clone with progress and Cancel, then the Space and the
//          navigation into its workspace. Moved from the Create project dialog's remote branch.
// Layer: Web hook

import {
  type FilesystemBrowseInput,
  type FilesystemBrowseResult,
  type GitHubProjectProvisionInput,
  type ProjectId,
  type SpaceId,
} from "@spacevibe/contracts";
import { describeErrorMessage } from "@spacevibe/shared/errorMessages";
import { useEffect, useRef, useState } from "react";

import { useTranslation } from "~/i18n";
import { randomUUID } from "~/lib/utils";
import { settleAttempt } from "~/lib/settle";
import { showExecutionFolderPicker } from "../lib/hosts/ExecutionFolderPicker";
import { workspaceRoute } from "../lib/hosts/workspaceFrame";
import { readAvailableWorkspaceNavigation } from "../lib/hosts/workspaceSessions";
import { useRemoteProjectSpacesStore } from "../remoteProjectSpacesStore";
import { useWorkspaceComputers } from "../components/hosts/ComputerPicker";
import { PENDING_CLONE_CANCELLING_MESSAGE } from "../lib/pendingDraftProject";

export interface RemoteCloneRequest {
  readonly repository: string;
  readonly destinationParent: string;
  readonly directoryName: string;
}

function folderName(path: string): string {
  return path.split(/[/\\]/).findLast(Boolean) ?? path;
}

/**
 * `requestedComputerId` is the computer the picker is set to; null, the local computer, or one that
 * is no longer listed makes everything inert (`remote` is false).
 */
export function useRemoteProjectCreation(requestedComputerId: string | null) {
  const { t } = useTranslation();
  const { computers, sessions, localId, navigate, reconnect } = useWorkspaceComputers();
  const computerId =
    requestedComputerId !== null &&
    computers.some((computer) => computer.id === requestedComputerId)
      ? requestedComputerId
      : localId;
  const remote = computerId !== localId;
  const selectedComputer = computers.find((computer) => computer.id === computerId);
  const remoteSession = sessions.find(
    (session) => session.host.executionScope.environmentId === computerId,
  );
  const available = selectedComputer?.available === true;
  const githubAvailable =
    remote && available && Boolean(remoteSession?.navigation?.cloneGitHubProject);
  const githubUnavailableReason = available
    ? t("git:cloneHostNeedsUpdate")
    : t("git:cloneHostUnavailable");
  const unavailableReason = t("workspace:newProject_computerUnavailable");

  // A newer computer choice, or leaving the page, owns the state: late answers are dropped.
  const generation = useRef(0);
  const abortRef = useRef<AbortController | null>(null);
  const activeOperationIdRef = useRef<string | null>(null);
  const [progress, setProgress] = useState<string | null>(null);

  useEffect(() => {
    generation.current += 1;
    const current = generation.current;
    return () => {
      if (generation.current === current) generation.current += 1;
      abortRef.current?.abort();
      abortRef.current = null;
      activeOperationIdRef.current = null;
    };
  }, [computerId]);

  const browseFolders:
    | ((input: FilesystemBrowseInput) => Promise<FilesystemBrowseResult>)
    | undefined = remote && available ? remoteSession?.navigation?.browseFolders : undefined;

  /** The app's own folder browser on the selected computer; null when nothing was picked. */
  const pickFolder = async (): Promise<string | null> => {
    const session = remoteSession;
    const navigation = session?.navigation;
    if (!remote || !available || !session || !navigation) {
      throw new Error(unavailableReason);
    }
    const started = generation.current;
    const connectionIsCurrent = () => readAvailableWorkspaceNavigation(session) === navigation;
    const createRemoteFolder = navigation.createFolder;
    const picked = await showExecutionFolderPicker({
      label: selectedComputer?.label ?? "",
      createFolder:
        createRemoteFolder &&
        ((input) => {
          if (started !== generation.current || !connectionIsCurrent())
            throw new Error(t("workspace:folderPickerConnectionChanged"));
          return createRemoteFolder(input);
        }),
      browse: navigation.browseFolders,
    });
    if (started !== generation.current) return null;
    if (!connectionIsCurrent()) throw new Error(t("workspace:folderPickerConnectionChanged"));
    return picked;
  };

  // The project exists on the other computer; file it in the Space and open its workspace.
  const finish = (
    started: number,
    navigation: NonNullable<typeof remoteSession>["navigation"],
    result: { projectId: ProjectId; path: string; created?: boolean },
    spaceId: SpaceId | null,
    assignSpace: boolean,
  ) => {
    if (started !== generation.current) return;
    if (!remoteSession || readAvailableWorkspaceNavigation(remoteSession) !== navigation)
      throw new Error("The connection changed. Reconnect to view the project.");
    if (spaceId !== null && assignSpace) {
      useRemoteProjectSpacesStore
        .getState()
        .assignSpace({ environmentId: computerId, projectId: result.projectId }, spaceId);
    }
    navigate(workspaceRoute(computerId, result.path));
  };

  /** Registers a folder of the selected computer as a project and opens it there. */
  const createProject = async (input: {
    readonly path: string;
    readonly spaceId: SpaceId | null;
    /** True when the path was typed, so a missing folder may be created. */
    readonly createIfMissing: boolean;
  }): Promise<void> => {
    const navigation = remoteSession?.navigation;
    if (!remote || !available) throw new Error(unavailableReason);
    if (!navigation) throw new Error("This computer is no longer connected.");
    const started = generation.current;
    const result = await navigation.createProject({
      name: folderName(input.path),
      workspaceRoot: input.path,
      additionalFolders: [],
      createIfMissing: input.createIfMissing,
    });
    finish(started, navigation, result, input.spaceId, true);
  };

  /** Clones a repository on the selected computer, with progress, then opens it there. */
  const cloneRepository = async (
    input: RemoteCloneRequest & { readonly spaceId: SpaceId | null },
  ): Promise<"cloned" | "cancelled"> => {
    const navigation = remoteSession?.navigation;
    if (!remote || !available) throw new Error(unavailableReason);
    if (!navigation) throw new Error("This computer is no longer connected.");
    if (!navigation.cloneGitHubProject) throw new Error(githubUnavailableReason);
    const started = generation.current;
    const operationId = randomUUID();
    const abortController = new AbortController();
    abortRef.current = abortController;
    activeOperationIdRef.current = operationId;
    setProgress("Validating repository");
    const clone = navigation.cloneGitHubProject;
    const settle = () => {
      if (started !== generation.current) return;
      abortRef.current = null;
      activeOperationIdRef.current = null;
      setProgress(null);
    };
    return settleAttempt(
      async () => {
        const request: Pick<
          GitHubProjectProvisionInput,
          "operationId" | "repository" | "destinationParent" | "directoryName"
        > = {
          operationId,
          repository: input.repository,
          destinationParent: input.destinationParent,
          directoryName: input.directoryName,
        };
        const result = await clone.call(navigation, request, {
          signal: abortController.signal,
          onProgress: (event) => {
            if (
              started !== generation.current ||
              activeOperationIdRef.current !== event.operationId
            )
              return;
            setProgress(event.kind === "completed" ? "Project added" : event.message);
          },
        });
        finish(started, navigation, result, input.spaceId, result.created);
        return "cloned" as const;
      },
      (error) => {
        if (abortController.signal.aborted) return "cancelled" as const;
        throw new Error(
          describeErrorMessage(error, t("workspace:anErrorOccurredWhileAddingTheProject")),
        );
      },
      settle,
    );
  };

  const cancelClone = () => {
    if (!abortRef.current) return;
    setProgress(PENDING_CLONE_CANCELLING_MESSAGE);
    abortRef.current.abort();
  };

  return {
    computers,
    reconnect,
    localId,
    computerId,
    remote,
    available,
    unavailableReason,
    githubAvailable,
    githubUnavailableReason,
    browseFolders,
    pickFolder,
    createProject,
    cloneRepository,
    cloneProgress: progress,
    cancelClone,
  };
}
