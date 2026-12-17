// FILE: NewProjectPicker.frame.browser.tsx
// Purpose: Inside a remote workspace frame the picker's computer chip and "Choose a folder…" hand
//          adding a project to the host, which opens its own picker on this computer.
// Layer: Web browser tests

import "../../index.css";

import type { NativeApi } from "@spacevibe/contracts";
import { page } from "vitest/browser";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { render } from "vitest-browser-react";

import { useStore } from "../../store";
import { initialState } from "../../storeState";
import { useWorkspacePathsStore } from "../../workspacePathsStore";
import { ProjectPicker } from "./ProjectPicker";

const createProject = vi.fn();
const NO_SESSIONS: never[] = [];
const pickFolder = vi.fn(async () => "/should/not/be/used");

function flow() {
  return {
    pendingProject: null,
    onPickPendingProject: vi.fn(),
    onClearPendingProject: vi.fn(),
    onAddPendingWithoutChat: vi.fn(async () => undefined),
    suggestions: [],
  };
}

beforeEach(async () => {
  await page.viewport(1100, 800);
  useStore.setState({ ...initialState, projects: [], threadsHydrated: true });
  useWorkspacePathsStore.setState({ homeDir: "/home/remote" });
  Object.defineProperty(window.frameElement, "spacevibeWorkspace", {
    configurable: true,
    value: {
      controller: {
        createProject,
        subscribe: () => () => undefined,
        sessions: () => NO_SESSIONS,
        environment: { environmentId: "build-computer", label: "Build computer" },
        reconnect: vi.fn(),
        navigate: vi.fn(),
      },
    },
  });
  Object.defineProperty(window, "nativeApi", {
    configurable: true,
    value: {
      projects: {},
      filesystem: { browse: vi.fn(async () => ({ parentPath: "/home/remote", entries: [] })) },
      dialogs: { pickFolder },
    } as unknown as NativeApi,
  });
});

afterEach(() => {
  Reflect.deleteProperty(window.frameElement as object, "spacevibeWorkspace");
  Reflect.deleteProperty(window, "nativeApi");
  createProject.mockReset();
  pickFolder.mockClear();
  vi.restoreAllMocks();
  useStore.setState(initialState);
});

describe("the picker inside a remote workspace frame", () => {
  it("the computer chip hands adding a project to the host and closes the picker", async () => {
    const screen = await render(<ProjectPicker newProjectFlow={flow()} />);
    try {
      await page.getByTestId("workspace-picker-trigger").click();
      await page.getByTestId("new-project-computer").click();
      expect(createProject).toHaveBeenCalledOnce();
      await expect.poll(() => page.getByTestId("new-project-picker").elements().length).toBe(0);
    } finally {
      await screen.unmount();
    }
  });

  it('"Choose a folder…" hands over to the host instead of browsing here', async () => {
    const screen = await render(<ProjectPicker newProjectFlow={flow()} />);
    try {
      await page.getByTestId("workspace-picker-trigger").click();
      await page.getByTestId("new-project-choose-folder").click();
      expect(createProject).toHaveBeenCalledOnce();
      expect(pickFolder).not.toHaveBeenCalled();
    } finally {
      await screen.unmount();
    }
  });
});
