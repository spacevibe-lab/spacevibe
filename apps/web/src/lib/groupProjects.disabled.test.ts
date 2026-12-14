// While Hubs are hidden (D48), a saved hub stays classified as a hub so every ordinary list
// leaves it out, and its threads are found from the store alone.
import { type ProjectId, type ThreadId } from "@spacevibe/contracts";
import { describe, expect, it, vi } from "vitest";

vi.mock(import("../betaFeatures"), async (importOriginal) => ({
  ...(await importOriginal()),
  GROUPS_ON: false,
}));

import type { Project } from "../types";
import { collectHiddenHubThreadIds, isGroupContainerProject } from "./groupProjects";

const HUB = "project-hub" as ProjectId;
const REPO = "project-repo" as ProjectId;
const id = (value: string) => value as ThreadId;

function thread(
  threadId: string,
  projectId: ProjectId,
  extra: {
    creationSource?: "spacevibe_mcp" | "external_mcp";
    sourceThreadId?: string;
    parentThreadId?: string;
    sidechatSourceThreadId?: string;
  } = {},
) {
  return {
    id: id(threadId),
    projectId,
    creationSource: extra.creationSource ?? null,
    sourceThreadId: extra.sourceThreadId ? id(extra.sourceThreadId) : null,
    parentThreadId: extra.parentThreadId ? id(extra.parentThreadId) : null,
    sidechatSourceThreadId: extra.sidechatSourceThreadId ? id(extra.sidechatSourceThreadId) : null,
  } as const;
}

describe("isGroupContainerProject while Hubs are hidden", () => {
  it("still classifies a group folder as a hub, so lists can leave it out", () => {
    const project = {
      id: HUB,
      kind: "group",
      cwd: "/Users/tester/Documents/SpaceVibe/Groups/release",
    } as unknown as Project;
    expect(
      isGroupContainerProject(project, {
        homeDir: "/Users/tester",
        groupsWorkspaceRoot: "/Users/tester/Documents/SpaceVibe/Groups",
      }),
    ).toBe(true);
  });
});

describe("collectHiddenHubThreadIds", () => {
  const threads = [
    thread("coordinator", HUB),
    thread("hub-worker", HUB, { creationSource: "spacevibe_mcp", sourceThreadId: "coordinator" }),
    thread("repo-worker", REPO, { creationSource: "spacevibe_mcp", sourceThreadId: "coordinator" }),
    thread("repo-worker-child", REPO, {
      creationSource: "spacevibe_mcp",
      sourceThreadId: "repo-worker",
    }),
    thread("subagent", REPO, { parentThreadId: "repo-worker" }),
    thread("side-chat", REPO, { sidechatSourceThreadId: "repo-worker" }),
    thread("fork-of-coordinator", REPO, { sourceThreadId: "coordinator" }),
    thread("external-mcp", REPO, { creationSource: "external_mcp", sourceThreadId: "coordinator" }),
    thread("ordinary", REPO),
  ];

  it("hides hub threads, linked-repository workers and what they started", () => {
    expect([...collectHiddenHubThreadIds(threads, new Set([HUB]), false)].toSorted()).toEqual([
      "coordinator",
      "hub-worker",
      "repo-worker",
      "repo-worker-child",
      "side-chat",
      "subagent",
    ]);
  });

  it("keeps threads a hub did not start, such as a fork of a hub thread", () => {
    const hidden = collectHiddenHubThreadIds(threads, new Set([HUB]), false);
    expect(hidden.has(id("ordinary"))).toBe(false);
    expect(hidden.has(id("fork-of-coordinator"))).toBe(false);
    expect(hidden.has(id("external-mcp"))).toBe(false);
  });

  it("hides nothing while Hubs are on or when there is no hub", () => {
    expect(collectHiddenHubThreadIds(threads, new Set([HUB]), true).size).toBe(0);
    expect(collectHiddenHubThreadIds(threads, new Set(), false).size).toBe(0);
  });
});
