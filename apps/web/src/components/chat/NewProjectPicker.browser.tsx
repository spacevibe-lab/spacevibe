// FILE: NewProjectPicker.browser.tsx
// Purpose: Browser tests for the new-thread project flow: the suggestion list, every state of the
//          picker and the picked strip.
// Layer: Web browser tests

import "../../index.css";

import { ProjectId, type NativeApi } from "@spacevibe/contracts";
import { page, userEvent } from "vitest/browser";
import { useState } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { render } from "vitest-browser-react";

import { usePinnedProjectsStore } from "../../pinnedProjectsStore";
import type { ProjectSuggestion } from "../../lib/newProjectPicker";
import { useStore } from "../../store";
import { initialState } from "../../storeState";
import type { Project } from "../../types";
import { useWorkspacePathsStore } from "../../workspacePathsStore";
import { expectOverflowingListKeepsRowHeight } from "../../test/listOverflow";
import { PendingProjectStrip } from "./NewProjectPicker";
import { ProjectPicker } from "./ProjectPicker";
import { ProjectSuggestionList } from "./ProjectSuggestionList";

const noop = () => undefined;
const HOME = "/Users/tester";
const NOW = Date.now();

const existingProject: Project = {
  id: ProjectId.makeUnsafe("project-existing"),
  kind: "project",
  name: "spacevibe",
  remoteName: "spacevibe",
  folderName: "spacevibe",
  localName: null,
  cwd: `${HOME}/spacevibe`,
  defaultModelSelection: null,
  expanded: true,
  spaceId: null,
  scripts: [],
};

function suggestion(name: string, root = `${HOME}/work/${name}`): ProjectSuggestion {
  return {
    key: root,
    root,
    name,
    agentLabel: "Codex",
    lastActiveAt: new Date(NOW - 2 * 3_600_000).toISOString(),
  };
}

function installNativeApi(overrides: {
  browse?: NativeApi["filesystem"]["browse"];
  pickFolder?: () => Promise<string | null>;
  /** Defaults to a server that can clone from GitHub. */
  provisionFromGitHub?: boolean;
}) {
  const api = {
    projects:
      overrides.provisionFromGitHub === false
        ? {}
        : { provisionFromGitHub: vi.fn(async () => ({})) },
    filesystem: {
      browse: overrides.browse ?? vi.fn(async () => ({ parentPath: HOME, entries: [] })),
    },
    dialogs: { pickFolder: overrides.pickFolder ?? vi.fn(async () => null) },
  } as unknown as NativeApi;
  Object.defineProperty(window, "nativeApi", { configurable: true, value: api });
  return api;
}

function flow(overrides: Partial<Parameters<typeof ProjectPicker>[0]["newProjectFlow"]> = {}) {
  return {
    pendingProject: null,
    onPickPendingProject: vi.fn(),
    onClearPendingProject: vi.fn(),
    onAddPendingWithoutChat: vi.fn(async () => undefined),
    suggestions: [suggestion("billing-worker"), suggestion("notes")],
    ...overrides,
  };
}

beforeEach(async () => {
  await page.viewport(1100, 800);
  useStore.setState({ ...initialState, projects: [existingProject], threadsHydrated: true });
  useWorkspacePathsStore.setState({ homeDir: HOME });
  installNativeApi({});
});

afterEach(() => {
  Reflect.deleteProperty(window, "nativeApi");
  vi.restoreAllMocks();
  useStore.setState(initialState);
});

/** The list opened in a dock slot inside a form, as the composer mounts it. */
function DockedPickerInForm(props: { onSubmit: () => void; cloning?: boolean }) {
  const [slot, setSlot] = useState<HTMLDivElement | null>(null);
  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        props.onSubmit();
      }}
    >
      <div ref={setSlot} />
      <button type="submit">Send</button>
      <ProjectPicker
        newProjectFlow={flow({
          dockSlot: slot,
          open: true,
          cloneProgress: props.cloning === false ? null : "Cloning…",
          pendingProject:
            props.cloning === false ? null : { root: `${HOME}/work/notes`, createFolder: false },
        })}
      />
    </form>
  );
}

