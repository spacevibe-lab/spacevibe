import "../../../index.css";

import { type ServerProviderStatus } from "@spacevibe/contracts";
import { PROVIDER_DESCRIPTORS } from "@spacevibe/shared/providerMetadata";
import { arrayMove } from "@dnd-kit/sortable";
import { page } from "vitest/browser";
import { beforeEach, expect, it, vi } from "vitest";
import { render } from "vitest-browser-react";
import { useState } from "react";

const harness = vi.hoisted(() => ({
  statuses: [] as ServerProviderStatus[],
  reconciled: true,
  refresh: vi.fn(),
  invalidate: vi.fn(async () => {}),
}));

vi.mock("@tanstack/react-query", async (importOriginal) => {
  const queryClient = { invalidateQueries: harness.invalidate };
  return {
    ...(await importOriginal<typeof import("@tanstack/react-query")>()),
    useQueryClient: () => queryClient,
    useQuery: (options: { queryKey?: readonly unknown[] } | undefined) =>
      options?.queryKey?.[0] === "usage"
        ? { data: [], isPending: false }
        : { data: { providers: harness.statuses, cwd: "/tmp" }, isPending: false },
  };
});
vi.mock("~/lib/serverReactQuery", async (importOriginal) => ({
  ...(await importOriginal<typeof import("~/lib/serverReactQuery")>()),
  serverConfigQueryOptions: () => ({}),
  serverSettingsQueryOptions: () => ({}),
  serverAllProviderUsageQueryOptions: () => ({ queryKey: ["usage"] }),
  hasReconciledServerProviderStatuses: () => harness.reconciled,
  serverQueryKeys: { config: () => ["config"], settings: () => ["settings"] },
}));
vi.mock("~/hooks/useProviderStatusesForLocalConfig", () => ({
  useProviderStatusesForLocalConfig: () => harness.statuses,
}));
vi.mock("~/hooks/useProviderStatusRefresh", () => ({
  useRefreshProviderStatusesNow: () => harness.refresh,
}));

import { AppSettingsSchema, type AppSettings } from "~/appSettings";
import { ProvidersSettingsPanel } from "./ProvidersSettingsPanel";

const defaults = AppSettingsSchema.makeUnsafe({});

async function renderPage(overrides: Partial<Parameters<typeof ProvidersSettingsPanel>[0]> = {}) {
  const props = {
    defaults,
    settings: { ...defaults, disabledProviders: ["grok" as const] },
    updateSettings: vi.fn(),
    updateSettingsAndWait: vi.fn(async () => {}),
    active: true,
    resetEpoch: 0,
    onOpenAccount: vi.fn(),
    ...overrides,
  };
  return { props, result: await render(<ProvidersSettingsPanel {...props} />) };
}

beforeEach(() => {
  harness.reconciled = true;
  harness.refresh.mockReset();
  harness.statuses = PROVIDER_DESCRIPTORS.map(({ kind }) => ({
    provider: kind,
    instanceId: kind,
    driver: kind,
    status: kind === "opencode" ? "error" : "ready",
    available: kind !== "opencode",
    authStatus: kind === "claudeAgent" ? "unauthenticated" : "authenticated",
    version: "1.2.3",
    checkedAt: "2026-12-16T00:00:00.000Z",
    ...(kind === "opencode"
      ? { message: "OpenCode CLI (`opencode`) is not installed or not on PATH." }
      : {}),
  })) as ServerProviderStatus[];
});

function card(provider: string) {
  return page.getByRole("button", { name: `More options for ${provider}`, exact: true });
}

function details(provider: string) {
  return page.getByRole("button", { name: `Show ${provider} details`, exact: true });
}

/** Settings held in state, so a test sees what the page does with its own writes. */
function StatefulPanel(props: {
  initial: AppSettings;
  onChange?: (settings: AppSettings) => void;
}) {
  const [settings, setSettings] = useState<AppSettings>(props.initial);
  props.onChange?.(settings);
  const updateSettings = (patch: Partial<AppSettings>) =>
    setSettings((current) => ({ ...current, ...patch }));
  return (
    <ProvidersSettingsPanel
      defaults={defaults}
      settings={settings}
      updateSettings={updateSettings}
      updateSettingsAndWait={async (patch) => updateSettings(patch)}
      active
      resetEpoch={0}
      onOpenAccount={vi.fn()}
    />
  );
}

