import "../index.css";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, describe, expect, it, vi } from "vitest";
import { page } from "vitest/browser";
import { render } from "vitest-browser-react";

import { gitBlameLineQueryOptions } from "~/lib/gitReactQuery";
import { DiffLineBlamePopover, type DiffLineBlameTarget } from "./DiffLineBlamePopover";

const TARGET: DiffLineBlameTarget = {
  filePath: "src/a.ts",
  line: 7,
  side: "workingTree",
  left: 10,
  top: 10,
  anchor: { x: 120, top: 60, bottom: 80 },
};

// Resolved lazily: the pane only exists once this tree has mounted.
const PANE_BOUNDS_REF = {
  get current() {
    return document.getElementById("pane");
  },
};

async function renderPopover(blame: {
  uncommitted: boolean;
}): Promise<{ cleanup: () => Promise<void> }> {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  queryClient.setQueryData(
    gitBlameLineQueryOptions({ cwd: "/repo", filePath: TARGET.filePath, line: TARGET.line })
      .queryKey,
    {
      sha: "abcdef1234567890",
      shortSha: "abcdef1",
      author: "Ada",
      authorEmail: "ada@example.com",
      authorTime: "2026-12-01T10:00:00.000Z",
      summary: "Fix the thing",
      uncommitted: blame.uncommitted,
    },
  );
  const mounted = await render(
    <QueryClientProvider client={queryClient}>
      <div id="pane" style={{ position: "relative", width: 400, height: 300 }}>
        <DiffLineBlamePopover
          variant="workspace"
          target={TARGET}
          cwd="/repo"
          base={{ base: "workingTree" } as never}
          timestampFormat="locale"
          onReferenceInChat={vi.fn()}
          onClose={vi.fn()}
          boundsRef={PANE_BOUNDS_REF}
        />
      </div>
    </QueryClientProvider>,
  );
  return {
    cleanup: async () => {
      await mounted.unmount();
      queryClient.clear();
    },
  };
}

describe("DiffLineBlamePopover workspace variant", () => {
  let cleanup: (() => Promise<void>) | null = null;
  afterEach(async () => {
    await cleanup?.();
    cleanup = null;
  });

  it("shows both actions on one row for a committed line", async () => {
    ({ cleanup } = await renderPopover({ uncommitted: false }));
    const copy = page.getByRole("button", { name: "Copy SHA" });
    const reference = page.getByRole("button", { name: "Reference line in chat" });
    await expect.element(copy).toBeVisible();
    await expect.element(reference).toBeVisible();
    const copyRect = copy.element().getBoundingClientRect();
    const referenceRect = reference.element().getBoundingClientRect();
    expect(Math.abs(copyRect.top - referenceRect.top)).toBeLessThan(2);
    const dialog = page.getByRole("dialog").element().getBoundingClientRect();
    expect(dialog.width).toBeLessThanOrEqual(400 - 24);
  });

  it("shows only the reference action for an uncommitted line", async () => {
    ({ cleanup } = await renderPopover({ uncommitted: true }));
    await expect.element(page.getByText("Not committed yet")).toBeVisible();
    await expect
      .element(page.getByText("This line exists only in the working tree."))
      .toBeVisible();
    await expect
      .element(page.getByRole("button", { name: "Reference line in chat" }))
      .toBeVisible();
    expect(page.getByRole("button", { name: "Copy SHA" }).query()).toBeNull();
  });
});
