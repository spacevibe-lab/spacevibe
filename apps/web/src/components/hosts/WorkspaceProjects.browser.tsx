// FILE: WorkspaceProjects.browser.tsx
// Purpose: Browser regressions for projects and threads on other computers in the sidebar:
//          the redesign (`workspace-sidebar` switch) drops the globe and the thread marker and
//          names the computer on the project row or line 2 only (D44, D49).
// Layer: Sidebar UI test

import "../../index.css";

import { ProjectId, ThreadId } from "@spacevibe/contracts";
import { afterEach, describe, expect, it, vi } from "vitest";
import { render } from "vitest-browser-react";

import type { WorkspaceNavigation } from "../../lib/hosts/workspaceFrame";
import type { WorkspaceSession } from "../../lib/hosts/workspaceSessions";
import {
  deriveWorkspaceProjectThreadRows,
  workspaceThreadContextLabel,
  type WorkspaceProjectEntry,
  type WorkspaceThreadEntry,
} from "../../lib/hosts/workspaceSidebar";
import { SidebarProvider, SidebarMenu, SidebarMenuItem } from "../ui/sidebar";
import { WorkspaceProjectItem, WorkspaceThreadRow } from "./WorkspaceProjects";

vi.mock("@tanstack/react-router", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@tanstack/react-router")>()),
  useLocation: ({ select }: { select: (location: { href: string }) => unknown }) =>
    select({ href: "/" }),
}));

const HOST_NAME = "Studio Mac";
const PROJECT_ID = ProjectId.makeUnsafe("remote-project");

function makeRemote(): {
  session: WorkspaceSession;
  thread: WorkspaceThreadEntry["thread"];
  project: WorkspaceProjectEntry["project"];
} {
  const thread: WorkspaceThreadEntry["thread"] = {
    id: ThreadId.makeUnsafe("remote-thread"),
    projectId: PROJECT_ID,
    title: "Fix the billing export",
    modelSelection: { provider: "codex", model: "gpt-5" },
    interactionMode: "default",
    branch: "fix/billing-export",
    worktreePath: null,
    session: null,
    createdAt: "2026-08-02T09:00:00.000Z",
    updatedAt: "2026-08-02T09:00:00.000Z",
    latestTurn: null,
    latestUserMessageAt: null,
    hasPendingApprovals: false,
    hasPendingUserInput: false,
    hasActionableProposedPlan: false,
    hasLiveTailWork: false,
    pendingBackgroundWorkCount: 0,
    status: null,
  };
  const project: WorkspaceProjectEntry["project"] = {
    id: PROJECT_ID,
    kind: "project",
    name: "Billing API",
    cwd: "/Users/studio/billing",
    createdAt: "2026-08-01T00:00:00.000Z",
    section: "projects",
  };
  const navigation: WorkspaceNavigation = {
    navigate: vi.fn(),
    newChat: vi.fn<WorkspaceNavigation["newChat"]>(),
    createChat: vi.fn<WorkspaceNavigation["createChat"]>(),
    openTerminal: vi.fn(),
    browseFolders: vi.fn<WorkspaceNavigation["browseFolders"]>(),
    createProject: vi.fn<WorkspaceNavigation["createProject"]>(),
    openProject: vi.fn<WorkspaceNavigation["openProject"]>(),
    recover: vi.fn(),
  };
  const session: WorkspaceSession = {
    host: {
      hostId: "studio",
      hostName: HOST_NAME,
      wsPath: "/ws/remote/studio",
      executionScope: {
        environmentId: "studio",
        accountAuthority: "https://account.example.test",
        userId: "fixture-owner",
        organizationId: "fixture-org",
        channel: "beta",
      },
    },
    navigation,
    summary: { state: "open", path: "/", projects: [project], threads: [thread] },
  };
  return { session, thread, project };
}