it("draws a card per installed agent and folds Off and Not installed away", async () => {
  await renderPage();
  await expect.element(page.getByText("Your agents")).toBeVisible();
  const codex = document.getElementById("accounts-codex")!;
  expect(codex.textContent).toContain("Connected · v1.2.3");
  // A lone account that is not signed in puts Sign in on the card.
  const claude = document.getElementById("accounts-claudeagent")!;
  expect(claude.textContent).toContain("Not signed in · v1.2.3");
  expect(claude.querySelector('[aria-label^="Sign in to"]')).not.toBeNull();
  // OpenCode's CLI is missing and Grok is off: neither is a card in the list.
  await expect.element(card("OpenCode")).not.toBeInTheDocument();
  await expect.element(card("Grok")).not.toBeInTheDocument();
  await expect.element(page.getByRole("button", { name: "Off (1)" })).toBeVisible();
  await page.getByRole("button", { name: "Not installed (1)" }).click();
  await expect.element(card("OpenCode")).toBeVisible();
});

it("turns an agent off from its menu and back on from Off", async () => {
  const { props } = await renderPage();
  await card("Codex").click();
  await page.getByRole("menuitem", { name: "Turn off" }).click();
  expect(props.updateSettingsAndWait).toHaveBeenCalledWith({
    disabledProviders: ["grok", "codex"],
  });
  await page.getByRole("button", { name: "Off (1)" }).click();
  await page.getByRole("button", { name: "Turn on Grok" }).click();
  expect(props.updateSettingsAndWait).toHaveBeenLastCalledWith({ disabledProviders: [] });
});

it("moves an agent among the cards and hides it from the picker from its menu", async () => {
  const { props } = await renderPage();
  const installed = defaults.providerOrder.filter(
    (provider) => provider !== "grok" && provider !== "opencode",
  );
  const first = installed[0]!;
  const firstTitle = PROVIDER_DESCRIPTORS.find((entry) => entry.kind === first)!.displayName;
  await card(firstTitle).click();
  await expect.element(page.getByRole("menuitem", { name: "Move up" })).toBeDisabled();
  await page.getByRole("menuitem", { name: "Move down" }).click();
  expect(props.updateSettings).toHaveBeenCalledWith({
    providerOrder: arrayMove(
      [...defaults.providerOrder],
      defaults.providerOrder.indexOf(first),
      defaults.providerOrder.indexOf(installed[1]!),
    ),
  });
  await card("Codex").click();
  await page.getByRole("menuitemcheckbox", { name: "Show in model picker" }).click();
  expect(props.updateSettings).toHaveBeenLastCalledWith({ hiddenProviders: ["codex"] });
});

it("resets the agents list from Agent CLIs only when it differs from the defaults", async () => {
  const { props, result } = await renderPage({ settings: { ...defaults } });
  const reset = page.getByRole("button", { name: "Reset", exact: true });
  await expect.element(reset).toBeDisabled();
  await result.rerender(
    <ProvidersSettingsPanel {...props} settings={{ ...defaults, hiddenProviders: ["codex"] }} />,
  );
  await expect.element(reset).toBeEnabled();
  await reset.click();
  expect(props.updateSettings).toHaveBeenCalledWith(
    expect.objectContaining({ hiddenProviders: defaults.hiddenProviders }),
  );
});

it("opens the fold that holds a linked agent and keeps a lone account reachable", async () => {
  const { props } = await renderPage({ providerTarget: "opencode" });
  // OpenCode's CLI is missing, so `?provider=opencode` opens Not installed on its card.
  await expect.element(card("OpenCode")).toBeVisible();
  // Claude's only account has nothing to show yet; its menu still opens the account.
  await card("Claude").click();
  await page.getByRole("menuitem", { name: "Open Claude" }).click();
  expect(props.onOpenAccount).toHaveBeenCalledWith("claudeAgent");
  expect(document.getElementById("setting-account-claudeagent")).not.toBeNull();
});

