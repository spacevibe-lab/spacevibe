import { describe, expect, it } from "vitest";

import {
  classifyProviderSetup,
  describeOnboardingAgentSummary,
  isOnboardingSetupStep,
  nextOnboardingStep,
  previousOnboardingStep,
  resolveLocalOnboardingCompletion,
  resolveOnboardingImportOffer,
  resolveOnboardingSteps,
  resolveOnboardingCompletionToReconcile,
  resolveOnboardingGate,
  summarizeProviderSetup,
  toggleSelection,
  type OnboardingImportScan,
} from "./logic";

const COMPLETED_AT = "2026-09-07T00:00:00.000Z";
const NOW = "2026-09-08T00:00:00.000Z";

const GATE_BASE = {
  installationKeyStatus: "success",
  threadsHydrated: true,
  settingsSettled: true,
  projectCount: 0,
  serverCompletedAt: null,
  localCompletedAt: null,
} as const;

const RECONCILE_BASE = {
  threadsHydrated: true,
  settingsAvailable: true,
  projectCount: 0,
  serverCompletedAt: null,
  localCompletedAt: null,
  now: NOW,
} as const;

describe("onboarding steps", () => {
  const DEFAULT_STEPS = resolveOnboardingSteps({ offerImport: false });

  it("goes from the agents straight to the project when no import is offered", () => {
    expect(DEFAULT_STEPS).toEqual(["agents", "ready"]);
  });

  it("clamps navigation at both ends", () => {
    expect(nextOnboardingStep(DEFAULT_STEPS, "agents")).toBe("ready");
    expect(nextOnboardingStep(DEFAULT_STEPS, "ready")).toBe("ready");
    expect(previousOnboardingStep(DEFAULT_STEPS, "ready")).toBe("agents");
    expect(previousOnboardingStep(DEFAULT_STEPS, "agents")).toBe("agents");
  });

  it("places the import step after the agents while a Codex or Claude Code scan can still find work", () => {
    const offered = (scan: OnboardingImportScan) =>
      resolveOnboardingImportOffer({
        detectionPending: false,
        importProviderConnected: true,
        scan,
      });
    const stillLooking: OnboardingImportScan[] = ["idle", "scanning", "found"];
    expect(stillLooking.map(offered)).toEqual([true, true, true]);
    expect(offered("empty")).toBe(false);
    expect(offered("failed")).toBe(false);
    const withImport = resolveOnboardingSteps({ offerImport: true });
    expect(withImport).toEqual(["agents", "import", "ready"]);
    expect(nextOnboardingStep(DEFAULT_STEPS, "import")).toBe("ready");
    expect(previousOnboardingStep(DEFAULT_STEPS, "import")).toBe("agents");
  });

  it("keeps the import step while agent detection is still running", () => {
    // A quick Continue during detection must not skip the user's projects.
    expect(
      resolveOnboardingImportOffer({
        detectionPending: true,
        importProviderConnected: false,
        scan: "scanning",
      }),
    ).toBe(true);
    expect(
      resolveOnboardingImportOffer({
        detectionPending: true,
        importProviderConnected: false,
        scan: "empty",
      }),
    ).toBe(false);
  });

  it("drops the import step once detection ends with neither import agent connected", () => {
    expect(
      resolveOnboardingImportOffer({
        detectionPending: false,
        importProviderConnected: false,
        scan: "found",
      }),
    ).toBe(false);
  });

  it("treats every step after the agents as a setup step", () => {
    expect(isOnboardingSetupStep("agents")).toBe(false);
    expect(isOnboardingSetupStep("import")).toBe(true);
    expect(isOnboardingSetupStep("ready")).toBe(true);
  });
});