describe("the picker in a composer dock", () => {
  it("never submits the form on Enter, even with no row to pick", async () => {
    const onSubmit = vi.fn();
    const screen = await render(<DockedPickerInForm onSubmit={onSubmit} />);
    try {
      // A running clone locks every row, so nothing is lit.
      await page.getByTestId("new-project-search").click();
      await userEvent.keyboard("{Enter}");
      expect(onSubmit).not.toHaveBeenCalled();
    } finally {
      await screen.unmount();
    }
  });

  it("keeps the clone's progress on screen while the list is open", async () => {
    const screen = await render(<DockedPickerInForm onSubmit={noop} />);
    try {
      await expect.element(page.getByTestId("new-project-picker")).toBeVisible();
      await expect.element(page.getByTestId("new-project-clone-progress")).toBeVisible();
    } finally {
      await screen.unmount();
    }
  });

  it("keeps the highlight and the caret when a pin reorders the list", async () => {
    Object.assign(installNativeApi({}), {
      orchestration: { dispatchCommand: vi.fn(async () => undefined) },
    });
    const second = {
      ...existingProject,
      id: ProjectId.makeUnsafe("project-second"),
      folderName: "zeta",
      cwd: `${HOME}/zeta`,
    };
    useStore.setState({ projects: [existingProject, second] });
    const screen = await render(<DockedPickerInForm onSubmit={noop} cloning={false} />);
    try {
      await page.getByTestId("new-project-row").filter({ hasText: "zeta" }).hover();
      await page.getByTestId("new-project-pin").nth(1).click();
      const first = page.getByTestId("new-project-row").first();
      await expect.element(first).toHaveTextContent("zeta");
      await expect.element(first).toHaveAttribute("aria-selected", "true");
      await expect.element(page.getByTestId("new-project-search")).toHaveFocus();
    } finally {
      await screen.unmount();
      usePinnedProjectsStore.setState({ pinnedProjectIds: [] });
    }
  });
});

describe("ProjectSuggestionList", () => {
  it("shows three rows with the agent and time, then the muted picker row", async () => {
    const screen = await render(
      <ProjectSuggestionList
        suggestions={["a", "b", "c", "d"].map((name) => suggestion(name))}
        pickedRoot={null}
        hidden={false}
        onPick={noop}
        onOpenPicker={noop}
      />,
    );
    try {
      expect(page.getByTestId("project-suggestion-row").elements()).toHaveLength(3);
      const first = page.getByTestId("project-suggestion-row").first();
      await expect.element(first).toHaveTextContent("Codex · 2h ago");
      expect((first.element() as HTMLElement).getBoundingClientRect().height).toBe(28);
      await expect.element(page.getByText("Another folder or a GitHub repository…")).toBeVisible();
    } finally {
      await screen.unmount();
    }
  });

  it("shows the middle-truncated path on hover and picks on click", async () => {
    const onPick = vi.fn();
    const root = `${HOME}/work/clients/acme/billing-worker`;
    const screen = await render(
      <ProjectSuggestionList
        suggestions={[suggestion("billing-worker", root)]}
        pickedRoot={null}
        hidden={false}
        onPick={onPick}
        onOpenPicker={noop}
      />,
    );
    try {
      const row = page.getByTestId("project-suggestion-row").first();
      await row.hover();
      await expect.element(page.getByText("~/work/…/billing-worker")).toBeVisible();
      await row.click();
      expect(onPick).toHaveBeenCalledExactlyOnceWith(root);
    } finally {
      await screen.unmount();
    }
  });

  it("marks the picked folder with the open-item fill, a weight 500 name and a check", async () => {
    const screen = await render(
      <ProjectSuggestionList
        suggestions={[suggestion("billing-worker")]}
        pickedRoot={`${HOME}/work/billing-worker`}
        hidden={false}
        onPick={noop}
        onOpenPicker={noop}
      />,
    );
    try {
      const row = page.getByTestId("project-suggestion-row").first();
      await expect.element(row).toHaveAttribute("data-picked", "true");
      expect(row.element().querySelector("svg.size-3\\.5")).not.toBeNull();
      const name = page.getByText("billing-worker", { exact: true }).element();
      expect(getComputedStyle(name).fontWeight).toBe("500");
    } finally {
      await screen.unmount();
    }
  });

  it("holds every row, with the reason, while a project is being added", async () => {
    const onPick = vi.fn();
    const onOpenPicker = vi.fn();
    const screen = await render(
      <ProjectSuggestionList
        suggestions={[suggestion("billing-worker")]}
        pickedRoot={null}
        hidden={false}
        lockedReason="Wait for the project to be added, or cancel it."
        onPick={onPick}
        onOpenPicker={onOpenPicker}
      />,
    );
    try {
      const row = page.getByTestId("project-suggestion-row").first();
      await expect.element(row).toBeDisabled();
      await expect.element(page.getByTestId("project-suggestion-another")).toBeDisabled();
      await expect
        .element(row)
        .toHaveAttribute("title", "Wait for the project to be added, or cancel it.");
      await row.click({ force: true });
      expect(onPick).not.toHaveBeenCalled();
      expect(onOpenPicker).not.toHaveBeenCalled();
    } finally {
      await screen.unmount();
    }
  });

  it("draws nothing without suggestions", async () => {
    const screen = await render(
      <ProjectSuggestionList
        suggestions={[]}
        pickedRoot={null}
        hidden={false}
        onPick={noop}
        onOpenPicker={noop}
      />,
    );
    try {
      expect(page.getByTestId("project-suggestion-list").elements()).toHaveLength(0);
    } finally {
      await screen.unmount();
    }
  });

  it("closes while the picker is open and cannot be reached", async () => {
    const screen = await render(
      <ProjectSuggestionList
        suggestions={[suggestion("billing-worker")]}
        pickedRoot={null}
        hidden
        onPick={noop}
        onOpenPicker={noop}
      />,
    );
    try {
      const list = page.getByTestId("project-suggestion-list").element() as HTMLElement;
      const region = list.closest<HTMLElement>("[data-landing-suggestions]")!;
      await vi.waitFor(() => expect(region.getBoundingClientRect().height).toBe(0));
      expect(list.closest("[inert]")).not.toBeNull();
    } finally {
      await screen.unmount();
    }
  });
});

