// FILE: SettingsResetSection.browser.tsx
// Purpose: Browser coverage for System › Reset: the changed-settings count and the
//          Restore button that is off while nothing differs.
// Layer: Browser UI test

import "../../../index.css";

import { page } from "vitest/browser";
import { afterEach, describe, expect, it, vi } from "vitest";
import { render } from "vitest-browser-react";

import { SettingsResetSection } from "./SettingsResetSection";

describe("SettingsResetSection", () => {
  afterEach(() => {
    document.body.innerHTML = "";
  });

  it("counts the changed settings and restores them on click", async () => {
    const onRestore = vi.fn();
    await render(<SettingsResetSection changedCount={3} onRestore={onRestore} />);

    expect(document.body.textContent).toContain("3 settings differ from the defaults.");
    await page.getByRole("button", { name: "Restore" }).click();
    expect(onRestore).toHaveBeenCalledOnce();
  });

  it("turns Restore off while every setting is at its default", async () => {
    await render(<SettingsResetSection changedCount={0} onRestore={() => {}} />);

    expect(document.body.textContent).toContain("Every setting is at its default.");
    const button = page.getByRole("button", { name: "Restore" }).element() as HTMLButtonElement;
    expect(button.disabled).toBe(true);
  });
});
