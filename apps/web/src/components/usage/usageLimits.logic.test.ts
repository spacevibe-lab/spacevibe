import {
  DEFAULT_SERVER_SETTINGS,
  type ServerProviderUsageSnapshot,
  type ServerSettings,
} from "@spacevibe/contracts";
import { deriveProviderInstances } from "@spacevibe/shared/providerInstances";
import { describe, expect, it } from "vitest";

import {
  buildUsageLimitRows,
  selectUsageLimitSnapshots,
  splitLimitColumns,
  summarizeUsageLimits,
} from "./usageLimits.logic";

function snapshot(
  provider: ServerProviderUsageSnapshot["provider"],
  usedPercent: number | null,
  extra: Partial<ServerProviderUsageSnapshot> = {},
): ServerProviderUsageSnapshot {
  return {
    provider,
    updatedAt: "2026-12-22T00:00:00.000Z",
    source: "test",
    limits:
      usedPercent === null ? [] : [{ window: "Weekly", usedPercent, windowDurationMins: 10_080 }],
    usageLines: [],
    ...extra,
  };
}

const rowsFor = (...snapshots: ServerProviderUsageSnapshot[]) =>
  buildUsageLimitRows({ snapshots, labels: new Map([["codex", "Codex · Work"]]) });

describe("buildUsageLimitRows", () => {
  it("puts the lowest window first and accounts without usage last", () => {
    const rows = rowsFor(
      snapshot("cursor", null, { status: "needs-auth", detail: "Sign in with cursor-agent." }),
      snapshot("codex", 20),
      snapshot("pi", null),
      snapshot("claudeAgent", 90),
    );

    expect(rows.map((row) => row.provider)).toEqual(["claudeAgent", "codex", "pi", "cursor"]);
    expect(rows[1]?.label).toBe("Codex · Work");
    expect(rows[3]?.detail).toBe("Sign in with cursor-agent.");
  });
});

describe("summarizeUsageLimits", () => {
  it("names the only low account", () => {
    expect(summarizeUsageLimits(rowsFor(snapshot("claudeAgent", 78)))).toMatchObject({
      kind: "low",
      window: "Weekly",
    });
  });

  it("counts several low accounts", () => {
    expect(
      summarizeUsageLimits(rowsFor(snapshot("claudeAgent", 80), snapshot("codex", 95))),
    ).toEqual({ kind: "several-low", count: 2 });
  });

  it("does not claim room when nothing reports a window", () => {
    expect(summarizeUsageLimits(rowsFor(snapshot("pi", null)))).toEqual({
      kind: "none-reporting",
    });
  });

  it("reports unread usage before claiming room", () => {
    expect(
      summarizeUsageLimits(
        rowsFor(snapshot("claudeAgent", 10), snapshot("codex", null, { status: "error" })),
      ),
    ).toEqual({ kind: "unread" });
  });

  it("does not speak for an account it could not read", () => {
    expect(
      summarizeUsageLimits(
        rowsFor(snapshot("claudeAgent", 10), snapshot("cursor", null, { status: "needs-auth" })),
      ),
    ).toBeNull();
  });

  it("says every account has room", () => {
    expect(summarizeUsageLimits(rowsFor(snapshot("claudeAgent", 10)))).toEqual({
      kind: "all-room",
    });
  });
});

describe("selectUsageLimitSnapshots", () => {
  const select = (
    snapshots: ServerProviderUsageSnapshot[],
    settings: ServerSettings | null = DEFAULT_SERVER_SETTINGS,
    missingCli: ReadonlyArray<string> = [],
  ) =>
    selectUsageLimitSnapshots({
      snapshots,
      disabledProviders: ["cursor"],
      instances: settings ? deriveProviderInstances(settings) : null,
      statusByInstance: new Map(missingCli.map((id) => [id, { available: false } as never])),
      accounts: [],
    }).map((entry) => entry.instanceId ?? entry.provider);

  it("drops disabled agents, removed accounts and accounts now owned by another agent", () => {
    expect(
      select(
        [
          snapshot("codex", 1, { instanceId: "codex" as never }),
          snapshot("cursor", 1),
          snapshot("claudeAgent", 1, { instanceId: "claude_removed" as never }),
          snapshot("codex", 1, { instanceId: "work" as never }),
        ],
        {
          ...DEFAULT_SERVER_SETTINGS,
          providerInstances: { work: { driver: "claudeAgent", displayName: "Work" } },
        } as ServerSettings,
      ),
    ).toEqual(["codex"]);
  });

  it("keeps cached accounts while server settings load", () => {
    expect(
      select([snapshot("claudeAgent", 1, { instanceId: "claude_work" as never })], null),
    ).toEqual(["claude_work"]);
  });

  it("offers sign-in only for agents whose CLI is installed", () => {
    expect(
      select(
        [
          snapshot("grok", null, { status: "needs-auth" }),
          snapshot("claudeAgent", null, { status: "needs-auth" }),
        ],
        DEFAULT_SERVER_SETTINGS,
        ["grok"],
      ),
    ).toEqual(["claudeAgent"]);
  });
});

describe("splitLimitColumns", () => {
  it("keeps reading order and ends both columns near each other", () => {
    // A short card under a tall neighbour: the left column takes two, the right the rest.
    expect(splitLimitColumns([2, 5, 3, 3])).toBe(2);
    expect(splitLimitColumns([1, 1, 10])).toBe(2);
  });

  it("puts one card on each side when there are two", () => {
    expect(splitLimitColumns([5, 1])).toBe(1);
    expect(splitLimitColumns([1, 5])).toBe(1);
  });

  it("lets the left column be the taller one on a tie", () => {
    expect(splitLimitColumns([2, 2, 2])).toBe(2);
  });

  it("handles one card and none", () => {
    expect(splitLimitColumns([3])).toBe(1);
    expect(splitLimitColumns([])).toBe(0);
  });
});
