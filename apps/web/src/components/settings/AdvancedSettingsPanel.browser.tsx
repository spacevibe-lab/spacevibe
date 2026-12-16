// FILE: AdvancedSettingsPanel.browser.tsx
// Purpose: Browser characterization for advanced-settings ownership and disclosure behavior.
// Layer: Browser UI test

import "../../index.css";

import { page } from "vitest/browser";
import { afterEach, describe, expect, it, vi } from "vitest";
import { render } from "vitest-browser-react";

const harness = vi.hoisted(() => ({
  config: {
    keybindingsConfigPath: "/tmp/keybindings.json",
    availableEditors: [],
  },
  auth: { authenticated: true, role: "client" },
  threadShells: [] as unknown[],
  allThreadsMessageless: false,
  projects: [{ id: "project-1" }],
  threadsHydrated: true,
  syncServerReadModel: vi.fn(),
  navigate: vi.fn((_options: { to: string }) => Promise.resolve()),
}));

vi.mock("@tanstack/react-router", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@tanstack/react-router")>()),
  useNavigate: () => harness.navigate,
}));

vi.mock("@tanstack/react-query", () => ({
  useQuery: (options: { queryKey: readonly string[] }) => ({
    data: options.queryKey[0] === "config" ? harness.config : harness.auth,
  }),
}));

vi.mock("~/lib/serverReactQuery", () => ({
  serverConfigQueryOptions: () => ({ queryKey: ["config"] }),
  serverAuthSessionQueryOptions: () => ({ queryKey: ["auth"] }),
}));

vi.mock("~/storeSelectors", () => ({
  createThreadShellsSelector: () => () => harness.threadShells,
  createAllThreadsMessagelessSelector: () => () => harness.allThreadsMessageless,
}));

vi.mock("~/store", () => ({
  useStore: (selector: (store: Record<string, unknown>) => unknown) =>
    selector({
      projects: harness.projects,
      threadsHydrated: harness.threadsHydrated,
      syncServerReadModel: harness.syncServerReadModel,
    }),
}));

import { APP_VERSION } from "~/branding";
import { useFeatureTourStore } from "~/featureTour/store";
import {
  AboutSettingsSection,
  AdvancedSettingsPanel,
  AppTourSettingsRow,
} from "./AdvancedSettingsPanel";

describe("AdvancedSettingsPanel", () => {
  afterEach(() => {
    document.body.innerHTML = "";
    harness.auth = { authenticated: true, role: "client" };
    harness.threadShells = [];
    harness.allThreadsMessageless = false;
  });

  it("draws the page's Repair group only where a repair applies", async () => {
    harness.auth = { authenticated: false, role: "client" };
    harness.threadShells = [{ id: "thread-1" }];
    const mounted = await render(<AdvancedSettingsPanel active resetEpoch={0} layout="page" />);
    expect(mounted.container.childElementCount).toBe(0);
    await mounted.unmount();

    harness.auth = { authenticated: true, role: "client" };
    await render(<AdvancedSettingsPanel active resetEpoch={0} layout="page" />);
    const headings = [...document.querySelectorAll("h2")].map((h) => h.textContent);
    expect(headings).toEqual(["Repair"]);
    expect(document.getElementById("setting-this-browser")).not.toBeNull();
    expect(document.getElementById("setting-recovery-tools")).toBeNull();
  });

  it("owns recovery eligibility and shared disclosure motion", async () => {
    await render(<AdvancedSettingsPanel active resetEpoch={0} />);

    const repairButton = page.getByRole("button", { name: "Repair state" });
    expect((repairButton.element() as HTMLButtonElement).disabled).toBe(false);
    expect(document.body.textContent).toContain("Authenticated as client.");

    const disclosureButton = page.getByRole("button", { name: "What this does" });
    expect(disclosureButton.element().getAttribute("aria-expanded")).toBe("false");
    const disclosureShell = disclosureButton.element().parentElement?.querySelector("div[inert]");
    expect(disclosureShell?.className).toContain("duration-220");
    await disclosureButton.click();
    await vi.waitFor(() =>
      expect(disclosureButton.element().getAttribute("aria-expanded")).toBe("true"),
    );

    // Version and the app tour live on About and General.
    expect(page.getByRole("button", { name: "Replay tour" }).elements()).toHaveLength(0);
  });

  it("renders the application version in the About section", async () => {
    await render(<AboutSettingsSection />);

    expect(document.body.textContent).toContain(APP_VERSION);
  });

  it("replays the app tour from the workspace, where its controls are on screen", async () => {
    useFeatureTourStore.getState().close();
    await render(<AppTourSettingsRow />);

    await page.getByRole("button", { name: "Replay tour" }).click();

    expect(harness.navigate).toHaveBeenCalledWith({ to: "/" });
    await vi.waitFor(() => expect(useFeatureTourStore.getState().replay).toBe(true));
    useFeatureTourStore.getState().close();
  });
});
