// FILE: FolderDropZones.browser.tsx
// Purpose: A folder dropped on the open New project picker is picked; a drop anywhere else, such
//          as files onto the composer or over the suggestion list, is left alone for its own
//          handler, and each pane's listener sees only its own picker.
// Layer: Web browser tests

import "../../index.css";

import { page } from "vitest/browser";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { render } from "vitest-browser-react";

import { useWindowFolderDrop } from "../../hooks/useWindowFolderDrop";
import { useStore } from "../../store";
import { initialState } from "../../storeState";
import { useWorkspacePathsStore } from "../../workspacePathsStore";
import { isInFolderDropZone } from "./NewProjectPicker";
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

function Pane(props: { zoneId: string; onFolder: (path: string) => void }) {
  const active = useWindowFolderDrop({
    enabled: true,
    scope: (target) => isInFolderDropZone(target, props.zoneId),
    onFolder: props.onFolder,
    onError: vi.fn(),
  });
  return (
    <div data-testid={`pane-${props.zoneId}`}>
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
          folderDropZoneId: props.zoneId,
        }}
      />
    </div>
  );
}

function Harness(props: { onFolder: (path: string) => void; onComposerDrop: () => void }) {
  return (
    <div>
      <Pane zoneId="pane-a" onFolder={props.onFolder} />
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
  it("a file dropped over the suggestion list is not taken: no pick, not prevented, no highlight", async () => {
    const onFolder = vi.fn();
    const onComposerDrop = vi.fn();
    const screen = await render(<Harness onFolder={onFolder} onComposerDrop={onComposerDrop} />);
    try {
      const list = page.getByTestId("project-suggestion-list").element();
      expect(list.hasAttribute("data-folder-drop-zone")).toBe(false);
      // A bubbling drop reaches the composer's own handler, which attaches the file.
      list.dispatchEvent(dropEvent("dragenter", { isDirectory: false }));
      const event = dropEvent("drop", { isDirectory: false });
      list.dispatchEvent(event);
      expect(onFolder).not.toHaveBeenCalled();
      expect(event.defaultPrevented).toBe(false);
      expect(list.className).not.toContain("border-[color:var(--color-border-focus)]");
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

  it("two panes each pick only what is dropped on their own picker", async () => {
    const onFolderA = vi.fn();
    const onFolderB = vi.fn();
    const screen = await render(
      <div>
        <Pane zoneId="pane-a" onFolder={onFolderA} />
        <Pane zoneId="pane-b" onFolder={onFolderB} />
      </div>,
    );
    try {
      await page.getByTestId("pane-pane-b").getByTestId("workspace-picker-trigger").click();
      const picker = page.getByTestId("new-project-picker").element();
      picker.dispatchEvent(dropEvent("drop", { isDirectory: true }));
      expect(onFolderB).toHaveBeenCalledExactlyOnceWith("/Users/tester/dropped-folder");
      expect(onFolderA).not.toHaveBeenCalled();
    } finally {
      await screen.unmount();
    }
  });
});