it.each([
  { name: "default", confirm: true, expanded: "false" },
  { name: "opt-out", confirm: false, expanded: "true" },
])("opens Claude's details for the $name cold-cache preference", async ({ confirm, expanded }) => {
  await renderPage({
    settings: { ...defaults, disabledProviders: ["grok"], claudeConfirmColdCacheResume: confirm },
  });
  await expect.element(details("Claude")).toHaveAttribute("aria-expanded", expanded);
});

it("saves the CPU priority opt-out", async () => {
  const { props } = await renderPage();
  const control = page.getByRole("switch", { name: "Keep SpaceVibe responsive" });
  await expect.element(control).toBeChecked();
  await control.click();
  expect(props.updateSettings).toHaveBeenCalledWith({ lowerProviderProcessPriority: false });
});

it("tells a missing CLI apart and keeps every agent's setup guide one click away", async () => {
  await renderPage();
  expect(document.getElementById("accounts-codex")!.textContent).toContain("Connected");
  await page.getByRole("button", { name: "Not installed (1)" }).click();
  const opencode = document.getElementById("accounts-opencode")!;
  expect(opencode.textContent).toContain("Unavailable");
  // The server's diagnosis and the setup guide sit in the agent's details.
  await details("OpenCode").click();
  await expect.element(page.getByText("not installed or not on PATH")).toBeVisible();
  const guide = page.getByRole("link", { name: "OpenCode setup guide", exact: true });
  await expect.element(guide).toBeVisible();
  const descriptor = PROVIDER_DESCRIPTORS.find((entry) => entry.kind === "opencode")!;
  expect(guide.element().getAttribute("href")).toBe(descriptor.setupDocsHref);
  // An agent that is off keeps its guide in the Off fold.
  await page.getByRole("button", { name: "Off (1)" }).click();
  await expect
    .element(page.getByRole("link", { name: "Grok setup guide", exact: true }))
    .toBeVisible();
});

it("reports Claude as connected when only a secondary account is ready", async () => {
  harness.statuses = [
    ...harness.statuses.filter((status) => status.provider !== "claudeAgent"),
    {
      provider: "claudeAgent",
      driver: "claudeAgent",
      instanceId: "claudeAgent",
      enabled: false,
      available: false,
      authStatus: "unknown",
      status: "warning",
      checkedAt: "2026-12-16T00:00:00.000Z",
    },
    {
      provider: "claudeAgent",
      driver: "claudeAgent",
      instanceId: "work_claude",
      enabled: true,
      available: true,
      authStatus: "authenticated",
      status: "ready",
      checkedAt: "2026-12-16T00:00:00.000Z",
    },
  ] as ServerProviderStatus[];
  await renderPage({
    providerTarget: "claudeAgent",
    settings: {
      ...defaults,
      disabledProviders: ["grok"],
      providerInstances: {
        claudeAgent: { driver: "claudeAgent", displayName: "Privat", enabled: false },
        work_claude: { driver: "claudeAgent", displayName: "Work", enabled: true },
      },
    },
  });
  expect(document.getElementById("accounts-claudeagent")!.textContent).toContain("Connected");
  await card("Claude").click();
  await expect
    .element(page.getByRole("menuitemcheckbox", { name: "Show in model picker" }))
    .toBeChecked();
});

