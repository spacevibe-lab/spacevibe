import "../index.css";

import {
  ProjectId,
  ProviderInstanceId,
  ThreadId,
  type ListProjectImportsResult,
  type ProjectImportProject,
} from "@spacevibe/contracts";
import { page } from "vitest/browser";
import { beforeEach, expect, it, vi } from "vitest";
import { render } from "vitest-browser-react";

import { Dialog, DialogPopup } from "./ui/dialog";
import { ImportStep, type OnboardingImportOutcome } from "../onboarding/steps/ImportStep";
import { useOnboardingImportScan } from "../onboarding/useOnboardingImportScan";

const api = vi.hoisted(() => ({
  listProjectImports: vi.fn(),
  listProjectImportThreads: vi.fn(),
  importProject: vi.fn(),
  getShellSnapshot: vi.fn(),
}));
vi.mock("../nativeApi", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../nativeApi")>()),
  ensureNativeApi: () => ({ orchestration: api }),
}));

const RECENT = new Date(Date.now() - 2 * 24 * 60 * 60 * 1000).toISOString();
const codex = ProviderInstanceId.makeUnsafe("codex");

function project(key: string, recommended: boolean): ProjectImportProject {
  return {
    key,
    title: key,
    workspaceRoot: `/code/${key}`,
    directoryExists: true,
    existingProjectId: null,
    providers: ["codex"],
    lastActiveAt: RECENT,
    threadCount: 1,
    archivedCount: 0,
    importedCount: 0,
    pendingByAccount: [{ providerInstanceId: codex, active: 1, archived: 0 }],
    worktreeCount: 0,
    recommended,
    suggestedWorkspaceRoot: null,
    threads: [
      {
        key: `${key}-thread`,
        provider: "codex",
        providerInstanceId: codex,
        externalId: `${key}-native`,
        title: `${key} chat`,
        cwd: `/code/${key}`,
        createdAt: RECENT,
        updatedAt: RECENT,
        archived: false,
        alreadyImported: false,
      },
    ],
  };
}

const found: ListProjectImportsResult = {
  sources: [
    {
      provider: "codex",
      providerInstanceId: codex,
      sourceHome: "~/.codex",
      enabled: true,
      sessionCount: 3,
      projectCount: 3,
      sharedWith: [],
      truncated: false,
      error: null,
      // Another account could continue these copies; onboarding keeps the default.
      destinations: [
        { providerInstanceId: codex },
        { providerInstanceId: ProviderInstanceId.makeUnsafe("codex_work"), accountLabel: "Work" },
      ],
    },
  ],
  projects: [
    project("spacevibe", true),
    project("habit-tracker", true),
    project("old-tool", false),
  ],
};

/** The slice of the onboarding flow around the import step (the flow latches it once visited). */
function ImportStepHarness(props: {
  readonly providers?: readonly ("codex" | "claudeAgent")[];
  readonly onBusyChange: (busy: boolean) => void;
  readonly onNext?: () => void;
  readonly onImported?: (outcome: OnboardingImportOutcome) => void;
  readonly onChooseWhich?: () => void;
}) {
  const scan = useOnboardingImportScan(props.providers ?? ["codex"]);
  return (
    <Dialog open>
      <DialogPopup fullScreen showCloseButton={false}>
        <ImportStep
          scan={scan}
          detectionPending={false}
          onBack={vi.fn()}
          onNext={props.onNext ?? vi.fn()}
          onChooseWhich={props.onChooseWhich ?? vi.fn()}
          onImported={props.onImported ?? vi.fn()}
          onBusyChange={props.onBusyChange}
        />
      </DialogPopup>
    </Dialog>
  );
}

beforeEach(async () => {
  await page.viewport(1280, 800);
  api.listProjectImports.mockReset();
  api.listProjectImportThreads.mockReset();
  api.importProject.mockReset();
  api.getShellSnapshot.mockReset().mockRejectedValue(new Error("offline"));
});