describe("ProjectPicker", () => {
  it("open: field, computer chip, both groups and the actions", async () => {
    const screen = await render(<ProjectPicker newProjectFlow={flow()} />);
    try {
      await page.getByTestId("workspace-picker-trigger").click();
      await expect
        .element(page.getByPlaceholder("Search, paste a path or owner/repo…"))
        .toBeVisible();
      await expect.element(page.getByText("This computer")).toBeVisible();
      await expect.element(page.getByText("Your projects")).toBeVisible();
      await expect.element(page.getByText("From your agents' history")).toBeVisible();
      await expect.element(page.getByText("Choose a folder…")).toBeVisible();
      // A plain browser draws the app's own folder browser, not the system's.
      await expect.element(page.getByText("Opens the file browser")).toBeVisible();
      // Nothing is picked, so there is nothing to add without a chat.
      expect(page.getByTestId("new-project-add-without-chat").elements()).toHaveLength(0);
      // The new-thread page has no "Don't work in a project" row.
      expect(page.getByTestId("new-project-reset").elements()).toHaveLength(0);
      // History rows say which agent worked there and when.
      await expect
        .element(page.getByRole("option", { name: /billing-worker/ }))
        .toHaveTextContent("Codex · 2h ago");
      // The computer chip is a 24px ghost chip in muted text.
      const chip = page.getByTestId("new-project-computer").element() as HTMLElement;
      expect(chip.offsetHeight).toBe(24);
      expect(getComputedStyle(chip).backgroundColor).toBe("rgba(0, 0, 0, 0)");
      const popup = page
        .getByTestId("new-project-picker")
        .element()
        .closest("[data-slot=popover-popup]");
      expect((popup as HTMLElement).offsetWidth).toBe(440);
      // Action labels use the text colour, not the muted one.
      const label = page.getByText("Choose a folder…").element();
      expect(getComputedStyle(label).color).not.toBe(
        getComputedStyle(page.getByText("Opens the file browser").element()).color,
      );
    } finally {
      await screen.unmount();
    }
  });

  it("a long list scrolls and keeps every row 28px", async () => {
    const suggestions = Array.from({ length: 14 }, (_, index) => suggestion(`folder-${index}`));
    const screen = await render(<ProjectPicker newProjectFlow={flow({ suggestions })} />);
    try {
      await page.getByTestId("workspace-picker-trigger").click();
      await expect.element(page.getByText("folder-0", { exact: true })).toBeInTheDocument();
      const list = page.getByTestId("new-project-picker").element().querySelector("[role=listbox]");
      expectOverflowingListKeepsRowHeight(list as HTMLElement, "[role=option]", 28);
    } finally {
      await screen.unmount();
    }
  });

  it("picking a history folder hands it to the draft", async () => {
    const onCreateProjectFromPath = vi.fn();
    const screen = await render(
      <ProjectPicker newProjectFlow={flow()} onCreateProjectFromPath={onCreateProjectFromPath} />,
    );
    try {
      await page.getByTestId("workspace-picker-trigger").click();
      await page.getByRole("option", { name: /billing-worker/ }).click();
      expect(onCreateProjectFromPath).toHaveBeenCalledExactlyOnceWith(
        `${HOME}/work/billing-worker`,
      );
    } finally {
      await screen.unmount();
    }
  });

  it("holds every pick while a clone runs for the draft", async () => {
    const onCreateProjectFromPath = vi.fn();
    const screen = await render(
      <ProjectPicker
        newProjectFlow={flow({ cloneProgress: "Cloning" })}
        onCreateProjectFromPath={onCreateProjectFromPath}
      />,
    );
    try {
      await page.getByTestId("workspace-picker-trigger").click();
      const row = page.getByRole("option", { name: /billing-worker/ });
      await expect.element(row).toBeDisabled();
      await row.click({ force: true });
      expect(onCreateProjectFromPath).not.toHaveBeenCalled();
    } finally {
      await screen.unmount();
    }
  });

  it("typing a path lists matching folders, shows the Tab capsule and completes on Tab", async () => {
    const browse = vi.fn(async () => ({
      parentPath: `${HOME}/Development/`,
      entries: [
        { name: "billing-worker", fullPath: `${HOME}/Development/billing-worker` },
        { name: "billing-web", fullPath: `${HOME}/Development/billing-web` },
      ],
    }));
    installNativeApi({ browse });
    const screen = await render(<ProjectPicker newProjectFlow={flow()} />);
    try {
      await page.getByTestId("workspace-picker-trigger").click();
      const field = page.getByTestId("new-project-search");
      await field.fill("~/Development/bill");
      await expect.element(page.getByText("billing-worker")).toBeVisible();
      expect(browse).toHaveBeenCalled();
      // The lit row carries the Tab capsule; the computer chip stays while a path is typed.
      await expect.element(page.getByLabelText("Tab")).toBeVisible();
      await expect.element(page.getByText("This computer")).toBeVisible();
      const parent = page.getByText("~/Development", { exact: true }).first().element();
      expect(getComputedStyle(parent).fontFamily).toMatch(/mono/i);

      await userEvent.keyboard("{Tab}");
      await expect.element(field).toHaveValue(`${HOME}/Development/billing-worker/`);
    } finally {
      await screen.unmount();
    }
  });

  it("owner/repo shows a clone row and picks a pending clone", async () => {
    const newFlow = flow();
    const screen = await render(<ProjectPicker newProjectFlow={newFlow} />);
    try {
      await page.getByTestId("workspace-picker-trigger").click();
      await page.getByTestId("new-project-search").fill("acme/billing-worker");
      const row = page.getByTestId("new-project-github-row");
      await expect.element(row).toBeVisible();
      await expect.element(row).toHaveTextContent("acme/billing-worker");
      await expect.element(row).toHaveTextContent("Clones into ~");
      await expect.element(page.getByText("Change where it clones…")).toBeVisible();

      await row.click();
      expect(newFlow.onPickPendingProject).toHaveBeenCalledExactlyOnceWith({
        root: `${HOME}/billing-worker`,
        createFolder: false,
        clone: {
          repository: "acme/billing-worker",
          destinationParent: HOME,
          directoryName: "billing-worker",
        },
      });
    } finally {
      await screen.unmount();
    }
  });

  it("changing where it clones takes the parent from the folder dialog", async () => {
    installNativeApi({ pickFolder: vi.fn(async () => `${HOME}/Development`) });
    const newFlow = flow();
    const screen = await render(<ProjectPicker newProjectFlow={newFlow} />);
    try {
      await page.getByTestId("workspace-picker-trigger").click();
      await page.getByTestId("new-project-search").fill("https://github.com/acme/billing-worker");
      await page.getByTestId("new-project-change-clone").click();
      await expect
        .element(page.getByTestId("new-project-github-row"))
        .toHaveTextContent("Clones into ~/Development");
      await page.getByTestId("new-project-github-row").click();
      expect(newFlow.onPickPendingProject).toHaveBeenCalledWith(
        expect.objectContaining({
          root: `${HOME}/Development/billing-worker`,
          clone: expect.objectContaining({ destinationParent: `${HOME}/Development` }),
        }),
      );
    } finally {
      await screen.unmount();
    }
  });

  it("lets the clone's folder name be changed, prefilled and checked like the old dialog did", async () => {
    const newFlow = flow();
    const screen = await render(<ProjectPicker newProjectFlow={newFlow} />);
    try {
      await page.getByTestId("workspace-picker-trigger").click();
      await page.getByTestId("new-project-search").fill("acme/billing-worker");
      await page.getByTestId("new-project-clone-name").click();
      const field = page.getByTestId("new-project-clone-name-input");
      await expect.element(field).toHaveValue("billing-worker");

      // A name with a slash is not a folder name: the row keeps editing and says why.
      await field.fill("bad/name");
      await userEvent.keyboard("{Enter}");
      await expect
        .element(page.getByRole("alert"))
        .toHaveTextContent("Choose a valid folder name without slashes");
      expect(newFlow.onPickPendingProject).not.toHaveBeenCalled();

      await field.fill("billing-api");
      await userEvent.keyboard("{Enter}");
      const row = page.getByTestId("new-project-github-row");
      await expect.element(row).toHaveTextContent("Clones into ~");
      await expect
        .element(page.getByTestId("new-project-clone-name"))
        .toHaveTextContent("billing-api");
      expect(page.getByRole("alert").elements()).toHaveLength(0);

      await row.click();
      expect(newFlow.onPickPendingProject).toHaveBeenCalledExactlyOnceWith({
        root: `${HOME}/billing-api`,
        createFolder: false,
        clone: {
          repository: "acme/billing-worker",
          destinationParent: HOME,
          directoryName: "billing-api",
        },
      });
    } finally {
      await screen.unmount();
    }
  });

  it("Escape in the folder name field cancels the edit and keeps the picker open", async () => {
    const screen = await render(<ProjectPicker newProjectFlow={flow()} />);
    try {
      await page.getByTestId("workspace-picker-trigger").click();
      await page.getByTestId("new-project-search").fill("acme/billing-worker");
      await page.getByTestId("new-project-clone-name").click();
      await page.getByTestId("new-project-clone-name-input").fill("other");
      await userEvent.keyboard("{Escape}");
      await expect.element(page.getByTestId("new-project-clone-name")).toBeVisible();
      await expect
        .element(page.getByTestId("new-project-github-row"))
        .toHaveTextContent("Clones into ~");
      await expect
        .element(page.getByTestId("new-project-clone-name"))
        .toHaveTextContent(/^Clone into another folder name…$/);
    } finally {
      await screen.unmount();
    }
  });

  it("a mount without the new-project props offers projects and folders only", async () => {
    const onSelectWorkspaceRoot = vi.fn();
    const screen = await render(<ProjectPicker onSelectWorkspaceRoot={onSelectWorkspaceRoot} />);
    try {
      await page.getByTestId("workspace-picker-trigger").click();
      expect(page.getByTestId("new-project-add-without-chat").elements()).toHaveLength(0);
      await page.getByTestId("new-project-search").fill("acme/billing-worker");
      expect(page.getByTestId("new-project-github-row").elements()).toHaveLength(0);
      await page.getByTestId("new-project-search").fill("");
      await page.getByRole("option", { name: /spacevibe/ }).click();
      expect(onSelectWorkspaceRoot).toHaveBeenCalledExactlyOnceWith(existingProject.cwd);
    } finally {
      await screen.unmount();
    }
  });

  it("a missing folder says so and offers to create it", async () => {
    installNativeApi({
      browse: vi.fn(async () => ({ parentPath: `${HOME}/Development/`, entries: [] })),
    });
    const newFlow = flow();
    const screen = await render(<ProjectPicker newProjectFlow={newFlow} />);
    try {
      await page.getByTestId("workspace-picker-trigger").click();
      await page.getByTestId("new-project-search").fill("~/Development/brand-new");
      await expect.element(page.getByText("No folder at this path.")).toBeVisible();
      const create = page.getByTestId("new-project-create-folder");
      await expect.element(create).toHaveTextContent("Create the folder and use it");
      await expect.element(create).toHaveTextContent("in ~/Development");

      await create.click();
      expect(newFlow.onPickPendingProject).toHaveBeenCalledExactlyOnceWith({
        root: `${HOME}/Development/brand-new`,
        createFolder: true,
      });
    } finally {
      await screen.unmount();
    }
  });

  it("picked: one ghost button, the New project chip, the line and a clear button", async () => {
    const newFlow = flow({
      pendingProject: { root: `${HOME}/work/billing-worker`, createFolder: false },
    });
    const screen = await render(<ProjectPicker newProjectFlow={newFlow} />);
    try {
      const trigger = page.getByTestId("project-picker-trigger");
      await expect.element(trigger).toHaveTextContent("billing-worker");
      expect((trigger.element() as HTMLElement).getBoundingClientRect().height).toBe(28);
      const name = page.getByText("billing-worker", { exact: true }).element();
      expect(getComputedStyle(name).fontWeight).toBe("500");
      const badge = page.getByTestId("new-project-badge");
      await expect.element(badge).toHaveTextContent("New project");
      expect((badge.element() as HTMLElement).getBoundingClientRect().height).toBe(20);
      await expect.element(page.getByText("Created when you send")).toBeVisible();

      const clear = page.getByRole("button", { name: "Don't use this folder" });
      expect((clear.element() as HTMLElement).getBoundingClientRect().height).toBe(28);
      await clear.click();
      expect(newFlow.onClearPendingProject).toHaveBeenCalledOnce();

      // The ghost button reopens the picker, where adding without a chat is now on.
      await trigger.click();
      const add = page.getByTestId("new-project-add-without-chat");
      await expect.element(add).toBeEnabled();
      await add.click();
      expect(newFlow.onAddPendingWithoutChat).toHaveBeenCalledOnce();
    } finally {
      await screen.unmount();
    }
  });

  it("choose a folder opens the folder dialog and hands the pick over", async () => {
    installNativeApi({ pickFolder: vi.fn(async () => "/Volumes/work/ledger") });
    const onCreateProjectFromPath = vi.fn();
    const screen = await render(
      <ProjectPicker newProjectFlow={flow()} onCreateProjectFromPath={onCreateProjectFromPath} />,
    );
    try {
      await page.getByTestId("workspace-picker-trigger").click();
      await page.getByTestId("new-project-choose-folder").click();
      await vi.waitFor(() =>
        expect(onCreateProjectFromPath).toHaveBeenCalledExactlyOnceWith("/Volumes/work/ledger"),
      );
    } finally {
      await screen.unmount();
    }
  });
});