function renderProject(redesign: boolean) {
  const { session, thread, project } = makeRemote();
  const entry: WorkspaceProjectEntry = {
    key: "studio:remote-project",
    project,
    threads: [thread],
    session,
  };
  const threadRows = deriveWorkspaceProjectThreadRows({
    entry,
    sortOrder: "updated_at",
    extraPages: 0,
  });
  return render(
    <SidebarProvider>
      <WorkspaceProjectItem
        entry={entry}
        expanded
        onToggle={() => {}}
        threadRows={threadRows}
        onExtraPagesChange={() => {}}
        redesign={redesign}
      />
    </SidebarProvider>,
  );
}

function projectRow(): HTMLElement {
  const row = document.querySelector<HTMLElement>('[aria-expanded="true"]');
  expect(row).not.toBeNull();
  return row!;
}

function threadRowOf(title: string): HTMLElement {
  const label = [...document.querySelectorAll<HTMLElement>("button[aria-label]")].find((element) =>
    element.getAttribute("aria-label")?.startsWith(`${title}, `),
  );
  expect(label).toBeDefined();
  return label!;
}

describe("projects on other computers", () => {
  afterEach(() => {
    document.body.innerHTML = "";
  });

  it("shows the computer name after the project name and no globe on the redesign project row", async () => {
    const mounted = await renderProject(true);
    const row = projectRow();
    expect(row.textContent).toContain("Billing API");
    expect(row.textContent).toContain(HOST_NAME);
    expect(row.querySelector("svg.lucide-globe")).toBeNull();
    await mounted.unmount();
  });

  it("keeps the globe on the classic project row", async () => {
    const mounted = await renderProject(false);
    expect(projectRow().querySelector("svg.lucide-globe")).not.toBeNull();
    await mounted.unmount();
  });

  it("draws a thread inside a remote project as the two-line row with no computer marker", async () => {
    const mounted = await renderProject(true);
    const row = threadRowOf("Fix the billing export");
    expect(row.textContent).toContain("Fix the billing export");
    expect(row.textContent).not.toContain(HOST_NAME);
    expect(row.querySelector("svg.lucide-globe")).toBeNull();
    expect(row.querySelector('[data-slot="remote-thread-marker"]')).toBeNull();
    // Two lines: the title line and the agent line.
    expect(row.querySelectorAll(":scope > div > div")).toHaveLength(2);
    // Inside its project, line 2 shows the branch, as a local row does.
    expect(row.textContent).toContain("fix/billing-export");
    await mounted.unmount();
  });

  it("reads project and computer on line 2 of a remote pinned thread", async () => {
    const { session, thread } = makeRemote();
    const entry: WorkspaceThreadEntry = { key: "studio:remote-thread", thread, session };
    const mounted = await render(
      <SidebarProvider>
        <SidebarMenu>
          <SidebarMenuItem>
            <WorkspaceThreadRow
              entry={entry}
              topLevel
              twoLine
              contextLabel={workspaceThreadContextLabel(entry, "No project")}
            />
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarProvider>,
    );
    const row = threadRowOf("Fix the billing export");
    expect(row.textContent).toContain(`Billing API · ${HOST_NAME}`);
    expect(row.querySelector("svg.lucide-globe")).toBeNull();
    expect(row.querySelector('[data-slot="remote-thread-marker"]')).toBeNull();
    await mounted.unmount();
  });

  it("keeps the globe and the computer marker on a classic top-level remote thread", async () => {
    const { session, thread } = makeRemote();
    const mounted = await render(
      <SidebarProvider>
        <SidebarMenu>
          <SidebarMenuItem>
            <WorkspaceThreadRow entry={{ key: "studio:remote-thread", thread, session }} topLevel />
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarProvider>,
    );
    const row = threadRowOf("Fix the billing export");
    expect(row.querySelector('[data-slot="remote-thread-marker"]')).not.toBeNull();
    expect(row.textContent).toContain(HOST_NAME);
    await mounted.unmount();
  });
});
