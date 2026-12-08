import "../index.css";

import { DEFAULT_SERVER_SETTINGS_VIEW, type DesktopUpdateState } from "@spacevibe/contracts";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useState } from "react";
import { page, userEvent } from "vitest/browser";
import { afterEach, describe, expect, it, vi } from "vitest";
import { render } from "vitest-browser-react";

const settings = vi.hoisted(() => ({
  codexHomePath: "",
  railUsageProviders: ["codex", "claudeAgent"],
  railUsageWindow: "both",
}));
vi.mock("~/appSettings", async (importOriginal) => ({
  ...(await importOriginal<typeof import("~/appSettings")>()),
  useAppSettings: () => ({ settings }),
}));

import { buildRailItemOrder, RAIL_ORDERABLE_ITEM_IDS } from "~/appRail.logic";
import { getAppTypographyScale } from "~/lib/appTypography";
import { CircleQuestionIcon } from "~/lib/icons";
import { serverQueryKeys } from "~/lib/serverReactQuery";
import { resolveTasksSurfaceSlot } from "~/sidebarNavOrdering";
import {
  AppRailFooter,
  AppRailNav,
  appRailButtonClassName,
  railItemGlyphs,
  RAIL_MORE_GLYPHS,
  type AppRailItem,
} from "./AppRail";
import { AppRailThemeToggle } from "./AppRailThemeToggle";
import { AppRailUsage } from "./AppRailUsage";
import { DesktopUpdateRailButton } from "./DesktopUpdateRailButton";
import { SidebarIconButton } from "./SidebarIconButton";

const initial: DesktopUpdateState = {
  enabled: true,
  status: "downloading",
  currentVersion: "0.9.2",
  hostArch: "arm64",
  appArch: "arm64",
  runningUnderArm64Translation: false,
  availableVersion: "0.9.3",
  downloadedVersion: null,
  downloadPercent: 100,
  checkedAt: null,
  message: null,
  errorContext: null,
  canRetry: false,
  installFailureCount: 0,
  flavor: "production",
  releaseUrl: null,
};

// The narrowest the thread sidebar resizes to (THREAD_SIDEBAR_MIN_WIDTH in routes/_chat.tsx).
const SIDEBAR_MIN_WIDTH_PX = 13 * 16;

const previousFont = document.documentElement.style.getPropertyValue("--app-font-size-ui-2xs");
afterEach(() => {
  if (previousFont)
    document.documentElement.style.setProperty("--app-font-size-ui-2xs", previousFont);
  else document.documentElement.style.removeProperty("--app-font-size-ui-2xs");
});

function item(id: Parameters<typeof railItemGlyphs>[0]): AppRailItem {
  return {
    id,
    glyphs: railItemGlyphs(id),
    label: id === "settings" ? "Settings" : id === "home" ? "Home" : id,
    badge: null,
    active: false,
    onSelect: vi.fn(),
  };
}

function RailFixture({
  flavor,
  extraShortcuts = 0,
}: {
  flavor: "production" | "beta";
  extraShortcuts?: number;
}) {
  const [showUpdate, setShowUpdate] = useState(false);
  const [client] = useState(() => {
    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false, enabled: false } },
    });
    queryClient.setQueryData(serverQueryKeys.settings(), DEFAULT_SERVER_SETTINGS_VIEW);
    queryClient.setQueryData(
      serverQueryKeys.scopedProviderUsage("other"),
      ["codex", "claudeAgent"].map((provider) => ({
        provider,
        updatedAt: new Date().toISOString(),
        source: "fixture",
        status: "ok",
        usageLines: [],
        limits: [
          { window: "5h", usedPercent: 25 },
          { window: "Weekly", usedPercent: 40 },
        ],
      })),
    );
    return queryClient;
  });
  const ids = buildRailItemOrder({
    order: resolveTasksSurfaceSlot([...RAIL_ORDERABLE_ITEM_IDS], flavor === "beta"),
    hidden: new Set(),
    activeItem: "home",
    studioAvailable: flavor === "beta",
    inboxAvailable: flavor === "beta",
  });
  // Stable has two fewer fixed destinations. Three Stable shortcuts and one
  // Beta shortcut exercise the same nearly-full real nav row before an update.
  const shortcutCount = (flavor === "beta" ? 1 : 3) + extraShortcuts;
  return (
    <QueryClientProvider client={client}>
      <div
        data-testid="sidebar"
        style={{
          position: "fixed",
          top: 44,
          bottom: 0,
          left: 0,
          width: SIDEBAR_MIN_WIDTH_PX,
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
        }}
      >
        <AppRailNav
          items={ids.map(item)}
          shortcuts={Array.from({ length: shortcutCount }, (_, index) => ({
            ...item("spaces"),
            id: `space:${index}`,
            label: `Space ${index + 1}`,
          }))}
          moreSlot={
            <SidebarIconButton
              icon={RAIL_MORE_GLYPHS.idle}
              label="More"
              size="lg"
              className={appRailButtonClassName(false)}
            />
          }
        />
        <AppRailFooter items={[item("settings")]}>
          <AppRailUsage onOpenUsageSettings={vi.fn()} />
          <AppRailThemeToggle />
          <SidebarIconButton
            icon={CircleQuestionIcon}
            label="Help"
            className={appRailButtonClassName(false)}
          />
          {showUpdate ? (
            <DesktopUpdateRailButton
              state={{ ...initial, flavor }}
              installing={false}
              onClick={vi.fn()}
            />
          ) : null}
        </AppRailFooter>
      </div>
      <button onClick={() => setShowUpdate(true)} style={{ position: "fixed", left: 300 }}>
        Offer update
      </button>
    </QueryClientProvider>
  );
}