it("brings an agent back with its picker choice and CLI fields after turning it on", async () => {
  await render(
    <StatefulPanel
      initial={{ ...defaults, codexBinaryPath: "/custom/codex", hiddenProviders: ["codex"] }}
    />,
  );
  await card("Codex").click();
  await page.getByRole("menuitem", { name: "Turn off" }).click();
  await expect.element(card("Codex")).not.toBeInTheDocument();
  await page.getByRole("button", { name: /^Off \(/u }).click();
  await page.getByRole("button", { name: "Turn on Codex" }).click();
  await expect.element(card("Codex")).toBeVisible();
  // Its details stay open as they were, with the provider-wide binary path inside.
  await expect.element(details("Codex")).toHaveAttribute("aria-expanded", "true");
  await expect
    .element(page.getByRole("textbox", { name: /^Codex binary path/u }))
    .toHaveValue("/custom/codex");
  await card("Codex").click();
  await expect
    .element(page.getByRole("menuitemcheckbox", { name: "Show in model picker" }))
    .not.toBeChecked();
});

it("lets the user turn an agent back on after every one is off", async () => {
  await renderPage({ settings: { ...defaults, disabledProviders: [...defaults.providerOrder] } });
  await expect
    .element(page.getByText("No agents are on. Open Off below to turn one on."))
    .toBeVisible();
  expect(page.getByRole("button", { name: /^More options for /u }).elements()).toHaveLength(0);
  await page.getByRole("button", { name: /^Off \(/u }).click();
  await expect.element(page.getByRole("button", { name: "Turn on Codex" })).toBeVisible();
});

it("says Checking setup, not Connected, before provider statuses reconcile", async () => {
  harness.reconciled = false;
  await renderPage();
  const codex = document.getElementById("accounts-codex")!;
  expect(codex.textContent).toContain("Checking setup");
  expect(codex.textContent).not.toContain("Connected");
});

it("rechecks setup on demand and ignores a second press while it runs", async () => {
  let finish!: () => void;
  harness.refresh.mockImplementation(
    () =>
      new Promise<void>((resolve) => {
        finish = resolve;
      }),
  );
  await renderPage();
  await page.getByRole("button", { name: "Refresh status", exact: true }).click();
  expect(harness.refresh).toHaveBeenCalledOnce();
  await expect
    .element(page.getByRole("button", { name: "Checking setup", exact: true }))
    .toBeDisabled();
  finish();
  await expect
    .element(page.getByRole("button", { name: "Refresh status", exact: true }))
    .toBeEnabled();
});

it("resets the agents list, enablement included, without touching accounts", async () => {
  let latest!: AppSettings;
  await render(
    <StatefulPanel
      initial={{
        ...defaults,
        disabledProviders: ["grok"],
        hiddenProviders: ["codex"],
        codexBinaryPath: "/custom/codex",
        codexHomePath: "~/.codex-personal",
        selectedCodexAccountId: "work",
        codexAccounts: [{ id: "work", label: "Work", homePath: "", shadowHomePath: "" }],
        providerInstances: {
          codex_team: { driver: "codex", displayName: "Team", enabled: true, config: {} },
        },
      }}
      onChange={(settings) => {
        latest = settings;
      }}
    />,
  );
  await page.getByRole("button", { name: "Reset", exact: true }).click();

  await expect.poll(() => latest.hiddenProviders).toEqual(defaults.hiddenProviders);
  expect(latest.disabledProviders).toEqual(defaults.disabledProviders);
  expect(latest.providerOrder).toEqual(defaults.providerOrder);
  expect(latest.codexBinaryPath).toBe(defaults.codexBinaryPath);
  // Accounts belong to the Accounts page and survive the Agents reset.
  expect(latest.providerInstances).toEqual({
    codex_team: { driver: "codex", displayName: "Team", enabled: true, config: {} },
  });
  expect(latest.codexAccounts).toEqual([
    { id: "work", label: "Work", homePath: "", shadowHomePath: "" },
  ]);
  expect(latest.selectedCodexAccountId).toBe("work");
  expect(latest.codexHomePath).toBe("~/.codex-personal");
  // Nothing the Agents list resets is left, so Reset turns off.
  await expect.element(page.getByRole("button", { name: "Reset", exact: true })).toBeDisabled();
});

it("keeps Reset off for account-only changes", async () => {
  await renderPage({
    settings: {
      ...defaults,
      codexHomePath: "~/.codex-personal",
      providerInstances: {
        codex_team: { driver: "codex", displayName: "Team", enabled: true, config: {} },
      },
    },
  });
  await expect.element(page.getByRole("button", { name: "Refresh status" })).toBeVisible();
  await expect.element(page.getByRole("button", { name: "Reset", exact: true })).toBeDisabled();
});
