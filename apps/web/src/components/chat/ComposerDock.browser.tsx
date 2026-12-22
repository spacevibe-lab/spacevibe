import "../../index.css";

import { page } from "vitest/browser";
import { beforeEach, describe, expect, it } from "vitest";
import { render } from "vitest-browser-react";

import { ComposerColumnFrame } from "./ComposerColumnFrame";
import { ApprovalRequestId } from "@spacevibe/contracts";
import { ComposerDock } from "./ComposerDock";
import { ComposerPendingApprovalPanel } from "./ComposerPendingApprovalPanel";
import {
  COMPOSER_EDITOR_PADDING_CLASS_NAME,
  COMPOSER_INPUT_SHELL_CLASS_NAME,
  COMPOSER_INPUT_SURFACE_CLASS_NAME,
} from "./composerPickerStyles";
import { DISCLOSURE_CLEANUP_BUFFER_MS, DISCLOSURE_TRANSITION_MS } from "~/lib/disclosureMotion";

function ComposerCard({ open, children }: { open: boolean; children?: React.ReactNode }) {
  return (
    <ComposerColumnFrame>
      <div className={COMPOSER_INPUT_SHELL_CLASS_NAME}>
        <div data-testid="surface" className={COMPOSER_INPUT_SURFACE_CLASS_NAME}>
          <ComposerDock open={open}>{children}</ComposerDock>
          <div className={COMPOSER_EDITOR_PADDING_CLASS_NAME}>
            <textarea data-testid="input" aria-label="Message" className="block h-10 w-full" />
          </div>
        </div>
      </div>
    </ComposerColumnFrame>
  );
}

const rect = (el: Element) => el.getBoundingClientRect();

async function waitForDockMotion() {
  await new Promise((resolve) =>
    window.setTimeout(resolve, DISCLOSURE_TRANSITION_MS + DISCLOSURE_CLEANUP_BUFFER_MS + 60),
  );
}