describe("typed paths", () => {
  async function openWithBrowse(
    browse: NativeApi["filesystem"]["browse"],
    newFlow = flow(),
    onCreateProjectFromPath = vi.fn(),
  ) {
    installNativeApi({ browse });
    const screen = await render(
      <ProjectPicker newProjectFlow={newFlow} onCreateProjectFromPath={onCreateProjectFromPath} />,
    );
    await page.getByTestId("workspace-picker-trigger").click();
    return { screen, onCreateProjectFromPath, newFlow };
  }

  it("a trailing separator picks the typed folder on Enter, not its first child", async () => {
    const { screen, onCreateProjectFromPath } = await openWithBrowse(
      vi.fn(async () => ({
        parentPath: "/x/repo",
        entries: [{ name: "src", fullPath: "/x/repo/src" }],
      })),
    );
    try {
      await page.getByTestId("new-project-search").fill("/x/repo/");
      await expect.element(page.getByTestId("new-project-use-typed")).toHaveTextContent("/x/repo");
      await userEvent.keyboard("{Enter}");
      expect(onCreateProjectFromPath).toHaveBeenCalledExactlyOnceWith("/x/repo");
    } finally {
      await screen.unmount();
    }
  });

  it("an existing folder without a trailing separator is the first row too", async () => {
    const { screen, onCreateProjectFromPath } = await openWithBrowse(
      vi.fn(async () => ({
        parentPath: "/x",
        entries: [
          { name: "repo", fullPath: "/x/repo" },
          { name: "repo-old", fullPath: "/x/repo-old" },
        ],
      })),
    );
    try {
      await page.getByTestId("new-project-search").fill("/x/repo");
      await expect.element(page.getByTestId("new-project-use-typed")).toBeVisible();
      expect(page.getByTestId("new-project-create-folder").elements()).toHaveLength(0);
      await userEvent.keyboard("{Enter}");
      expect(onCreateProjectFromPath).toHaveBeenCalledExactlyOnceWith("/x/repo");
    } finally {
      await screen.unmount();
    }
  });

  it("a typed path that only starts a folder name offers that folder and the create row", async () => {
    const { screen, newFlow } = await openWithBrowse(
      vi.fn(async () => ({ parentPath: "/x", entries: [{ name: "repo", fullPath: "/x/repo" }] })),
    );
    try {
      await page.getByTestId("new-project-search").fill("/x/rep");
      await expect.element(page.getByRole("option", { name: /^repo/ })).toBeVisible();
      expect(page.getByTestId("new-project-use-typed").elements()).toHaveLength(0);
      const create = page.getByTestId("new-project-create-folder");
      await expect.element(create).toBeVisible();
      await create.click();
      expect(newFlow.onPickPendingProject).toHaveBeenCalledExactlyOnceWith({
        root: "/x/rep",
        createFolder: true,
      });
    } finally {
      await screen.unmount();
    }
  });

  it("an empty existing folder is picked, not reported as missing", async () => {
    const { screen } = await openWithBrowse(
      vi.fn(async () => ({ parentPath: "/x/empty", entries: [] })),
    );
    try {
      await page.getByTestId("new-project-search").fill("/x/empty/");
      await expect.element(page.getByTestId("new-project-use-typed")).toBeVisible();
      expect(page.getByTestId("new-project-missing").elements()).toHaveLength(0);
    } finally {
      await screen.unmount();
    }
  });
});

