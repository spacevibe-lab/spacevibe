import {
  ProviderInstanceId,
  type ProviderKind,
  type ServerProviderStatus,
  type ServerProviderUsageSnapshot,
} from "@spacevibe/contracts";
import type { ResolvedProviderInstance } from "@spacevibe/shared/providerInstances";
import { describe, expect, it } from "vitest";

import type { RailUsageAccount } from "~/components/AppRailUsage.logic";
import { archivedRootThreads } from "~/lib/threadArchive";

import { selectLowestUsageRows, summarizeOverviewAgents } from "./settingsOverview.logic";

function account(driver: ProviderKind, instanceId: string, label: string): RailUsageAccount {
  return {
    instance: {
      instanceId: ProviderInstanceId.makeUnsafe(instanceId),
      driver,
      displayName: label,
      enabled: true,
      isDefault: instanceId === driver,
      config: {},
      environment: {},
      raw: { driver } as ResolvedProviderInstance["raw"],
    },
    label,
    dotted: false,
  };
}

function snapshot(
  provider: ProviderKind,
  instanceId: string,
  limits: Array<{ window: string; usedPercent: number }>,
): ServerProviderUsageSnapshot {
  return {
    provider,
    instanceId: ProviderInstanceId.makeUnsafe(instanceId),
    updatedAt: "2026-12-16T10:00:00.000Z",
    limits,
    usageLines: [],
    source: "live",
    status: "ok",
  } as ServerProviderUsageSnapshot;
}

describe("summarizeOverviewAgents", () => {
  it("splits agents into on, off and not installed in the user's order", () => {
    const statusByProvider = new Map<ProviderKind, ServerProviderStatus>([
      ["cursor", { installed: false } as ServerProviderStatus],
      ["grok", { installed: true } as ServerProviderStatus],
    ]);
    expect(
      summarizeOverviewAgents({
        providers: ["claudeAgent", "codex", "cursor", "grok", "opencode"],
        disabledProviders: ["opencode", "cursor"],
        statusByProvider,
      }),
    ).toEqual({
      on: ["claudeAgent", "codex", "grok"],
      off: ["cursor", "opencode"],
      notInstalled: [],
    });
    expect(
      summarizeOverviewAgents({
        providers: ["codex", "cursor"],
        disabledProviders: [],
        statusByProvider,
      }),
    ).toEqual({ on: ["codex"], off: [], notInstalled: ["cursor"] });
  });
});

describe("selectLowestUsageRows", () => {
  it("takes each account's lowest window and lists the accounts lowest first", () => {
    const rows = selectLowestUsageRows(
      [
        account("claudeAgent", "claudeAgent", "Claude Personal"),
        account("claudeAgent", "claude-work", "Claude Work"),
        account("codex", "codex", "Codex"),
        account("droid", "droid", "Droid"),
      ],
      [
        snapshot("claudeAgent", "claudeAgent", [
          { window: "5h", usedPercent: 10 },
          { window: "Weekly", usedPercent: 78 },
        ]),
        snapshot("claudeAgent", "claude-work", [{ window: "5h", usedPercent: 20 }]),
        snapshot("codex", "codex", [{ window: "5h", usedPercent: 50 }]),
        snapshot("droid", "droid", [{ window: "Weekly", usedPercent: 5 }]),
      ],
    );
    expect(rows.map((entry) => [entry.label, entry.row.remainingPercent])).toEqual([
      ["Claude Personal", 22],
      ["Codex", 50],
      ["Claude Work", 80],
    ]);
  });

  it("skips accounts without a snapshot", () => {
    expect(selectLowestUsageRows([account("codex", "codex", "Codex")], [])).toEqual([]);
  });
});

describe("archivedRootThreads", () => {
  it("counts each archived subtree once", () => {
    const threads = [
      { id: "a", archivedAt: "2026-12-01" },
      { id: "a1", archivedAt: "2026-12-01", parentThreadId: "a" },
      { id: "b", archivedAt: null },
      { id: "b1", archivedAt: "2026-12-02", parentThreadId: "b" },
      { id: "c", archivedAt: undefined },
    ] as unknown as Parameters<typeof archivedRootThreads>[0];
    expect(archivedRootThreads(threads).map((thread) => thread.id)).toEqual(["a", "b1"]);
  });
});
