import "../index.css";

import type { ProviderKind, ServerProviderStatus } from "@spacevibe/contracts";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { page } from "vitest/browser";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { render } from "vitest-browser-react";

import { ProvidersStep } from "../onboarding/steps/ProvidersStep";
import { useProviderDetection } from "../onboarding/useProviderDetection";
import { useProviderSetup } from "../onboarding/useProviderSetup";

const mocks = vi.hoisted(() => ({
  getConfig: vi.fn(),
  refreshProviders: vi.fn(),
  updateSettingsAndWait: vi.fn(),
  settings: { disabledProviders: [] as ProviderKind[] },
}));
vi.mock("../nativeApi", () => {
  const api = {
    server: { getConfig: mocks.getConfig, refreshProviders: mocks.refreshProviders },
  };
  return { ensureNativeApi: () => api, readNativeApi: () => api };
});
vi.mock("../appSettings", async (importOriginal) => {
  const appSettings = {
    settings: mocks.settings,
    updateSettingsAndWait: mocks.updateSettingsAndWait,
  };
  return {
    ...(await importOriginal<typeof import("../appSettings")>()),
    useAppSettings: () => appSettings,
    getCustomBinaryPathForProvider: () => null,
  };
});

const codexStatus: ServerProviderStatus = {
  provider: "codex",
  instanceId: "codex",
  driver: "codex",
  status: "ready",
  available: true,
  authStatus: "authenticated",
  checkedAt: "2026-09-23T13:33:18.154Z",
};

const clients: QueryClient[] = [];
beforeEach(() => {
  mocks.getConfig.mockReset().mockResolvedValue({ providers: [] });
  mocks.refreshProviders.mockReset();
  mocks.settings.disabledProviders = [];
  mocks.updateSettingsAndWait.mockReset().mockResolvedValue(undefined);
});
afterEach(() => {
  for (const client of clients.splice(0)) client.clear();
});

function ProvidersStepWithDetection() {
  const detection = useProviderDetection();
  const setup = useProviderSetup(detection);
  return (
    <ProvidersStep
      detection={detection}
      setup={setup}
      onSignIn={vi.fn()}
      signingIn={false}
      onOpenSettings={vi.fn()}
      onEngaged={vi.fn()}
    />
  );
}

async function renderStep() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  clients.push(client);
  return render(
    <QueryClientProvider client={client}>
      <ProvidersStepWithDetection />
    </QueryClientProvider>,
  );
}

const claudeSignedOut: ServerProviderStatus = {
  ...codexStatus,
  provider: "claudeAgent",
  instanceId: "claudeAgent",
  driver: "claudeAgent",
  authStatus: "unauthenticated",
};

it("does not report agents as not installed while the first probe is running", async () => {
  const pendingRefreshes: Array<(result: { providers: ServerProviderStatus[] }) => void> = [];
  mocks.refreshProviders.mockImplementation(
    () => new Promise((resolve) => pendingRefreshes.push(resolve)),
  );
  await renderStep();

  await expect.element(page.getByText("Codex", { exact: true })).toBeVisible();
  expect(page.getByText(/Not installed/).elements()).toHaveLength(0);
  expect(page.getByText(/Install .* to start/).elements()).toHaveLength(0);

  for (const resolve of pendingRefreshes) resolve({ providers: [codexStatus] });

  await expect.element(page.getByRole("img", { name: "Connected" })).toBeVisible();
  await expect.element(page.getByText(/^Not installed · Claude, /)).toBeVisible();
});

it("leaves missing agents unknown after a timeout and recovers on Check again", async () => {
  const pendingRefreshes: Array<(error: Error) => void> = [];
  mocks.refreshProviders.mockImplementation(
    () => new Promise((_resolve, reject) => pendingRefreshes.push(reject)),
  );
  await renderStep();
  await expect.element(page.getByText("Codex", { exact: true })).toBeVisible();

  for (const reject of pendingRefreshes) reject(new Error("WebSocket RPC timed out"));

  await expect.element(page.getByText("Not checked").first()).toBeVisible();
  expect(page.getByText("Not checked").elements()).toHaveLength(10);
  expect(page.getByText(/Not installed/).elements()).toHaveLength(0);

  mocks.refreshProviders.mockResolvedValue({ providers: [codexStatus] });
  await page.getByRole("button", { name: "Check again" }).first().click();
  await expect.element(page.getByRole("img", { name: "Connected" })).toBeVisible();
  await expect.element(page.getByText(/^Not installed · /)).toBeVisible();
});

it("gives each agent one action and no switches", async () => {
  const providers = [codexStatus, claudeSignedOut];
  mocks.getConfig.mockResolvedValue({ providers });
  mocks.refreshProviders.mockResolvedValue({ providers });
  await renderStep();

  await expect.element(page.getByRole("img", { name: "Connected" })).toBeVisible();
  await expect.element(page.getByRole("button", { name: "Sign in", exact: true })).toBeVisible();
  expect(page.getByRole("switch").elements()).toHaveLength(0);

  // Missing agents fold into one line until asked for.
  const show = page.getByRole("button", { name: "Show" });
  await expect.element(show).toHaveAttribute("aria-expanded", "false");
  await show.click();
  await expect.element(page.getByRole("button", { name: "Hide" })).toBeVisible();
  await expect.element(page.getByRole("link", { name: "Set up" }).first()).toBeVisible();
  expect(page.getByRole("link", { name: "Set up" }).elements()).toHaveLength(8);
  expect(mocks.updateSettingsAndWait).not.toHaveBeenCalled();
});

it("shows an agent turned off in Settings as Off", async () => {
  mocks.settings.disabledProviders = ["codex"];
  const providers = [{ ...codexStatus, enabled: false, available: false }, claudeSignedOut];
  mocks.getConfig.mockResolvedValue({ providers });
  mocks.refreshProviders.mockResolvedValue({ providers });
  await renderStep();

  await expect.element(page.getByText("Off", { exact: true })).toBeVisible();
  expect(page.getByRole("switch").elements()).toHaveLength(0);
});

it("suggests one agent to set up when nothing is installed", async () => {
  mocks.refreshProviders.mockResolvedValue({ providers: [] });
  await renderStep();

  const setUpClaude = page.getByRole("link", { name: "Set up Claude" });
  await expect.element(setUpClaude).toBeVisible();
  await expect.element(page.getByText(/^Other agents · Codex, /)).toBeVisible();
  expect(page.getByRole("link", { name: "Set up", exact: true }).elements()).toHaveLength(0);
});