describe("resolveOnboardingGate", () => {
  it("stays pending until projects and settings have loaded", () => {
    expect(resolveOnboardingGate({ ...GATE_BASE, threadsHydrated: false })).toBe("pending");
    expect(resolveOnboardingGate({ ...GATE_BASE, settingsSettled: false })).toBe("pending");
  });

  it("waits for the installation identity before offering first-run completion", () => {
    expect(resolveOnboardingGate({ ...GATE_BASE, installationKeyStatus: "pending" })).toBe(
      "pending",
    );
  });

  it("leaves the app usable after config failure and offers the tour after recovery", () => {
    expect(resolveOnboardingGate({ ...GATE_BASE, installationKeyStatus: "error" })).toBe("hidden");
    expect(resolveOnboardingGate(GATE_BASE)).toBe("show");
  });

  it("hides once any ordinary project exists", () => {
    expect(resolveOnboardingGate({ ...GATE_BASE, projectCount: 1 })).toBe("hidden");
  });

  it("hides when either completion marker is set", () => {
    expect(resolveOnboardingGate({ ...GATE_BASE, serverCompletedAt: COMPLETED_AT })).toBe("hidden");
    // A local marker covers a completion whose server write failed.
    expect(resolveOnboardingGate({ ...GATE_BASE, localCompletedAt: COMPLETED_AT })).toBe("hidden");
  });
});

describe("resolveLocalOnboardingCompletion", () => {
  it("only counts a marker recorded against the current installation", () => {
    const local = { completedAt: COMPLETED_AT, installationKey: "/home/a/.spacevibe/worktrees" };
    expect(resolveLocalOnboardingCompletion(local, "/home/a/.spacevibe/worktrees")).toBe(
      COMPLETED_AT,
    );
    expect(resolveLocalOnboardingCompletion(local, "/home/b/.spacevibe/worktrees")).toBeNull();
  });

  it("ignores a marker when either installation identity is unknown", () => {
    expect(
      resolveLocalOnboardingCompletion({ completedAt: COMPLETED_AT, installationKey: "/a" }, null),
    ).toBeNull();
    expect(
      resolveLocalOnboardingCompletion({ completedAt: COMPLETED_AT, installationKey: null }, "/a"),
    ).toBeNull();
  });
});

describe("resolveOnboardingCompletionToReconcile", () => {
  it("does not copy an unscoped completion onto a fresh installation", () => {
    const localCompletedAt = resolveLocalOnboardingCompletion(
      { completedAt: COMPLETED_AT, installationKey: null },
      "/new-installation/worktrees",
    );
    expect(
      resolveOnboardingCompletionToReconcile({ ...RECONCILE_BASE, localCompletedAt }),
    ).toBeNull();
    expect(resolveOnboardingGate({ ...GATE_BASE, localCompletedAt })).toBe("show");
  });

  it("does nothing before hydration, without readable settings, or once the server has a marker", () => {
    expect(
      resolveOnboardingCompletionToReconcile({
        ...RECONCILE_BASE,
        threadsHydrated: false,
        localCompletedAt: COMPLETED_AT,
      }),
    ).toBeNull();
    expect(
      resolveOnboardingCompletionToReconcile({
        ...RECONCILE_BASE,
        settingsAvailable: false,
        localCompletedAt: COMPLETED_AT,
      }),
    ).toBeNull();
    expect(
      resolveOnboardingCompletionToReconcile({
        ...RECONCILE_BASE,
        serverCompletedAt: COMPLETED_AT,
        localCompletedAt: COMPLETED_AT,
        projectCount: 3,
      }),
    ).toBeNull();
  });

  it("replays a local completion whose server write failed", () => {
    expect(
      resolveOnboardingCompletionToReconcile({ ...RECONCILE_BASE, localCompletedAt: COMPLETED_AT }),
    ).toBe(COMPLETED_AT);
  });

  it("exempts an installation that predates the tour", () => {
    expect(resolveOnboardingCompletionToReconcile({ ...RECONCILE_BASE, projectCount: 1 })).toBe(
      NOW,
    );
  });
});

