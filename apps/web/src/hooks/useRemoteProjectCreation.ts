// FILE: useRemoteProjectCreation.ts
// Purpose: Creates and clones projects on another computer for the New project picker: the
//          computer's folders, the GitHub clone with progress and Cancel, then the Space and the
//          navigation into its workspace. Moved from the Create project dialog's remote branch.
// Layer: Web hook

import {
  type FilesystemBrowseInput,
  type FilesystemBrowseResult,
  type ProjectId,
  type SpaceId,
} from "@spacevibe/contracts";
import { useEffect, useRef, useSyncExternalStore } from "react";

import { useTranslation } from "~/i18n";
import {
  cancelRemoteClone,
  isRemoteCloneRunning,
  readRemoteCloneProgress,
  registerRemoteCloneOwner,
  startRemoteClone,
  subscribeRemoteCloneProgress,
  type RemoteCloneOutcome,
} from "~/lib/remoteProjectClone";
import { showExecutionFolderPicker } from "../lib/hosts/ExecutionFolderPicker";
import { workspaceRoute } from "../lib/hosts/workspaceFrame";
import { readAvailableWorkspaceNavigation } from "../lib/hosts/workspaceSessions";
import { useRemoteProjectSpacesStore } from "../remoteProjectSpacesStore";
import { toastManager } from "../components/ui/toast";
import { useWorkspaceComputers } from "../components/hosts/ComputerPicker";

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

  // A newer computer choice, or leaving the page, owns the late answers of browsing and creating.
  // A running clone is not one of them: it is owned outside the component (remoteProjectClone).
  const generation = useRef(0);
  const owner = useRef({});
  const cloneProgress = useSyncExternalStore(
    subscribeRemoteCloneProgress,
    readRemoteCloneProgress,
    () => null,
  );

  useEffect(() => {
    generation.current += 1;
    const current = generation.current;
    return () => {
      if (generation.current === current) generation.current += 1;
    };
  }, [computerId]);
  useEffect(() => registerRemoteCloneOwner(owner.current), []);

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

  // The project exists on the other computer; file it in the Space and, unless the page that
  // asked is gone, open its workspace.
  const finish = (
    navigation: NonNullable<typeof remoteSession>["navigation"],
    result: { projectId: ProjectId; path: string },
    spaceId: SpaceId | null,
    assignSpace: boolean,
    openWorkspace: boolean,
  ) => {
    if (!remoteSession || readAvailableWorkspaceNavigation(remoteSession) !== navigation)
      throw new Error("The connection changed. Reconnect to view the project.");
    if (spaceId !== null && assignSpace) {
      useRemoteProjectSpacesStore
        .getState()
        .assignSpace({ environmentId: computerId, projectId: result.projectId }, spaceId);
    }
    if (openWorkspace) navigate(workspaceRoute(computerId, result.path));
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
    if (isRemoteCloneRunning()) throw new Error("A project is already being added.");
    const started = generation.current;
    const result = await navigation.createProject({
      name: folderName(input.path),
      workspaceRoot: input.path,
      additionalFolders: [],
      createIfMissing: input.createIfMissing,
    });
    // A newer computer choice or leaving the page owns the state, but the project exists on that
    // computer: file it in its Space and say so, like a clone that finished after the owner left.
    if (started !== generation.current) {
      if (input.spaceId !== null) {
        useRemoteProjectSpacesStore
          .getState()
          .assignSpace({ environmentId: computerId, projectId: result.projectId }, input.spaceId);
      }
      toastManager.add({
        type: "success",
        title: "Project added",
        description: `${folderName(input.path)} was added on ${selectedComputer?.label ?? "the computer"}.`,
      });
      return;
    }
    finish(navigation, result, input.spaceId, true, true);
  };

  /** Clones a repository on the selected computer, with progress, then opens it there. */
  const cloneRepository = (
    input: RemoteCloneRequest & { readonly spaceId: SpaceId | null },
  ): Promise<RemoteCloneOutcome> => {
    const navigation = remoteSession?.navigation;
    if (!remote || !available) return Promise.reject(new Error(unavailableReason));
    if (!navigation) return Promise.reject(new Error("This computer is no longer connected."));
    if (!navigation.cloneGitHubProject) return Promise.reject(new Error(githubUnavailableReason));
    return startRemoteClone({
      owner: owner.current,
      navigation,
      request: input,
      computerLabel: selectedComputer?.label ?? "the computer",
      fallbackError: t("workspace:anErrorOccurredWhileAddingTheProject"),
      complete: (result, { ownerPresent }) =>
        finish(navigation, result, input.spaceId, result.created, ownerPresent),
    });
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
    cloneProgress,
    cancelClone: cancelRemoteClone,
    navigate,
  };
}
