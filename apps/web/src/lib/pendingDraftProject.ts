// FILE: pendingDraftProject.ts
// Purpose: Turns the folder a new-thread draft picked (not a project yet) into a real project, at
//          the moment the first message is sent or the user adds the folder without a chat.
// Layer: Web orchestration helper
// Exports: resolvePendingDraftProject, tryResolvePendingDraftProject, addPendingProjectWithoutChat,
//          cancelPendingDraftProject, subscribePendingCloneProgress, readPendingCloneProgress,
//          PendingProjectCancelledError, PendingProjectAddedNotSentError,
//          reportPendingProjectAddedNotSent

import type { NativeApi, ProjectId, SpaceId, ThreadId } from "@spacevibe/contracts";

import type { NewChatDefault } from "../appSettings";
import { useComposerDraftStore } from "../composerDraftStore";
import type { DraftPendingProject } from "../composerDraftDomain";
import { toastManager } from "../components/ui/toast";
import { randomUUID } from "./utils";
import { readNativeApi } from "../nativeApi";
import { readActiveSpaceId } from "../spacesUiStore";
import { useStore } from "../store";
import { describeAddProjectError, runExclusiveProjectAddition } from "../components/Sidebar.logic";
import { provisionGitHubProjectLocally } from "./githubProjectProvisioning";
import { readGitHubProvisioningAvailable } from "./githubProvisioningCapability";
import { waitForRecoverableProjectInReadModel } from "./projectCreateRecovery";
import {
  PROJECT_CREATE_EXISTING_SYNC_ERROR,
  PROJECT_CREATE_SYNC_ERROR,
  createOrRecoverProjectFromPath,
} from "./projectCreation";

interface PendingDraftProjectInput {
  threadId: ThreadId;
  newChatDefault: NewChatDefault;
  /** Defaults to the connected native API. */
  api?: NativeApi | undefined;
  /** Aborts a running clone, like the Cancel control does. */
  signal?: AbortSignal | undefined;
}

export const PENDING_CLONE_UNAVAILABLE_MESSAGE =
  "Cloning from GitHub is not available on this computer.";

/** The run was cancelled before it created a project; the draft keeps its pick. */
export class PendingProjectCancelledError extends Error {
  constructor() {
    super("Project creation was cancelled. Your message and the picked folder are kept.");
    this.name = "PendingProjectCancelledError";
  }
}

/** Why picks are held while a project is being added for the draft. */
export const PENDING_PICK_LOCKED_REASON = "Wait for the project to be added, or cancel it.";

/** Shown when a project was added but the send that asked for it must not go on. */
export const PENDING_PROJECT_ADDED_NOT_SENT_TITLE = "Project added";
export const PENDING_PROJECT_ADDED_NOT_SENT_MESSAGE =
  "Nothing was sent. Your message is still in the composer.";

/** Tells the person the project was added and the message was kept, not sent. */
export function reportPendingProjectAddedNotSent(): void {
  toastManager.add({
    type: "info",
    title: PENDING_PROJECT_ADDED_NOT_SENT_TITLE,
    description: PENDING_PROJECT_ADDED_NOT_SENT_MESSAGE,
  });
}

/**
 * The project exists, but the run was cancelled (the clone had already committed) or the draft's
 * pick changed while it ran. Sending must stop: the person asked to cancel, or picked another
 * folder. `moved` tells whether the draft now sits on the new project.
 */
export class PendingProjectAddedNotSentError extends Error {
  constructor(
    readonly projectId: ProjectId,
    readonly moved: boolean,
  ) {
    super(`${PENDING_PROJECT_ADDED_NOT_SENT_TITLE}. ${PENDING_PROJECT_ADDED_NOT_SENT_MESSAGE}`);
    this.name = "PendingProjectAddedNotSentError";
  }
}

interface PendingRun {
  readonly promise: Promise<ProjectId>;
  readonly controller: AbortController;
}

// A double send must not create the project twice; the second caller shares the first one's run.
const inFlightByThreadId = new Map<ThreadId, PendingRun>();