describe("classifyProviderSetup", () => {
  it("treats a disabled provider as disabled regardless of detection", () => {
    expect(
      classifyProviderSetup({
        status: { available: true, authStatus: "authenticated" },
        disabled: true,
      }),
    ).toBe("disabled");
  });

  it("calls a provider not installed only when its CLI was not found", () => {
    expect(classifyProviderSetup({ status: null, disabled: false })).toBe("not-installed");
    expect(
      classifyProviderSetup({
        status: { available: false, installed: false, authStatus: "unknown" },
        disabled: false,
      }),
    ).toBe("not-installed");
  });

  it("tells an installed but unusable CLI apart from a missing one", () => {
    // A broken provider home, a failed health check, a timed-out probe: the CLI is there.
    expect(
      classifyProviderSetup({
        status: { available: false, authStatus: "unknown" },
        disabled: false,
      }),
    ).toBe("unavailable");
  });

  it("waits for an in-flight probe before calling a provider without status not installed", () => {
    expect(classifyProviderSetup({ status: null, disabled: false, detecting: true })).toBe(
      "detecting",
    );
    expect(
      classifyProviderSetup({
        status: { available: false, installed: false, authStatus: "unknown" },
        disabled: false,
        detecting: true,
      }),
    ).toBe("not-installed");
    expect(classifyProviderSetup({ status: null, disabled: true, detecting: true })).toBe(
      "disabled",
    );
  });

  it("keeps a missing provider unknown if detection fails", () => {
    expect(classifyProviderSetup({ status: null, disabled: false, detectionFailed: true })).toBe(
      "check-failed",
    );
    expect(
      classifyProviderSetup({
        status: { available: false, installed: false, authStatus: "unknown" },
        disabled: false,
        detectionFailed: true,
      }),
    ).toBe("not-installed");
  });

  it("only asks for sign-in when auth is known to be missing", () => {
    expect(
      classifyProviderSetup({
        status: { available: true, authStatus: "unauthenticated" },
        disabled: false,
      }),
    ).toBe("needs-sign-in");
    expect(
      classifyProviderSetup({
        status: { available: true, authStatus: "unknown" },
        disabled: false,
      }),
    ).toBe("connected");
    expect(
      classifyProviderSetup({
        status: { available: true, authStatus: "authenticated" },
        disabled: false,
      }),
    ).toBe("connected");
  });
});

const summaryFor = (state: "detecting" | "check-failed" | "connected") =>
  describeOnboardingAgentSummary(summarizeProviderSetup([{ provider: "codex", state }]));

describe("summarizeProviderSetup", () => {
  it("counts each state and excludes disabled providers from enabled", () => {
    expect(
      summarizeProviderSetup([
        { provider: "codex", state: "connected" },
        { provider: "claudeAgent", state: "needs-sign-in" },
        { provider: "cursor", state: "not-installed" },
        { provider: "opencode", state: "detecting" },
        { provider: "grok", state: "check-failed" },
        { provider: "pi", state: "disabled" },
      ]),
    ).toEqual({
      enabled: 5,
      connected: 1,
      needsSignIn: 1,
      notInstalled: 1,
      unavailable: 0,
      detecting: 1,
      checkFailed: 1,
    });
  });

  it("keeps the final welcome summary truthful until detection succeeds", () => {
    expect(summaryFor("detecting")).toBe("Checking agents…");
    expect(summaryFor("check-failed")).toBe("Could not check all agents");
    expect(summaryFor("connected")).toBe("1 agent connected");
  });
});

describe("toggleSelection", () => {
  it("adds and removes without mutating the input", () => {
    const initial: ReadonlySet<string> = new Set(["a"]);
    const added = toggleSelection(initial, "b");
    expect([...added]).toEqual(["a", "b"]);
    expect([...initial]).toEqual(["a"]);
    expect([...toggleSelection(added, "a")]).toEqual(["b"]);
  });
});
