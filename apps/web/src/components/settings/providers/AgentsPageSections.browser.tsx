import "../../../index.css";

import { type ServerProviderStatus } from "@spacevibe/contracts";
import { PROVIDER_DESCRIPTORS } from "@spacevibe/shared/providerMetadata";
import { arrayMove } from "@dnd-kit/sortable";
import { page } from "vitest/browser";
import { beforeEach, expect, it, vi } from "vitest";
import { render } from "vitest-browser-react";

const harness = vi.hoisted(() => ({
  statuses: [] as ServerProviderStatus[],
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
  hasReconciledServerProviderStatuses: () => true,
  serverQueryKeys: { config: () => ["config"], settings: () => ["settings"] },
}));
vi.mock("~/hooks/useProviderStatusesForLocalConfig", () => ({
  useProviderStatusesForLocalConfig: () => harness.statuses,
}));
vi.mock("~/hooks/useProviderStatusRefresh", () => ({
  useRefreshProviderStatusesNow: () => harness.refresh,
}));

import { AppSettingsSchema } from "~/appSettings";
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
    onManageAccounts: vi.fn(),
    onOpenAccount: vi.fn(),
    layout: "page" as const,
    ...overrides,
  };
  return { props, result: await render(<ProvidersSettingsPanel {...props} />) };
}

beforeEach(() => {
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
  })) as ServerProviderStatus[];
});

function card(provider: string) {
  return page.getByRole("button", { name: `More options for ${provider}`, exact: true });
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
