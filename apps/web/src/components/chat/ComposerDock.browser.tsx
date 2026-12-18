import "../../index.css";

import { describe, expect, it } from "vitest";
import { render } from "vitest-browser-react";

import { ComposerColumnFrame } from "./ComposerColumnFrame";
import { ComposerDock } from "./ComposerDock";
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
});
