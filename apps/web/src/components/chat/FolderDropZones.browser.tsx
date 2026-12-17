// FILE: FolderDropZones.browser.tsx
// Purpose: A folder dropped on the New project picker or the suggestion list is picked; a drop
//          anywhere else, such as files onto the composer, is left alone for its own handler.
// Layer: Web browser tests

import "../../index.css";

import { page } from "vitest/browser";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { render } from "vitest-browser-react";

import { useWindowFolderDrop } from "../../hooks/useWindowFolderDrop";
import { useStore } from "../../store";
import { initialState } from "../../storeState";
import { useWorkspacePathsStore } from "../../workspacePathsStore";
import { FOLDER_DROP_ZONE_ATTRIBUTE } from "./NewProjectPicker";
import { ProjectPicker } from "./ProjectPicker";
import { ProjectSuggestionList } from "./ProjectSuggestionList";

const HOME = "/Users/tester";

function dropEvent(type: "dragenter" | "dragover" | "drop", entry: { isDirectory: boolean }) {
  const file = new File(["x"], "dropped");
  const event = new Event(type, { bubbles: true, cancelable: true });
  Object.defineProperty(event, "dataTransfer", {
    value: {
      types: ["Files"],
      files: [file],
      items: [{ kind: "file", getAsFile: () => file, webkitGetAsEntry: () => entry }],
    },
  });
  return event;
}

function Harness(props: { onFolder: (path: string) => void; onComposerDrop: () => void }) {
  const active = useWindowFolderDrop({
    enabled: true,
    scope: (target) =>
      target instanceof Element && target.closest(`[${FOLDER_DROP_ZONE_ATTRIBUTE}]`) !== null,
    onFolder: props.onFolder,
    onError: vi.fn(),
  });
  return (
    <div>
      <ProjectSuggestionList
        suggestions={[
          {
            key: "a",
            root: `${HOME}/work/a`,
            name: "a",
            agentLabel: "Codex",
            lastActiveAt: new Date().toISOString(),
          },
        ]}
        pickedRoot={null}
        hidden={false}
        dropActive={active}
        onPick={vi.fn()}
        onOpenPicker={vi.fn()}
      />
      <ProjectPicker
        newProjectFlow={{
          pendingProject: null,
          onPickPendingProject: vi.fn(),
          onClearPendingProject: vi.fn(),
          onAddPendingWithoutChat: vi.fn(async () => undefined),
          suggestions: [],
          folderDropActive: active,
        }}
      />
      <div data-testid="composer" onDrop={props.onComposerDrop}>
        composer
      </div>
    </div>
  );
}

beforeEach(() => {
  useStore.setState({ ...initialState, projects: [], threadsHydrated: true });
  useWorkspacePathsStore.setState({ homeDir: HOME });
  window.desktopBridge = { getPathForFile: () => "/Users/tester/dropped-folder" } as never;
  Object.defineProperty(window, "nativeApi", {
    configurable: true,
    value: { projects: {}, filesystem: { browse: vi.fn() }, dialogs: { pickFolder: vi.fn() } },
  });
});
afterEach(() => {
  Reflect.deleteProperty(window, "desktopBridge");
  Reflect.deleteProperty(window, "nativeApi");
  useStore.setState(initialState);
  vi.restoreAllMocks();
});

describe("folder drop zones", () => {
  it("a folder dropped on the suggestion list is picked and highlights while over it", async () => {
    const onFolder = vi.fn();
    const screen = await render(<Harness onFolder={onFolder} onComposerDrop={vi.fn()} />);
    try {
      const list = page.getByTestId("project-suggestion-list").element();
      list.dispatchEvent(dropEvent("dragenter", { isDirectory: true }));
      await expect.poll(() => list.className).toContain("border-[color:var(--color-border-focus)]");
      list.dispatchEvent(dropEvent("drop", { isDirectory: true }));
      expect(onFolder).toHaveBeenCalledExactlyOnceWith("/Users/tester/dropped-folder");
      await expect
        .poll(() => list.className)
        .not.toContain("border-[color:var(--color-border-focus)]");
    } finally {
      await screen.unmount();
    }
  });

  it("a folder dropped on the open picker is picked", async () => {
    const onFolder = vi.fn();
    const screen = await render(<Harness onFolder={onFolder} onComposerDrop={vi.fn()} />);
    try {
      await page.getByTestId("workspace-picker-trigger").click();
      const picker = page.getByTestId("new-project-picker").element();
      picker.dispatchEvent(dropEvent("drop", { isDirectory: true }));
      expect(onFolder).toHaveBeenCalledExactlyOnceWith("/Users/tester/dropped-folder");
    } finally {
      await screen.unmount();
    }
  });

  it("a drop on the composer is not taken: no pick, not prevented, its own handler runs", async () => {
    const onFolder = vi.fn();
    const onComposerDrop = vi.fn();
    const screen = await render(<Harness onFolder={onFolder} onComposerDrop={onComposerDrop} />);
    try {
      const composer = page.getByTestId("composer").element();
      composer.dispatchEvent(dropEvent("dragenter", { isDirectory: false }));
      const event = dropEvent("drop", { isDirectory: false });
      composer.dispatchEvent(event);
      expect(onFolder).not.toHaveBeenCalled();
      expect(onComposerDrop).toHaveBeenCalledOnce();
      expect(event.defaultPrevented).toBe(false);
    } finally {
      await screen.unmount();
    }
  });
});