describe("typed paths the listing cannot resolve", () => {
  it("offers the typed path as it is when the listing fails, and lets the server decide", async () => {
    installNativeApi({
      browse: vi.fn(async () => {
        throw new Error("browse unavailable");
      }),
    });
    const onCreateProjectFromPath = vi.fn();
    const screen = await render(
      <ProjectPicker newProjectFlow={flow()} onCreateProjectFromPath={onCreateProjectFromPath} />,
    );
    try {
      await page.getByTestId("workspace-picker-trigger").click();
      await page.getByTestId("new-project-search").fill("/x/somewhere");
      await expect
        .element(page.getByTestId("new-project-use-typed"))
        .toHaveTextContent("/x/somewhere");
      expect(page.getByTestId("new-project-missing").elements()).toHaveLength(0);
      await userEvent.keyboard("{Enter}");
      expect(onCreateProjectFromPath).toHaveBeenCalledExactlyOnceWith("/x/somewhere");
    } finally {
      await screen.unmount();
    }
  });

  it("offers it without any listing at all when this build cannot browse folders", async () => {
    Object.defineProperty(window, "nativeApi", {
      configurable: true,
      value: { projects: {}, dialogs: { pickFolder: vi.fn() } } as unknown as NativeApi,
    });
    const screen = await render(
      <ProjectPicker newProjectFlow={flow()} onCreateProjectFromPath={vi.fn()} />,
    );
    try {
      await page.getByTestId("workspace-picker-trigger").click();
      await page.getByTestId("new-project-search").fill("/x/somewhere");
      await expect.element(page.getByTestId("new-project-use-typed")).toBeVisible();
    } finally {
      await screen.unmount();
    }
  });
});

