import { ProjectId } from "@spacevibe/contracts";
import { afterEach, describe, expect, it, vi } from "vitest";

import type { WorkspaceNavigation } from "./hosts/workspaceFrame";

const toastAdd = vi.hoisted(() => vi.fn());
vi.mock("../components/ui/toast", () => ({ toastManager: { add: toastAdd } }));

import {
  cancelRemoteClone,
  isRemoteCloneRunning,
  readRemoteCloneProgress,
  registerRemoteCloneOwner,
  startRemoteClone,
} from "./remoteProjectClone";

const PROJECT_ID = ProjectId.makeUnsafe("remote-clone-project");
const REQUEST = { repository: "owner/repo", destinationParent: "~/", directoryName: "repo" };

type Clone = NonNullable<WorkspaceNavigation["cloneGitHubProject"]>;

function navigationWith(clone: Clone): WorkspaceNavigation {
  return { cloneGitHubProject: clone } as unknown as WorkspaceNavigation;
}

function deferredClone() {
  let resolve!: (value: { projectId: ProjectId; path: string; created: boolean }) => void;
  let reject!: (error: unknown) => void;
  const clone = vi.fn<Clone>(
    (_input, options) =>
      new Promise((res, rej) => {
        resolve = res;
        reject = rej;
        options.signal.addEventListener("abort", () => rej(new Error("aborted")), { once: true });
      }),
  );
  return {
    clone,
    resolve: (value: Parameters<typeof resolve>[0]) => resolve(value),
    reject: (error: unknown) => reject(error),
  };
}

afterEach(async () => {
  // A run left behind by a failed test must not block the next one.
  cancelRemoteClone();
  await vi.waitFor(() => expect(isRemoteCloneRunning()).toBe(false));
  toastAdd.mockReset();
});

describe("remote clone ownership", () => {
  it("keeps running when the picker that started it leaves, then reports with a toast", async () => {
    const owner = {};
    const unregister = registerRemoteCloneOwner(owner);
    const { clone, resolve } = deferredClone();
    const complete = vi.fn();
    const run = startRemoteClone({
      owner,
      navigation: navigationWith(clone),
      request: REQUEST,
      computerLabel: "Build computer",
      fallbackError: "fallback",
      complete,
    });
    expect(isRemoteCloneRunning()).toBe(true);
    expect(readRemoteCloneProgress()).toBe("Validating repository");

    unregister();
    expect(clone.mock.calls[0]?.[1].signal.aborted).toBe(false);
    expect(isRemoteCloneRunning()).toBe(true);

    resolve({ projectId: PROJECT_ID, path: "/remote/repo", created: true });
    await expect(run).resolves.toBe("cloned");
    // The Space is still filed, but the user is not pulled into a workspace they left.
    expect(complete).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({ projectId: PROJECT_ID }),
      { ownerPresent: false },
    );
    expect(toastAdd).toHaveBeenCalledWith(expect.objectContaining({ type: "success" }));
    expect(readRemoteCloneProgress()).toBeNull();
    expect(isRemoteCloneRunning()).toBe(false);
  });

  it("opens the workspace and shows no toast while the picker is still there", async () => {
    const owner = {};
    const unregister = registerRemoteCloneOwner(owner);
    const complete = vi.fn();
    const clone = vi.fn<Clone>(async () => ({
      projectId: PROJECT_ID,
      path: "/remote/repo",
      created: true,
    }));
    await startRemoteClone({
      owner,
      navigation: navigationWith(clone),
      request: REQUEST,
      computerLabel: "Build computer",
      fallbackError: "fallback",
      complete,
    });
    unregister();
    expect(complete).toHaveBeenCalledWith(expect.anything(), { ownerPresent: true });
    expect(toastAdd).not.toHaveBeenCalled();
  });

  it("reports a failure with a toast when the picker is gone, and always clears progress", async () => {
    const { clone, reject } = deferredClone();
    const run = startRemoteClone({
      owner: {},
      navigation: navigationWith(clone),
      request: REQUEST,
      computerLabel: "Build computer",
      fallbackError: "fallback",
      complete: vi.fn(),
    });
    reject(new Error("GitHub access is not configured"));
    await expect(run).rejects.toThrow("GitHub access is not configured");
    expect(toastAdd).toHaveBeenCalledWith(
      expect.objectContaining({ type: "error", description: "GitHub access is not configured" }),
    );
    expect(readRemoteCloneProgress()).toBeNull();
    expect(isRemoteCloneRunning()).toBe(false);
  });

  it("Cancel aborts the run, shows Cancelling… and settles as cancelled without a toast", async () => {
    const { clone } = deferredClone();
    const run = startRemoteClone({
      owner: {},
      navigation: navigationWith(clone),
      request: REQUEST,
      computerLabel: "Build computer",
      fallbackError: "fallback",
      complete: vi.fn(),
    });
    expect(cancelRemoteClone()).toBe(true);
    expect(readRemoteCloneProgress()).toBe("Cancelling…");
    await expect(run).resolves.toBe("cancelled");
    expect(toastAdd).not.toHaveBeenCalled();
    expect(readRemoteCloneProgress()).toBeNull();
    expect(cancelRemoteClone()).toBe(false);
  });

  it("refuses a second clone while one runs, and the refusal does not clear the first's progress", async () => {
    const { clone, resolve } = deferredClone();
    const first = startRemoteClone({
      owner: {},
      navigation: navigationWith(clone),
      request: REQUEST,
      computerLabel: "Build computer",
      fallbackError: "fallback",
      complete: vi.fn(),
    });
    await expect(
      startRemoteClone({
        owner: {},
        navigation: navigationWith(clone),
        request: REQUEST,
        computerLabel: "Build computer",
        fallbackError: "fallback",
        complete: vi.fn(),
      }),
    ).rejects.toThrow("already being added");
    expect(readRemoteCloneProgress()).toBe("Validating repository");
    resolve({ projectId: PROJECT_ID, path: "/remote/repo", created: true });
    await first;
  });
});

describe("a clone that committed before Cancel took effect", () => {
  it("files the project, reports it with a toast and never calls it cancelled", async () => {
    const owner = {};
    const unregister = registerRemoteCloneOwner(owner);
    // The host answers the aborted request with the committed project instead of failing it.
    const clone = vi.fn<Clone>(
      (_input, options) =>
        new Promise((resolve) => {
          options.signal.addEventListener(
            "abort",
            () => resolve({ projectId: PROJECT_ID, path: "", created: true, afterCancel: true }),
            { once: true },
          );
        }),
    );
    const complete = vi.fn();
    const run = startRemoteClone({
      owner,
      navigation: navigationWith(clone),
      request: REQUEST,
      computerLabel: "Build computer",
      fallbackError: "fallback",
      complete,
    });
    try {
      cancelRemoteClone();
      await expect(run).resolves.toBe("addedAfterCancel");
      // The owner is still present, but the person cancelled: the Space is filed, nothing opens.
      expect(complete).toHaveBeenCalledExactlyOnceWith(
        expect.objectContaining({ projectId: PROJECT_ID }),
        { ownerPresent: false },
      );
      expect(toastAdd).toHaveBeenCalledWith(expect.objectContaining({ title: "Project added" }));
    } finally {
      unregister();
    }
  });
});