describe("ComposerDock", () => {
  beforeEach(async () => {
    await page.viewport(1000, 900);
  });

  it("adds no height to the card while nothing is docked", async () => {
    const screen = await render(<ComposerCard open={false} />);
    const surface = screen.getByTestId("surface").element();
    const input = screen.getByTestId("input").element();
    const dock = surface.querySelector("[data-composer-dock]")!;

    expect(rect(dock).height).toBe(0);
    // The input sits exactly where it would without a dock: the editor's own top padding.
    const editor = input.parentElement!;
    expect(rect(editor).top - rect(surface).top).toBeLessThanOrEqual(1);
  });

  it("insets the block 8px from the card on the field fill, 12px above the input", async () => {
    const screen = await render(
      <ComposerCard open>
        <div className="h-8">Docked row</div>
      </ComposerCard>,
    );
    await waitForDockMotion();
    const surface = screen.getByTestId("surface").element();
    const input = screen.getByTestId("input").element();
    const block = screen.getByText("Docked row").element().parentElement!;

    const s = rect(surface);
    const b = rect(block);
    const borderPx = Number.parseFloat(getComputedStyle(surface).borderTopWidth);
    expect(Math.round(b.top - s.top - borderPx)).toBe(8);
    expect(Math.round(b.left - s.left - borderPx)).toBe(8);
    expect(Math.round(s.right - b.right - borderPx)).toBe(8);
    expect(Math.round(rect(input).top - b.bottom)).toBe(12);

    const style = getComputedStyle(block);
    expect(style.borderTopLeftRadius).toBe("8px");
    expect(style.borderTopWidth).toBe("0px");
    const probe = document.createElement("div");
    probe.style.backgroundColor = "var(--color-background-control-opaque)";
    document.body.append(probe);
    expect(style.backgroundColor).toBe(getComputedStyle(probe).backgroundColor);
    probe.remove();
  });

  it("keeps the content through the closing motion, then unmounts it", async () => {
    const screen = await render(
      <ComposerCard open>
        <span>Docked row</span>
      </ComposerCard>,
    );
    await waitForDockMotion();
    await screen.rerender(
      <ComposerCard open={false}>
        <span>Docked row</span>
      </ComposerCard>,
    );
    const dock = screen.container.querySelector("[data-composer-dock]")!;
    expect(dock.getAttribute("data-state")).toBe("closed");
    expect(screen.container.textContent).toContain("Docked row");
    await waitForDockMotion();
    expect(screen.container.textContent).not.toContain("Docked row");
    expect(rect(dock).height).toBe(0);
  });

  it.each([
    { column: 1400, cap: 504 },
    { column: 600, cap: 300 },
    { column: 300, cap: 240 },
  ])("caps a tall dock at $cap px in a $column px chat column", async ({ column, cap }) => {
    const screen = await render(
      <div style={{ "--chat-column-height": `${column}px` } as React.CSSProperties}>
        <ComposerCard open>
          <div style={{ height: 900 }}>Tall content</div>
        </ComposerCard>
      </div>,
    );
    await waitForDockMotion();
    const block = screen.getByText("Tall content").element().parentElement!;
    expect(rect(block).height).toBe(cap);
    expect(block.scrollHeight).toBeGreaterThan(block.clientHeight);
  });

  it("keeps every approval choice in view while a long request scrolls", async () => {
    const screen = await render(
      <div style={{ "--chat-column-height": "400px" } as React.CSSProperties}>
        <ComposerCard open>
          <ComposerPendingApprovalPanel
            runtimeMode="approval-required"
            surface="dock"
            approval={{
              requestId: ApprovalRequestId.makeUnsafe("approval-long"),
              requestKind: "command",
              createdAt: "2026-12-22T00:00:00.000Z",
              toolName: "deploy",
              toolParamsDisplay: Array.from({ length: 30 }, (_, index) => ({
                name: `param-${index}`,
                value: `value ${index}`,
              })),
            }}
            pendingCount={1}
            isResponding={false}
            onRespond={async () => {}}
          />
        </ComposerCard>
      </div>,
    );
    await waitForDockMotion();
    const dock = screen.getByTestId("surface").element().querySelector("[data-composer-dock]")!;
    const block = dock.querySelector<HTMLElement>(".overflow-y-auto")!;
    expect(rect(block).height).toBe(240);
    expect(block.scrollHeight).toBeGreaterThan(block.clientHeight);
    const choices = [...dock.querySelectorAll("button")];
    expect(choices.length).toBeGreaterThanOrEqual(3);
    for (const scrollTop of [0, block.scrollHeight]) {
      block.scrollTop = scrollTop;
      for (const choice of choices) {
        expect(rect(choice).top).toBeGreaterThanOrEqual(rect(block).top);
        expect(rect(choice).bottom).toBeLessThanOrEqual(rect(block).bottom);
      }
    }
  });

  it("opens the next prompt at its top after the last one was scrolled", async () => {
    const dock = (key: string) => (
      <div style={{ "--chat-column-height": "400px" } as React.CSSProperties}>
        <ComposerDock open contentKey={key}>
          <div style={{ height: 900 }}>{key}</div>
        </ComposerDock>
      </div>
    );
    const screen = await render(dock("first"));
    await waitForDockMotion();
    const block = screen.getByText("first").element().parentElement!;
    block.scrollTop = 500;
    expect(block.scrollTop).toBe(500);
    await screen.rerender(dock("second"));
    expect(screen.getByText("second").element().parentElement).toBe(block);
    expect(block.scrollTop).toBe(0);
  });

  it.each([1000, 340])(
    "never hides the command behind its choices in a short column, %s px wide",
    async (width) => {
      await page.viewport(width, 900);
      const screen = await render(
        <div style={{ "--chat-column-height": "300px" } as React.CSSProperties}>
          <ComposerCard open>
            <ComposerPendingApprovalPanel
              runtimeMode="approval-required"
              surface="dock"
              approval={{
                requestId: ApprovalRequestId.makeUnsafe("approval-short"),
                requestKind: "command",
                createdAt: "2026-12-22T00:00:00.000Z",
                detail: 'Bash: {"command":"git status"}',
              }}
              pendingCount={1}
              isResponding={false}
              onRespond={async () => {}}
            />
          </ComposerCard>
        </div>,
      );
      await waitForDockMotion();
      const command = screen.getByText("git status").element();
      const firstChoice = screen.getByRole("button", { name: /Approve once/u }).element();
      expect(rect(command).bottom).toBeLessThanOrEqual(rect(firstChoice).top);
    },
  );
});