describe("paths with whitespace at an end", () => {
  it("refuses a typed path with spaces around it instead of registering the trimmed sibling", async () => {
    installNativeApi({
      browse: vi.fn(async () => ({
        parentPath: "/x",
        entries: [{ name: "repo", fullPath: "/x/repo" }],
      })),
    });
    const onCreateProjectFromPath = vi.fn();
    const screen = await render(
      <ProjectPicker newProjectFlow={flow()} onCreateProjectFromPath={onCreateProjectFromPath} />,
    );
    try {
      await page.getByTestId("workspace-picker-trigger").click();
      await page.getByTestId("new-project-search").fill("/x/repo ");
      await expect.element(page.getByTestId("new-project-use-typed")).toBeVisible();
      await userEvent.keyboard("{Enter}");
      await expect
        .element(page.getByRole("alert"))
        .toHaveTextContent(/starts or ends with whitespace/);
      expect(onCreateProjectFromPath).not.toHaveBeenCalled();
    } finally {
      await screen.unmount();
    }
  });

  it("refuses a picked folder whose path ends in whitespace, and a clone parent that does", async () => {
    const pickFolder = vi.fn(async () => "/x/with space ");
    installNativeApi({ pickFolder });
    const onCreateProjectFromPath = vi.fn();
    const newFlow = flow();
    const screen = await render(
      <ProjectPicker newProjectFlow={newFlow} onCreateProjectFromPath={onCreateProjectFromPath} />,
    );
    try {
      await page.getByTestId("workspace-picker-trigger").click();
      await page.getByTestId("new-project-choose-folder").click();
      await expect
        .element(page.getByRole("alert"))
        .toHaveTextContent(/starts or ends with whitespace/);
      expect(onCreateProjectFromPath).not.toHaveBeenCalled();

      await page.getByTestId("new-project-search").fill("openai/codex");
      await page.getByTestId("new-project-change-clone").click();
      await expect
        .element(page.getByRole("alert"))
        .toHaveTextContent(/starts or ends with whitespace/);
      await page.getByTestId("new-project-github-row").click();
      // The parent stays the default: the clone is not aimed at the rejected folder.
      expect(newFlow.onPickPendingProject).toHaveBeenCalledWith(
        expect.objectContaining({
          clone: expect.objectContaining({ destinationParent: HOME }),
        }),
      );
    } finally {
      await screen.unmount();
    }
  });
});