describe("desktop update rail control", () => {
  it.each(["production", "beta"] as const)(
    "keeps every row control visible inside the narrowest sidebar when an update arrives (%s)",
    async (flavor) => {
      await page.viewport(1280, 620);
      document.documentElement.style.setProperty(
        "--app-font-size-ui-2xs",
        `${getAppTypographyScale(18).ui2XsPx}px`,
      );
      const screen = await render(<RailFixture flavor={flavor} />);
      try {
        await expect.element(page.getByRole("button", { name: /^Codex usage:/ })).toBeVisible();
        await expect.element(page.getByRole("button", { name: /^Claude usage:/ })).toBeVisible();
        const sidebar = page.getByTestId("sidebar").element().getBoundingClientRect();
        const settingsButton = page
          .getByRole("button", { name: "Settings", exact: true })
          .element();
        const before = settingsButton.getBoundingClientRect();
        expect(before.bottom).toBeLessThanOrEqual(620);
        expect(before.right).toBeLessThanOrEqual(sidebar.right);
        await page.getByRole("button", { name: "Offer update", exact: true }).click();
        const after = settingsButton.getBoundingClientRect();
        console.info("minimum sidebar width", { flavor, before, after });
        // Settings is pinned: the update button joins the wrapping group, not Settings' slot.
        expect(after.left).toBe(before.left);
        expect(after.bottom).toBeLessThanOrEqual(620);
        // Every control is on screen inside the sidebar without scrolling or focus: the rows
        // wrap instead of hiding what does not fit.
        const visibleInSidebar = (name: string | RegExp) => {
          const button = page
            .getByRole("button", { name, exact: typeof name === "string" })
            .element();
          const rect = button.getBoundingClientRect();
          expect(rect.left).toBeGreaterThanOrEqual(sidebar.left - 0.5);
          expect(rect.right).toBeLessThanOrEqual(sidebar.right + 0.5);
          expect(rect.top).toBeGreaterThanOrEqual(0);
          expect(rect.bottom).toBeLessThanOrEqual(620);
          return button;
        };
        const usage = visibleInSidebar(/^Codex usage:/);
        visibleInSidebar(/^Claude usage:/);
        visibleInSidebar("Help");
        visibleInSidebar("Preparing update (100%)");
        const more = visibleInSidebar("More");
        const home = visibleInSidebar("Home");
        const nav = page.getByRole("navigation", { name: "Primary" }).element();
        expect(home.getBoundingClientRect().left).toBeGreaterThanOrEqual(
          nav.getBoundingClientRect().left,
        );
        expect(more.getBoundingClientRect().bottom).toBeLessThanOrEqual(
          usage.getBoundingClientRect().top,
        );
      } finally {
        await screen.unmount();
      }
    },
  );

  it("keeps the restart latch disabled and releases the control for a retry", async () => {
    const onClick = vi.fn();
    const ready = { ...initial, status: "downloaded" as const, downloadedVersion: "0.9.3" };
    const screen = await render(
      <DesktopUpdateRailButton state={ready} installing={false} onClick={onClick} />,
    );
    try {
      await page
        .getByRole("button", {
          name: "Update 0.9.3 is ready. Click to restart and install.",
          exact: true,
        })
        .click();
      expect(onClick).toHaveBeenCalledOnce();
      await screen.rerender(<DesktopUpdateRailButton state={ready} installing onClick={onClick} />);
      await expect
        .element(page.getByRole("button", { name: "Applying update...", exact: true }))
        .toBeDisabled();
      await screen.rerender(
        <DesktopUpdateRailButton
          state={{ ...ready, errorContext: "install" }}
          installing={false}
          onClick={onClick}
        />,
      );
      const retry = page.getByRole("button", {
        name: "Could not install update 0.9.3. Click to retry.",
        exact: true,
      });
      await expect.element(retry).toBeEnabled();
      retry.element().focus();
      await userEvent.keyboard("{Enter}");
      expect(onClick).toHaveBeenCalledTimes(2);
      await screen.rerender(
        <DesktopUpdateRailButton
          state={{ ...initial, status: "available" }}
          installing={false}
          onClick={onClick}
        />,
      );
      await expect
        .element(page.getByRole("button", { name: "Preparing update 0.9.3", exact: true }))
        .toBeDisabled();
      await screen.rerender(
        <DesktopUpdateRailButton
          state={{ ...initial, status: "available", errorContext: "download" }}
          installing={false}
          onClick={onClick}
        />,
      );
      const downloadRetry = page.getByRole("button", {
        name: "Could not prepare update 0.9.3. Click to retry.",
        exact: true,
      });
      await downloadRetry.click();
      expect(onClick).toHaveBeenCalledTimes(3);
      await screen.rerender(
        <DesktopUpdateRailButton
          state={{ ...initial, downloadPercent: null }}
          installing={false}
          onClick={onClick}
        />,
      );
      const preparing = page.getByRole("button", { name: "Preparing update", exact: true });
      await expect.element(preparing).toBeDisabled();
      expect(preparing.element().querySelector("svg")).not.toBeNull();
    } finally {
      await screen.unmount();
    }
  });
});
