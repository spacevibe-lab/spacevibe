import "../../index.css";

import { page } from "vitest/browser";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { render } from "vitest-browser-react";

import { SurfaceContentTabs } from "./SurfaceContentTabs";

const TITLES = [
  "Cambiar resolución de pantalla",
  "Ocultar chats archivados",
  "Revisar la cola de tareas",
  "Arreglar el menú de pestañas",
  "Medir el uso de contexto",
  "Mover la vista previa flotante",
];

const initialViewport = { width: window.innerWidth, height: window.innerHeight };

beforeEach(async () => {
  // Keep desktop strip fixtures and their click targets inside the browser viewport.
  await page.viewport(1280, 800);
});

afterEach(async () => {
  await page.viewport(initialViewport.width, initialViewport.height);
});

function mountStrip(widthPx: number, onSelect: (key: string) => void) {
  return render(
    <div style={{ width: `${widthPx}px`, display: "flex" }}>
      <SurfaceContentTabs
        ariaLabel="Open threads"
        activeKey="tab-0"
        tabs={TITLES.map((title, index) => ({
          key: `tab-${index}`,
          title,
          icon: <span aria-hidden className="size-3.5" />,
          onSelect: () => onSelect(`tab-${index}`),
        }))}
      />
    </div>,
  );
}

describe("SurfaceContentTabs overflow", () => {
  it("keeps titles readable and lists tabs that do not fit in an overflow menu", async () => {
    const onSelect = vi.fn();
    const screen = await mountStrip(560, onSelect);
    try {
      const overflow = page.getByRole("button", { name: /more tabs?$/ });
      await expect.element(overflow).toBeVisible();
      // Each tab keeps its floor width instead of shrinking to a few letters.
      const tabWidths = Array.from(
        document.querySelectorAll<HTMLElement>("[data-surface-tab]"),
        (tab) => tab.getBoundingClientRect().width,
      );
      const fontSizePx = Number.parseFloat(
        getComputedStyle(document.querySelector<HTMLElement>("[data-surface-tab]")!).fontSize,
      );
      expect(Math.min(...tabWidths)).toBeGreaterThanOrEqual(fontSizePx * 12 - 1);

      await overflow.click();
      const lastTitle = TITLES.at(-1)!;
      await page.getByRole("menuitem", { name: lastTitle }).click();
      expect(onSelect).toHaveBeenCalledWith(`tab-${TITLES.length - 1}`);
    } finally {
      await screen.unmount();
    }
  });

  it("shows no overflow menu while every tab fits", async () => {
    const screen = await mountStrip(1200, () => {});
    try {
      await expect.element(page.getByRole("navigation", { name: "Open threads" })).toBeVisible();
      await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
      expect(page.getByRole("button", { name: /more tabs?$/ }).elements()).toHaveLength(0);
    } finally {
      await screen.unmount();
    }
  });

  // A browser's `+` rides the strip: it sits in the scroller right after the last tab (so it
  // scrolls away with them), not pinned to the far edge of the row.
  it("renders a trailing control inside the strip, after the last tab", async () => {
    const onTrailingClick = vi.fn();
    const screen = await render(
      <div style={{ width: "1200px", display: "flex" }}>
        <SurfaceContentTabs
          ariaLabel="Open threads"
          activeKey="tab-0"
          tabs={TITLES.slice(0, 2).map((title, index) => ({
            key: `tab-${index}`,
            title,
            icon: <span aria-hidden className="size-3.5" />,
            onSelect: () => {},
          }))}
          trailing={
            <button
              type="button"
              aria-label="New thread in this workspace"
              onClick={onTrailingClick}
            >
              +
            </button>
          }
        />
      </div>,
    );
    try {
      const strip = document.querySelector<HTMLElement>(".surface-content-tabs")!;
      const trailing = strip.querySelector<HTMLElement>(
        '[aria-label="New thread in this workspace"]',
      );
      expect(trailing).not.toBeNull();
      const lastTab = Array.from(strip.querySelectorAll<HTMLElement>("[data-surface-tab]")).at(-1)!;
      expect(
        Boolean(lastTab.compareDocumentPosition(trailing!) & Node.DOCUMENT_POSITION_FOLLOWING),
      ).toBe(true);
      // The dnd context owns the strip; a click on the trailing control must still reach it
      // instead of being eaten as a drag attempt.
      await page.getByRole("button", { name: "New thread in this workspace" }).click();
      expect(onTrailingClick).toHaveBeenCalledTimes(1);
    } finally {
      await screen.unmount();
    }
  });
});

describe("SurfaceContentTabs workspace style", () => {
  it("draws 28px chips without hairlines, fills idle and active tabs, and holds width on hover", async () => {
    const screen = await render(
      <div style={{ width: "900px", display: "flex" }}>
        <SurfaceContentTabs
          ariaLabel="Open panels"
          activeKey="env"
          workspaceStyle="chips"
          tabs={[
            { key: "env", title: "Environment", icon: <span aria-hidden />, onSelect: () => {} },
            { key: "diff", title: "Diff", icon: <span aria-hidden />, onSelect: () => {} },
          ].map((tab) => ({ ...tab, onClose: () => {} }))}
        />
      </div>,
    );
    try {
      await expect.element(page.getByRole("navigation", { name: "Open panels" })).toBeVisible();
      expect(document.querySelectorAll(".surface-tab-dividers")).toHaveLength(0);
      const chips = Array.from(document.querySelectorAll<HTMLElement>("[data-surface-tab]"));
      expect(chips.map((chip) => Math.round(chip.getBoundingClientRect().height))).toEqual([
        28, 28,
      ]);
      expect(chips[0]!.className).toContain("bg-open-item");
      expect(chips[1]!.className).toContain("bg-(--color-background-control)");
      // A short title sizes its tab instead of taking the shipped 18em basis.
      const fontSizePx = Number.parseFloat(getComputedStyle(chips[0]!).fontSize);
      expect(chips[1]!.getBoundingClientRect().width).toBeLessThan(fontSizePx * 12);

      // Revealing the X on hover must not resize a title-wide tab.
      const idle = chips[1]!;
      const before = idle.getBoundingClientRect().width;
      await page.getByRole("button", { name: "Diff", exact: true }).hover();
      expect(idle.getBoundingClientRect().width).toBe(before);
    } finally {
      await screen.unmount();
    }
  });
});
