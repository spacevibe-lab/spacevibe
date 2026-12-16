import { afterEach, describe, expect, it, vi } from "vitest";

import { pinScrollTarget } from "./pinScrollTarget";

// Native scroll anchoring would hide whether the pin did the work, so it is off here.
function mountPage() {
  const container = document.createElement("div");
  container.style.cssText = "height:200px;overflow-y:auto;overflow-anchor:none";
  const stack = document.createElement("div");
  const above = document.createElement("div");
  above.style.height = "500px";
  const target = document.createElement("div");
  target.style.height = "100px";
  const below = document.createElement("div");
  below.style.height = "1000px";
  stack.append(above, target, below);
  container.append(stack);
  document.body.append(container);
  return { container, above, target };
}

function offsetFromTop(container: HTMLElement, target: HTMLElement): number {
  return Math.round(target.getBoundingClientRect().top - container.getBoundingClientRect().top);
}

function nextFrames(): Promise<void> {
  return new Promise((resolve) =>
    requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
  );
}

describe("pinScrollTarget", () => {
  afterEach(() => {
    vi.restoreAllMocks();
    document.body.innerHTML = "";
  });

  it("keeps the target at the top while a block above it changes height", async () => {
    const { container, above, target } = mountPage();
    const release = pinScrollTarget(container, target);
    expect(offsetFromTop(container, target)).toBe(0);

    above.style.height = "300px";
    await nextFrames();
    expect(offsetFromTop(container, target)).toBe(0);

    above.style.height = "700px";
    await nextFrames();
    expect(offsetFromTop(container, target)).toBe(0);
    release();
  });

  it("lets go once the reader scrolls", async () => {
    const { container, above, target } = mountPage();
    const release = pinScrollTarget(container, target);
    container.dispatchEvent(new WheelEvent("wheel", { deltaY: 40 }));

    above.style.height = "300px";
    await nextFrames();
    expect(offsetFromTop(container, target)).toBe(-200);
    release();
  });

  it("does not watch the document for a target outside the container", () => {
    const { container } = mountPage();
    const outside = document.createElement("div");
    document.body.prepend(outside);
    const observe = vi.spyOn(ResizeObserver.prototype, "observe");

    pinScrollTarget(container, outside)();
    expect(observe).not.toHaveBeenCalled();
  });

  it("lets go after the settle time", async () => {
    const { container, above, target } = mountPage();
    pinScrollTarget(container, target, 20);
    await new Promise((resolve) => setTimeout(resolve, 60));

    above.style.height = "300px";
    await nextFrames();
    expect(offsetFromTop(container, target)).toBe(-200);
  });
});