describe("what a failed add says", () => {
  it('adds what a duplicate-folder error usually means to "Add without a chat"', async () => {
    const onAddPendingWithoutChat = vi.fn(async () => {
      throw new Error(
        "Orchestration command invariant failed (project.create): Project 'p' already uses workspace root '/x/repo'",
      );
    });
    const screen = await render(
      <ProjectPicker
        newProjectFlow={flow({
          onAddPendingWithoutChat,
          pendingProject: { root: "/x/repo", createFolder: false },
        })}
      />,
    );
    try {
      await page.getByTestId("project-picker-trigger").click();
      await page.getByTestId("new-project-add-without-chat").click();
      await expect.element(page.getByRole("alert")).toHaveTextContent(/already linked/);
    } finally {
      await screen.unmount();
    }
  });
});

describe("choose a folder and clone gates", () => {
  it("closing the folder browser is a cancel, not an error", async () => {
    const pickFolder = vi.fn(async () => null);
    installNativeApi({ pickFolder });
    const screen = await render(<ProjectPicker newProjectFlow={flow()} />);
    try {
      await page.getByTestId("workspace-picker-trigger").click();
      await page.getByTestId("new-project-choose-folder").click();
      await vi.waitFor(() => expect(pickFolder).toHaveBeenCalledOnce());
      expect(page.getByRole("alert").elements()).toHaveLength(0);
    } finally {
      await screen.unmount();
    }
  });

  it("without a home folder the clone row is off and never names a literal ~", async () => {
    useWorkspacePathsStore.setState({ homeDir: null });
    const newFlow = flow();
    const screen = await render(<ProjectPicker newProjectFlow={newFlow} />);
    try {
      await page.getByTestId("workspace-picker-trigger").click();
      await page.getByTestId("new-project-search").fill("acme/billing-worker");
      const row = page.getByTestId("new-project-github-row");
      await expect.element(row).toBeDisabled();
      await expect.element(row).toHaveTextContent("Waiting for your home folder");
      expect(row.element().textContent).not.toContain("~");
      await userEvent.keyboard("{Enter}");
      expect(newFlow.onPickPendingProject).not.toHaveBeenCalled();
    } finally {
      await screen.unmount();
    }
  });

  it("without GitHub cloning on the server the clone row says why and cannot be picked", async () => {
    installNativeApi({ provisionFromGitHub: false });
    const newFlow = flow();
    const screen = await render(<ProjectPicker newProjectFlow={newFlow} />);
    try {
      await page.getByTestId("workspace-picker-trigger").click();
      await page.getByTestId("new-project-search").fill("acme/billing-worker");
      const row = page.getByTestId("new-project-github-row");
      await expect.element(row).toBeDisabled();
      await expect
        .element(row)
        .toHaveTextContent("Update the SpaceVibe server to add GitHub projects.");
      expect(page.getByTestId("new-project-change-clone").elements()).toHaveLength(0);
    } finally {
      await screen.unmount();
    }
  });
});