// One project is added at a time from drafts on this computer. A connected computer guards its own
// adds with the lock of its workspace frame (WorkspacePanels), so the two never share one: they
// register folders on different servers.
const projectAdditionLock = { current: false };

const CLONE_SNAPSHOT_CATCH_UP_MAX_ATTEMPTS = 6;
const CLONE_SNAPSHOT_CATCH_UP_DELAY_MS = 50;

// What the running clone reports ("Cloning…", "Project added"), shown under the composer.
const cloneProgressByThreadId = new Map<ThreadId, string>();
const cloneProgressListeners = new Set<() => void>();

function setCloneProgress(threadId: ThreadId, message: string | null): void {
  if (message === null) {
    if (!cloneProgressByThreadId.delete(threadId)) return;
  } else {
    if (cloneProgressByThreadId.get(threadId) === message) return;
    cloneProgressByThreadId.set(threadId, message);
  }
  for (const listener of cloneProgressListeners) listener();
}

export function subscribePendingCloneProgress(listener: () => void): () => void {
  cloneProgressListeners.add(listener);
  return () => cloneProgressListeners.delete(listener);
}

/** The running clone's latest progress line for the draft, or null when none runs. */
export function readPendingCloneProgress(threadId: ThreadId): string | null {
  return cloneProgressByThreadId.get(threadId) ?? null;
}

/** The progress line while a cancelled clone is checked for a project the server already made. */
export const PENDING_CLONE_CANCELLING_MESSAGE = "Cancelling…";

/** Cancels the draft's running project creation. Returns whether one was running. */
export function cancelPendingDraftProject(threadId: ThreadId): boolean {
  const running = inFlightByThreadId.get(threadId);
  if (!running) return false;
  running.controller.abort();
  // Settling takes a moment: the request may have committed before it was cut short.
  if (cloneProgressByThreadId.has(threadId)) {
    setCloneProgress(threadId, PENDING_CLONE_CANCELLING_MESSAGE);
  }
  return true;
}

/** Clones the pending repository through the shared local clone path. */
async function cloneProjectForPendingDraft(
  api: NativeApi,
  threadId: ThreadId,
  clone: NonNullable<DraftPendingProject["clone"]>,
  spaceId: SpaceId | null,
  signal: AbortSignal,
): Promise<{ projectId: ProjectId; afterCancel: boolean }> {
  if (!readGitHubProvisioningAvailable()) {
    throw new Error(PENDING_CLONE_UNAVAILABLE_MESSAGE);
  }
  const syncSnapshot = useStore.getState().syncServerShellSnapshot;
  const operationId = randomUUID();
  setCloneProgress(threadId, "Validating repository");
  const unsubscribe = api.projects.onProvisionProgress((event) => {
    if (event.operationId !== operationId || signal.aborted) return;
    setCloneProgress(threadId, event.kind === "completed" ? "Project added" : event.message);
  });
  try {
    const provision = await provisionGitHubProjectLocally({
      api,
      source: {
        operationId,
        repository: clone.repository,
        destinationParent: clone.destinationParent,
        directoryName: clone.directoryName,
      },
      spaceId,
      signal,
      syncSnapshot,
    }).catch((error: unknown) => {
      // A cancelled request that did not commit has nothing to recover.
      throw signal.aborted ? new PendingProjectCancelledError() : error;
    });
    if (provision.status === "recovered") {
      // The clone committed although the request was cut short; find the project by its folder.
      const { project, snapshot } = await waitForRecoverableProjectInReadModel({
        workspaceRoot: pendingCloneRoot(clone),
        loadSnapshot: () => api.orchestration.getShellSnapshot().catch(() => null),
        maxAttempts: CLONE_SNAPSHOT_CATCH_UP_MAX_ATTEMPTS,
        delayMs: CLONE_SNAPSHOT_CATCH_UP_DELAY_MS,
      });
      if (snapshot) syncSnapshot(snapshot);
      if (!project) throw new Error(PROJECT_CREATE_SYNC_ERROR);
      return { projectId: project.id, afterCancel: signal.aborted };
    }
    const { project, snapshot } = await waitForRecoverableProjectInReadModel({
      projectId: provision.projectId,
      loadSnapshot: () => api.orchestration.getShellSnapshot().catch(() => null),
      maxAttempts: CLONE_SNAPSHOT_CATCH_UP_MAX_ATTEMPTS,
      delayMs: CLONE_SNAPSHOT_CATCH_UP_DELAY_MS,
    });
    if (snapshot) syncSnapshot(snapshot);
    if (!project) throw new Error(PROJECT_CREATE_SYNC_ERROR);
    useStore.getState().setProjectExpanded(project.id, true);
    return { projectId: project.id, afterCancel: false };
  } finally {
    unsubscribe();
    setCloneProgress(threadId, null);
  }
}

