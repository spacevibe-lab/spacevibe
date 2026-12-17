import "../../index.css";

import { afterEach, describe, expect, it } from "vitest";
import { page, userEvent } from "vitest/browser";
import { render } from "vitest-browser-react";
import { useState } from "react";

import { Button } from "./button";
import { Dialog, DialogFooter, DialogHeader, DialogPopup, DialogTitle } from "./dialog";
import { SidebarInset } from "./sidebar";
import { startMainColumnStage } from "~/lib/mainColumnStage";

const COLUMN_OFFSET = 240;

function Harness({ withColumn }: { withColumn: boolean }) {
  const [open, setOpen] = useState(true);
  const dialog = (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogPopup className="max-w-sm">
        <DialogHeader>
          <DialogTitle>Stage dialog</DialogTitle>
        </DialogHeader>
        <DialogFooter>
          <Button variant="outline" onClick={() => setOpen(false)}>
            Cancel
          </Button>
          <Button size="sm">Save</Button>
        </DialogFooter>
      </DialogPopup>
    </Dialog>
  );
  if (!withColumn) return dialog;
  return (
    <div style={{ position: "fixed", inset: 0, display: "flex" }}>
      <div style={{ width: COLUMN_OFFSET, flexShrink: 0 }} />
      <SidebarInset>{dialog}</SidebarInset>
    </div>
  );
}

let stopStage: (() => void) | null = null;

afterEach(() => {
  stopStage?.();
  stopStage = null;
});

async function popupRect() {
  await expect.element(page.getByText("Stage dialog")).toBeVisible();
  // Let the open transition settle so the scale does not skew the measurement.
  await new Promise((resolve) => setTimeout(resolve, 350));
  const popup = document.querySelector<HTMLElement>('[data-slot="dialog-popup"]')!;
  return popup.getBoundingClientRect();
}

describe("dialog stage", () => {
  it("centres the popup in the main column, not the window", async () => {
    await page.viewport(1000, 700);
    stopStage = startMainColumnStage();
    const screen = await render(<Harness withColumn />);
    try {
      const rect = await popupRect();
      const column = document.querySelector<HTMLElement>('[data-slot="sidebar-inset"]')!;
      const columnRect = column.getBoundingClientRect();
      const columnCentre = columnRect.left + columnRect.width / 2;
      expect(columnRect.left).toBe(COLUMN_OFFSET);
      expect(Math.abs(rect.left + rect.width / 2 - columnCentre)).toBeLessThanOrEqual(1);
      expect(Math.abs(rect.left + rect.width / 2 - window.innerWidth / 2)).toBeGreaterThan(50);
    } finally {
      await screen.unmount();
    }
  });

  it("falls back to the window without a column", async () => {
    await page.viewport(1000, 700);
    const screen = await render(<Harness withColumn={false} />);
    try {
      const rect = await popupRect();
      expect(Math.abs(rect.left + rect.width / 2 - window.innerWidth / 2)).toBeLessThanOrEqual(1);
    } finally {
      await screen.unmount();
    }
  });

  it("has no close button, closes on Escape, and sizes footer buttons to 32px", async () => {
    await page.viewport(1000, 700);
    const screen = await render(<Harness withColumn={false} />);
    try {
      await popupRect();
      const popup = document.querySelector<HTMLElement>('[data-slot="dialog-popup"]')!;
      expect(popup.querySelector('[data-slot="dialog-header"] button')).toBeNull();
      expect(popup.querySelector('[aria-label="Close"]')).toBeNull();
      const buttons = popup.querySelectorAll<HTMLElement>('[data-slot="dialog-footer"] button');
      expect(buttons.length).toBe(2);
      for (const button of buttons) {
        expect(button.getBoundingClientRect().height).toBe(32);
      }
      await userEvent.keyboard("{Escape}");
      await expect.poll(() => document.querySelector('[data-slot="dialog-popup"]')).toBeNull();
    } finally {
      await screen.unmount();
    }
  });
});
