// FILE: pinScrollTarget.ts
// Purpose: Scroll an element to the start of its scroll container and hold it there while
//          the content around it is still loading, until the reader takes over.
// Layer: DOM helper
// Exports: pinScrollTarget

const CONTAINER_INPUT_EVENTS = ["wheel", "touchstart", "pointerdown"] as const;

/**
 * Scrolls `target` to the start of `container` and keeps it there while blocks before it
 * finish loading. A deep link into a stacked Settings page lands on a section whose
 * neighbours (account lists, provider status) resolve after the first scroll; each of
 * their height changes would otherwise leave the target off by however much they grew or
 * shrank. Lets go on the reader's first wheel, touch, pointer or key input, or after
 * `settleMs`. Returns a cleanup that releases the pin.
 */
export function pinScrollTarget(
  container: HTMLElement,
  target: HTMLElement,
  settleMs = 2000,
): () => void {
  const scrollToTarget = () => target.scrollIntoView({ block: "start" });
  scrollToTarget();
  // Outside the container nothing above the target belongs to the page; watching it would
  // mean watching the whole document.
  if (typeof ResizeObserver === "undefined" || !container.contains(target)) {
    return () => {};
  }

  // A height change anywhere before the target shows up as a resize of the target's
  // siblings or of a sibling of one of its ancestors inside the container.
  const observer = new ResizeObserver(scrollToTarget);
  for (let node: Element = target; node !== container; ) {
    const parent: Element | null = node.parentElement;
    if (!parent) break;
    for (const sibling of parent.children) observer.observe(sibling);
    node = parent;
  }

  let released = false;
  const release = () => {
    if (released) return;
    released = true;
    observer.disconnect();
    window.clearTimeout(timer);
    for (const type of CONTAINER_INPUT_EVENTS) container.removeEventListener(type, release);
    window.removeEventListener("keydown", release);
  };
  const timer = window.setTimeout(release, settleMs);
  for (const type of CONTAINER_INPUT_EVENTS) {
    container.addEventListener(type, release, { passive: true });
  }
  window.addEventListener("keydown", release);
  return release;
}