function pendingCloneRoot(clone: NonNullable<DraftPendingProject["clone"]>): string {
  const separator = clone.destinationParent.includes("\\") ? "\\" : "/";
  const parent = clone.destinationParent.replace(/[\\/]+$/, "");
  return `${parent}${separator}${clone.directoryName}`;
}

/** The recorded Space, unless it was deleted since the pick; null is Void and always exists. */
export function resolvePendingSpaceId(recorded: SpaceId | null | undefined): SpaceId | null {
  if (recorded === undefined) return readActiveSpaceId();
  if (recorded === null) return null;
  const state = useStore.getState();
  const gone = state.threadsHydrated && !state.spaces.some((space) => space.id === recorded);
  return gone ? readActiveSpaceId() : recorded;
}

async function createProjectForPendingDraft(
  input: PendingDraftProjectInput,
  pending: DraftPendingProject,
  signal: AbortSignal,
): Promise<ProjectId> {
  const api = input.api ?? readNativeApi();
  if (!api) {
    throw new Error("App is still connecting. Try again in a moment.");
  }
  // The Space recorded when the folder was picked (null is Void); without one, or when that Space
  // was deleted since, the active Space now.
  const spaceId = resolvePendingSpaceId(pending.spaceId);
  let projectId: ProjectId;
  let afterCancel = false;
  if (pending.clone) {
    const cloned = await cloneProjectForPendingDraft(
      api,
      input.threadId,
      pending.clone,
      spaceId,
      signal,
    );
    projectId = cloned.projectId;
    afterCancel = cloned.afterCancel;
  } else {
    const creationResult = await createOrRecoverProjectFromPath({
      api,
      workspaceRoot: pending.root,
      createIfMissing: pending.createFolder,
      newChatDefault: input.newChatDefault,
      spaceId,
      loadSnapshot: () => api.orchestration.getShellSnapshot().catch(() => null),
    });
    if (creationResult.snapshot) {
      useStore.getState().syncServerShellSnapshot(creationResult.snapshot);
    }
    if (!creationResult.created && !creationResult.project) {
      throw new Error(PROJECT_CREATE_EXISTING_SYNC_ERROR);
    }
    if (!creationResult.project) {
      throw new Error(PROJECT_CREATE_SYNC_ERROR);
    }
    projectId = creationResult.project.id;
    // A folder that was a project before and left collapsed there comes back open.
    if (creationResult.created) useStore.getState().setProjectExpanded(projectId, true);
  }
  // A newer pick made while the server worked wins: the project stays, the draft keeps the pick.
  const currentDraft = useComposerDraftStore.getState().draftThreadsByThreadId[input.threadId];
  if (currentDraft && !samePendingProject(currentDraft.pendingProject, pending)) {
    throw new PendingProjectAddedNotSentError(projectId, false);
  }
  // The draft may have been discarded while the server worked; the project stays either way.
  // Branch, worktree and the staged folder belong to the old project, so the move resets them.
  useComposerDraftStore.getState().moveDraftThreadToProject(input.threadId, projectId, {
    envMode: "local",
    worktreePath: null,
    branch: null,
    lastKnownPr: null,
    workingDirectory: null,
    pendingProject: null,
    // Landing on an existing project (duplicate recovery) must not discard another draft's text.
    keepReplacedDraftWithContent: true,
  });
  // The clone committed before Cancel took effect: the draft moved, but the send must not go on.
  if (afterCancel) throw new PendingProjectAddedNotSentError(projectId, true);
  return projectId;
}