it("checks the recent projects and keeps a partial import on the step for a retry", async () => {
  api.listProjectImports.mockResolvedValue(found);
  api.importProject
    .mockResolvedValueOnce({
      projectId: ProjectId.makeUnsafe("spacevibe"),
      threadId: ThreadId.makeUnsafe("copy"),
      status: "imported",
    })
    .mockRejectedValueOnce(new Error("Provider unavailable"));
  const onBusyChange = vi.fn();
  const onNext = vi.fn();
  const onImported = vi.fn();
  await render(
    <ImportStepHarness onBusyChange={onBusyChange} onNext={onNext} onImported={onImported} />,
  );

  await expect.element(page.getByRole("checkbox", { name: /spacevibe/ })).toBeChecked();
  expect(api.listProjectImports).toHaveBeenCalledWith({ providers: ["codex"], threadLimit: 20 });
  await expect.element(page.getByRole("checkbox", { name: /old-tool/ })).not.toBeChecked();
  await page.getByRole("button", { name: "Import 2 projects" }).click();

  await expect.element(page.getByRole("button", { name: "Retry failed (1)" })).toBeVisible();
  await expect.element(page.getByRole("status")).toHaveTextContent("1 imported or already present");
  await expect.element(page.getByRole("button", { name: /Continue/ })).toBeEnabled();
  expect(api.importProject.mock.calls.map(([input]) => input.threadKey)).toEqual([
    "spacevibe-thread",
    "habit-tracker-thread",
  ]);
  expect(
    api.importProject.mock.calls.every(
      ([input]) => input.destinationProviderInstanceId === undefined,
    ),
  ).toBe(true);
  expect(onBusyChange).toHaveBeenCalledWith(true);
  expect(onBusyChange).toHaveBeenLastCalledWith(false);
  // Undo gets exactly what this import created.
  expect(onImported).toHaveBeenCalledWith({
    projectCount: 1,
    createdProjectIds: ["spacevibe"],
    importedThreadIds: ["copy"],
  });
  expect(onNext).not.toHaveBeenCalled();

  // The retry reports only what it added, so its Undo never repeats the first batch.
  api.importProject.mockResolvedValueOnce({
    projectId: ProjectId.makeUnsafe("habit-tracker"),
    threadId: ThreadId.makeUnsafe("copy-2"),
    status: "imported",
  });
  await page.getByRole("button", { name: "Retry failed (1)" }).click();
  await vi.waitFor(() => expect(onImported).toHaveBeenCalledTimes(2));
  expect(onImported).toHaveBeenLastCalledWith({
    projectCount: 1,
    createdProjectIds: ["habit-tracker"],
    importedThreadIds: ["copy-2"],
  });
  await vi.waitFor(() => expect(onNext).toHaveBeenCalledTimes(1));
});

it("shows nothing to bring in once no import agent is left to scan", async () => {
  await render(<ImportStepHarness providers={[]} onBusyChange={vi.fn()} />);
  await expect.element(page.getByText("No projects to bring in")).toBeVisible();
  expect(api.listProjectImports).not.toHaveBeenCalled();
});

it("moves on by itself once every checked project is in, including one the user added", async () => {
  api.listProjectImports.mockResolvedValue(found);
  api.importProject.mockImplementation(async (input: { threadKey: string }) => ({
    projectId: ProjectId.makeUnsafe(input.threadKey),
    threadId: ThreadId.makeUnsafe(`${input.threadKey}-copy`),
    status: "imported",
  }));
  const onNext = vi.fn();
  await render(<ImportStepHarness onBusyChange={vi.fn()} onNext={onNext} />);

  await page.getByRole("checkbox", { name: /old-tool/ }).click();
  await page.getByRole("button", { name: "Import 3 projects" }).click();
  await vi.waitFor(() => expect(onNext).toHaveBeenCalledTimes(1));
  expect(api.importProject).toHaveBeenCalledTimes(3);
});

