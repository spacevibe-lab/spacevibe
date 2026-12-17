// FILE: remoteProjectClone.ts
// Purpose: Owns the one running clone on another computer, outside any component, like
//          pendingDraftProject owns the local runs: switching the picker's computer or leaving the
//          page never aborts it, its progress and Cancel outlive the picker, and when the page that
//          started it is gone the result is reported with a toast instead.
// Layer: Web orchestration helper
// Exports: startRemoteClone, cancelRemoteClone, isRemoteCloneRunning, readRemoteCloneProgress,
//          subscribeRemoteCloneProgress, registerRemoteCloneOwner

import type { GitHubProjectProvisionInput, ProjectId } from "@spacevibe/contracts";
import { describeErrorMessage } from "@spacevibe/shared/errorMessages";

import { toastManager } from "../components/ui/toast";
import type { WorkspaceNavigation } from "./hosts/workspaceFrame";
import { PENDING_CLONE_CANCELLING_MESSAGE } from "./pendingDraftProject";
import { settleAttempt } from "./settle";
import { randomUUID } from "./utils";

/** `addedAfterCancel`: Cancel lost the race, so the project exists and is filed in its Space. */
export type RemoteCloneOutcome = "cloned" | "cancelled" | "addedAfterCancel";

export interface RemoteCloneResult {
  readonly projectId: ProjectId;
  readonly path: string;
  readonly created: boolean;
}

interface RemoteCloneRun {
  readonly operationId: string;
  readonly controller: AbortController;
}

let activeRun: RemoteCloneRun | null = null;
let progress: string | null = null;
const listeners = new Set<() => void>();
// Pickers that are still on screen; a run started by one that left reports through a toast.
const liveOwners = new Set<object>();

function setProgress(next: string | null): void {
  if (progress === next) return;
  progress = next;
  for (const listener of listeners) listener();
}

export function subscribeRemoteCloneProgress(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** The running clone's latest progress line, or null when none runs. */
export function readRemoteCloneProgress(): string | null {
  return progress;
}

export function isRemoteCloneRunning(): boolean {
  return activeRun !== null;
}

/** Marks `owner` (a mounted picker) as present; the returned function marks it gone. */
export function registerRemoteCloneOwner(owner: object): () => void {
  liveOwners.add(owner);
  return () => {
    liveOwners.delete(owner);
  };
}

/** Cancels the running clone. Returns whether one was running. */
export function cancelRemoteClone(): boolean {
  if (!activeRun) return false;
  setProgress(PENDING_CLONE_CANCELLING_MESSAGE);
  activeRun.controller.abort();
  return true;
}

export function startRemoteClone(input: {
  /** The mounted picker that starts the run (see `registerRemoteCloneOwner`). */
  readonly owner: object;
  readonly navigation: WorkspaceNavigation;
  readonly request: Pick<
    GitHubProjectProvisionInput,
    "repository" | "destinationParent" | "directoryName"
  >;
  readonly computerLabel: string;
  readonly fallbackError: string;
  /**
   * The clone finished: file the project in its Space and, when `ownerPresent`, open it. Throwing
   * reports the clone as failed.
   */
  readonly complete: (result: RemoteCloneResult, options: { ownerPresent: boolean }) => void;
}): Promise<RemoteCloneOutcome> {
  const clone = input.navigation.cloneGitHubProject;
  if (!clone) return Promise.reject(new Error(input.fallbackError));
  if (activeRun) return Promise.reject(new Error("A project is already being added."));
  const operationId = randomUUID();
  const controller = new AbortController();
  const run: RemoteCloneRun = { operationId, controller };
  activeRun = run;
  setProgress("Validating repository");
  const settle = () => {
    // Only the run that owns the progress clears it.
    if (activeRun !== run) return;
    activeRun = null;
    setProgress(null);
  };
  const ownerPresent = () => liveOwners.has(input.owner);
  const result = settleAttempt(
    async () => {
      const done = await clone.call(
        input.navigation,
        {
          operationId,
          repository: input.request.repository,
          destinationParent: input.request.destinationParent,
          directoryName: input.request.directoryName,
        },
        {
          signal: controller.signal,
          onProgress: (event) => {
            if (activeRun !== run) return;
            setProgress(event.kind === "completed" ? "Project added" : event.message);
          },
        },
      );
      if (done.afterCancel) {
        // Filed in its Space like any added project, but never opened: the person cancelled.
        input.complete(done, { ownerPresent: false });
        return "addedAfterCancel" as const;
      }
      input.complete(done, { ownerPresent: ownerPresent() });
      return "cloned" as const;
    },
    (error) => {
      if (controller.signal.aborted) return "cancelled" as const;
      throw new Error(describeErrorMessage(error, input.fallbackError));
    },
    settle,
  );
  return result.then(
    (outcome) => {
      if (outcome === "cloned" && !ownerPresent()) {
        toastManager.add({
          type: "success",
          title: "Project added",
          description: `${input.request.repository} was cloned on ${input.computerLabel}.`,
        });
      }
      if (outcome === "addedAfterCancel") {
        toastManager.add({
          type: "info",
          title: "Project added",
          description: `${input.request.repository} was cloned on ${input.computerLabel} before Cancel took effect.`,
        });
      }
      return outcome;
    },
    (error: unknown) => {
      if (!ownerPresent()) {
        toastManager.add({
          type: "error",
          title: "Could not add the project",
          description: describeErrorMessage(error, input.fallbackError),
        });
      }
      throw error;
    },
  );
}