function samePendingProject(
  current: DraftPendingProject | null | undefined,
  started: DraftPendingProject,
): boolean {
  if (!current) return false;
  return (
    current.root === started.root &&
    current.createFolder === started.createFolder &&
    current.clone?.repository === started.clone?.repository &&
    current.clone?.destinationParent === started.clone?.destinationParent &&
    current.clone?.directoryName === started.clone?.directoryName
  );
}

/**
 * Creates (or recovers) the project for a draft's pending folder, moves the draft to it and clears
 * the pending state. Returns the project id, or null when the draft has no pending folder. Throws
 * when creation fails; the draft keeps its pending folder so the caller can retry.
 *
 * Draft promotion paths call this before they read anything from the project.
 */
export function resolvePendingDraftProject(
  input: PendingDraftProjectInput,
): Promise<ProjectId | null> {
  const running = inFlightByThreadId.get(input.threadId);
  if (running) {
    return running.promise;
  }
  const pending =
    useComposerDraftStore.getState().draftThreadsByThreadId[input.threadId]?.pendingProject;
  if (!pending) {
    return Promise.resolve(null);
  }
  const controller = new AbortController();
  const forwardAbort = () => controller.abort();
  if (input.signal?.aborted) controller.abort();
  input.signal?.addEventListener("abort", forwardAbort, { once: true });
  const promise = runExclusiveProjectAddition(projectAdditionLock, () =>
    createProjectForPendingDraft(input, pending, controller.signal),
  ).finally(() => {
    input.signal?.removeEventListener("abort", forwardAbort);
    inFlightByThreadId.delete(input.threadId);
  });
  inFlightByThreadId.set(input.threadId, { promise, controller });
  return promise;
}

export type PendingDraftProjectOutcome =
  | { kind: "none" }
  | { kind: "resolved"; projectId: ProjectId }
  | { kind: "cancelled" }
  /** Cancel lost the race: the project exists and the draft moved, but nothing may be sent. */
  | { kind: "resolvedAfterCancel"; projectId: ProjectId }
  | { kind: "failed"; message: string };

/**
 * Same as resolvePendingDraftProject, but reports a failure as a value. Send paths use it so the
 * error goes through their own handling and a React component never needs a try block for it.
 */
export async function tryResolvePendingDraftProject(
  input: PendingDraftProjectInput,
): Promise<PendingDraftProjectOutcome> {
  try {
    const projectId = await resolvePendingDraftProject(input);
    return projectId === null ? { kind: "none" } : { kind: "resolved", projectId };
  } catch (error) {
    if (error instanceof PendingProjectCancelledError) return { kind: "cancelled" };
    if (error instanceof PendingProjectAddedNotSentError) {
      return { kind: "resolvedAfterCancel", projectId: error.projectId };
    }
    const message = error instanceof Error ? error.message : "Failed to create the project.";
    const meaning = describeAddProjectError(message);
    return { kind: "failed", message: meaning ? `${message} ${meaning}` : message };
  }
}

/**
 * "Add without a chat": creates the pending folder's project at once and clears the pending state.
 * The draft moves to the new project like it does on send.
 */
export async function addPendingProjectWithoutChat(
  input: PendingDraftProjectInput,
): Promise<ProjectId> {
  let projectId: ProjectId | null;
  try {
    projectId = await resolvePendingDraftProject(input);
  } catch (error) {
    // Adding without a chat sends nothing, so a project that landed anyway is what was asked for.
    if (error instanceof PendingProjectAddedNotSentError) return error.projectId;
    throw error;
  }
  if (!projectId) {
    throw new Error("There is no picked folder to add.");
  }
  return projectId;
}
