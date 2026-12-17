import "../index.css";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { page } from "vitest/browser";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { render } from "vitest-browser-react";

import { TASKS_COACHMARK } from "./OneTimeCoachmark";
import { AppRail, railItemGlyphs } from "./AppRail";
import { SidebarPrimaryAction } from "./SidebarPrimaryAction";
import { TasksIcon } from "~/lib/icons";
import { useFeatureTourStore } from "../featureTour/store";
import { useOnboardingDialogStore } from "../onboarding/onboardingDialogStore";
import { ProjectImportAnnouncementDialog } from "../projectImport/ProjectImportAnnouncementDialog";
import { useProjectImportDialogStore } from "../projectImport/projectImportDialogStore";
import { createBrowserTestServerConfig } from "../test/browserHarness";
import { useAnnouncementSheetSlotStore } from "./announcementSheetSlot";
import { FeatureTourDialog } from "./FeatureTourDialog";
import { SidebarProvider } from "./ui/sidebar";
import { TooltipProvider } from "./ui/tooltip";

vi.mock("../lib/serverReactQuery", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../lib/serverReactQuery")>()),
  serverConfigQueryOptions: () => ({
    queryKey: ["server", "config"],
    queryFn: async () => createBrowserTestServerConfig("2026-10-06T00:00:00Z"),
    staleTime: Infinity,
  }),
}));

const tasksKey = TASKS_COACHMARK.storageKey;
const importKey = "spacevibe:project-import-announcement:v1";
const tourKey = "spacevibe:app-tour:v1";
const copy = "Keep your to-dos in one place and hand them to an agent when you’re ready.";
const clients: QueryClient[] = [];
const screens: Awaited<ReturnType<typeof render>>[] = [];

beforeEach(() => {
  for (const key of [tasksKey, importKey, tourKey]) localStorage.removeItem(key);
  useOnboardingDialogStore.setState({
    isOpen: false,
    startupGateSettled: true,
    betaWelcomePending: false,
  });
  useAnnouncementSheetSlotStore.setState({ owner: null, handedOff: false, startupSettled: false });
  useFeatureTourStore.setState({ replay: false });
  useProjectImportDialogStore.setState({ isOpen: false });
});
afterEach(async () => {
  vi.useRealTimers();
  for (const screen of screens.splice(0)) await screen.unmount();
  for (const client of clients.splice(0)) client.clear();
  for (const key of [tasksKey, importKey, tourKey]) localStorage.removeItem(key);
});

function TasksRow(props: { onSelect: () => void }) {
  return (
    <SidebarProvider>
      <ul>
        <SidebarPrimaryAction
          icon={TasksIcon}
          label="Open tasks"
          onClick={props.onSelect}
          coachmark={TASKS_COACHMARK}
          tourAnchor="tasks"
        />
      </ul>
    </SidebarProvider>
  );
}

async function show(onSelect: () => void = () => {}) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  clients.push(client);
  const screen = await render(
    <QueryClientProvider client={client}>
      <TooltipProvider>
        {/* Mount the hint first so React effect order cannot stand in for arbitration. */}
        <TasksRow onSelect={onSelect} />
        <ProjectImportAnnouncementDialog />
        <FeatureTourDialog />
      </TooltipProvider>
    </QueryClientProvider>,
  );
  screens.push(screen);
  return screen;
}

it("waits for import, then lets the app tour replace the Tasks hint", async () => {
  const screen = await show();
  await expect.element(page.getByRole("dialog", { name: "Import projects" })).toBeVisible();
  expect(page.getByText(copy).all()).toHaveLength(0);
  expect(localStorage.getItem(tasksKey)).toBeNull();
  await page.getByRole("button", { name: "Not now" }).click();
  // Only the Tasks row is on screen, so the tour skips to its step and rings it.
  const tour = page.getByRole("dialog", { name: "Keep your to-dos in Tasks" });
  await expect.element(tour).toBeVisible();
  // Anchored to the row, not centered.
  expect(tour.element().getAttribute("data-tour-side")).not.toBe("center");
  expect(localStorage.getItem(tasksKey)).toBe("seen");
  await page.getByRole("button", { name: "Done" }).click();
  await expect.element(page.getByRole("dialog")).not.toBeInTheDocument();
  await new Promise((resolve) => setTimeout(resolve, 500));
  expect(page.getByText(copy).all()).toHaveLength(0);
  await screen.unmount();
  screens.splice(screens.indexOf(screen), 1);
  await show();
  await new Promise((resolve) => setTimeout(resolve, 500));
  expect(page.getByText(copy).all()).toHaveLength(0);
});

it("leaves Tasks unseen when import confirmation hands off to another flow", async () => {
  await show();
  await page.getByRole("button", { name: "Import projects" }).click();
  await expect.element(page.getByRole("dialog")).not.toBeInTheDocument();
  expect(page.getByText(copy).all()).toHaveLength(0);
  expect(localStorage.getItem(tasksKey)).toBeNull();
});

it("remembers an explicit Tasks click while its coachmark is still queued", async () => {
  useOnboardingDialogStore.setState({ startupGateSettled: false });
  const onSelect = vi.fn();
  await show(onSelect);
  expect(page.getByText(copy).all()).toHaveLength(0);
  await page.getByRole("button", { name: "Open tasks" }).click();
  expect(onSelect).toHaveBeenCalledOnce();
  expect(localStorage.getItem(tasksKey)).toBe("seen");
});

it("shows after previously seen announcements and releases the slot when the hint expires", async () => {
  const installation = "/repo/.codex/worktrees";
  localStorage.setItem(importKey, JSON.stringify([installation]));
  localStorage.setItem(tourKey, JSON.stringify([installation]));
  // Only the hint's 8 s expiry timer is faked; polling and rendering use real timers.
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
  await show();
  await expect.element(page.getByText(copy)).toBeVisible();
  expect(localStorage.getItem(tasksKey)).toBe("seen");
  await vi.advanceTimersByTimeAsync(8_000);
  await expect.element(page.getByText(copy)).not.toBeInTheDocument();
  expect(useAnnouncementSheetSlotStore.getState().owner).toBeNull();
});

it("remembers Tasks selection across layouts", async () => {
  const selectTasks = vi.fn();
  useAnnouncementSheetSlotStore.setState({ startupSettled: true });
  const screen = await render(
    <TooltipProvider>
      <TasksRow onSelect={selectTasks} />
    </TooltipProvider>,
  );
  screens.push(screen);
  await expect.element(page.getByText(copy)).toBeVisible();
  await page.getByRole("button", { name: "Open tasks" }).click();
  expect(selectTasks).toHaveBeenCalledOnce();
  await expect.element(page.getByText(copy)).not.toBeInTheDocument();
  expect(localStorage.getItem(tasksKey)).toBe("seen");
  await screen.unmount();
  screens.splice(screens.indexOf(screen), 1);
  const remounted = await render(
    <TooltipProvider>
      <AppRail
        items={[
          {
            id: "tasks",
            glyphs: railItemGlyphs("tasks"),
            label: "Tasks",
            badge: null,
            active: false,
            onSelect: selectTasks,
          },
        ]}
        shortcuts={[]}
        bottomItems={[]}
      />
    </TooltipProvider>,
  );
  screens.push(remounted);
  expect(page.getByText(copy).all()).toHaveLength(0);
  await page.getByRole("button", { name: "Tasks", exact: true }).click();
  expect(selectTasks).toHaveBeenCalledTimes(2);
});