describe("PendingProjectStrip", () => {
  it("shows the clone's progress with Cancel and holds the clear button while it runs", async () => {
    const onCancelClone = vi.fn();
    const onClear = vi.fn();
    const screen = await render(
      <PendingProjectStrip
        cloneProgress="Receiving objects: 40%"
        onCancelClone={onCancelClone}
        onClear={onClear}
      />,
    );
    try {
      await expect
        .element(page.getByTestId("new-project-clone-progress"))
        .toHaveTextContent("Receiving objects: 40%");
      expect(page.getByText("Created when you send").elements()).toHaveLength(0);
      await expect.element(page.getByTestId("new-project-clear")).toBeDisabled();
      await page.getByTestId("new-project-cancel-clone").click();
      expect(onCancelClone).toHaveBeenCalledOnce();
      expect(onClear).not.toHaveBeenCalled();
    } finally {
      await screen.unmount();
    }
  });

  it("without a running clone says the project is created on send", async () => {
    const screen = await render(<PendingProjectStrip cloneProgress={null} onClear={vi.fn()} />);
    try {
      await expect.element(page.getByText("Created when you send")).toBeVisible();
      expect(page.getByTestId("new-project-cancel-clone").elements()).toHaveLength(0);
      await expect.element(page.getByTestId("new-project-clear")).toBeEnabled();
    } finally {
      await screen.unmount();
    }
  });

  it("holds the Cancel button while a cancelled clone settles", async () => {
    const screen = await render(
      <PendingProjectStrip cloneProgress="Cancelling…" onCancelClone={vi.fn()} onClear={vi.fn()} />,
    );
    try {
      await expect.element(page.getByTestId("new-project-cancel-clone")).toBeDisabled();
    } finally {
      await screen.unmount();
    }
  });
});
