import "../index.css";

import { page } from "vitest/browser";
import { describe, expect, it, vi } from "vitest";
import { render } from "vitest-browser-react";

import { railItemGlyphs, type AppRailItem } from "./AppRail";
import { SidebarNavTabs } from "./SidebarNavTabs";

function tab(id: "home" | "tasks" | "pullRequests" | "settings", active: boolean): AppRailItem {
  return {
    id,
    glyphs: railItemGlyphs(id),
    label: id,
    badge: null,
    active,
    onSelect: vi.fn(),
  };
}

describe("SidebarNavTabs", () => {
  it("shows four named icon tabs, marks the active one and selects on click", async () => {
    const items = [
      tab("home", false),
      tab("tasks", true),
      tab("pullRequests", false),
      tab("settings", false),
    ];
    const screen = await render(<SidebarNavTabs items={items} />);
    try {
      const nav = page.getByRole("navigation", { name: "Primary" });
      await expect.element(nav).toBeVisible();
      await expect
        .element(page.getByRole("button", { name: "Tasks" }))
        .toHaveAttribute("aria-current", "page");
      await expect
        .element(page.getByRole("button", { name: "Home" }))
        .not.toHaveAttribute("aria-current");
      await page.getByRole("button", { name: "Settings" }).click();
      expect(items[3]!.onSelect).toHaveBeenCalledOnce();
      expect(nav.element().querySelectorAll("button")).toHaveLength(4);
    } finally {
      await screen.unmount();
    }
  });
});

describe("SidebarNavTabs footer", () => {
  it("lays out Tasks and Code review on the left, Settings at the right end", async () => {
    const items = [tab("tasks", false), tab("pullRequests", true)];
    const settings = tab("settings", false);
    const screen = await render(
      <div style={{ width: 240 }}>
        <SidebarNavTabs variant="footer" items={items} trailingItems={[settings]} />
      </div>,
    );
    try {
      const tasks = page.getByRole("button", { name: "Tasks" });
      const review = page.getByRole("button", { name: "Code review" });
      const settingsButton = page.getByRole("button", { name: "Settings" });
      await expect.element(review).toHaveAttribute("aria-current", "page");
      const tasksBox = tasks.element().getBoundingClientRect();
      const reviewBox = review.element().getBoundingClientRect();
      const settingsBox = settingsButton.element().getBoundingClientRect();
      expect(tasksBox.width).toBe(28);
      expect(reviewBox.left).toBeGreaterThan(tasksBox.left);
      expect(settingsBox.right).toBeGreaterThan(200);
      await settingsButton.click();
      expect(settings.onSelect).toHaveBeenCalledOnce();
    } finally {
      await screen.unmount();
    }
  });
});