it("waits for the scan before Import, while Not now already moves on", async () => {
  api.listProjectImports.mockReturnValue(new Promise(() => {}));
  const onNext = vi.fn();
  await render(<ImportStepHarness onBusyChange={vi.fn()} onNext={onNext} />);

  await expect.element(page.getByText(/^Looking for recent projects in /)).toBeVisible();
  await expect.element(page.getByRole("button", { name: "Import projects" })).toBeDisabled();
  await page.getByRole("button", { name: "Not now" }).click();
  expect(onNext).toHaveBeenCalledTimes(1);
});

it("stays on the step and says so when nothing is found", async () => {
  api.listProjectImports.mockResolvedValue({ sources: [], projects: [] });
  await render(<ImportStepHarness onBusyChange={vi.fn()} />);
  await expect.element(page.getByText("No projects to bring in")).toBeVisible();
  await expect.element(page.getByRole("button", { name: /Continue/ })).toBeEnabled();
});

it("offers a retry when the scan fails", async () => {
  api.listProjectImports.mockRejectedValueOnce(new Error("No access")).mockResolvedValue(found);
  await render(<ImportStepHarness onBusyChange={vi.fn()} />);
  await expect.element(page.getByText("Couldn't look for projects")).toBeVisible();
  await page.getByRole("button", { name: "Retry" }).click();
  await expect.element(page.getByRole("checkbox", { name: /spacevibe/ })).toBeChecked();
});

it("offers only recent ordinary projects and sends the rest to the full dialog", async () => {
  const at = (
    key: string,
    workspaceRoot: string,
    overrides: Partial<ProjectImportProject> = {},
  ) => ({
    ...project(key, true),
    workspaceRoot,
    ...overrides,
  });
  api.listProjectImports.mockResolvedValue({
    ...found,
    projects: [
      at("app-1", "/code/app-1"),
      at("app-2", "/code/app-2"),
      at("app-3", "/code/app-3"),
      at("app-4", "/code/app-4"),
      at("app-5", "/code/app-5"),
      at("app-6", "/code/app-6", { lastActiveAt: "2026-01-01T00:00:00.000Z" }),
      at("code", "/code"),
      at("run-1", "/code/app-1/.claude/worktrees/run-1"),
      at("gone", "/code/gone", { directoryExists: false }),
    ],
  });
  const onChooseWhich = vi.fn();
  await render(<ImportStepHarness onBusyChange={vi.fn()} onChooseWhich={onChooseWhich} />);

  await expect.element(page.getByRole("button", { name: "Import 5 projects" })).toBeVisible();
  expect(page.getByRole("checkbox").elements()).toHaveLength(5);
  for (const hidden of [/app-6/, /^code/, /run-1/, /gone/]) {
    expect(page.getByRole("checkbox", { name: hidden }).elements()).toHaveLength(0);
  }
  await expect
    .element(page.getByText("4 more, including 1 worktree and 1 missing folder"))
    .toBeVisible();
  await page.getByRole("button", { name: "Review all 9" }).click();
  expect(onChooseWhich).toHaveBeenCalledTimes(1);
});

it("names a source it could not read instead of claiming its projects", async () => {
  api.listProjectImports.mockResolvedValue({
    ...found,
    sources: [
      ...found.sources,
      {
        ...found.sources[0]!,
        provider: "claudeAgent",
        providerInstanceId: ProviderInstanceId.makeUnsafe("claudeAgent"),
        sourceHome: "~/.claude",
        error: "Could not read local Claude Code history",
        destinations: [],
      },
    ],
  });
  await render(<ImportStepHarness providers={["codex", "claudeAgent"]} onBusyChange={vi.fn()} />);

  await expect
    .element(page.getByText("Claude Code could not be read, so its projects are missing here."))
    .toBeVisible();
  await expect.element(page.getByText(/^Your most recent projects from Codex\./)).toBeVisible();
});
