export function isTerminalFocused(): boolean {
  const activeElement = document.activeElement;
  if (!(activeElement instanceof HTMLElement)) return false;
  if (!activeElement.isConnected) return false;
  if (activeElement.classList.contains("xterm-helper-textarea")) return true;
  return activeElement.closest(".thread-terminal-drawer .xterm") !== null;
}

function focusIsWithin(selector: string): boolean {
  const activeElement = document.activeElement;
  if (!(activeElement instanceof HTMLElement) || !activeElement.isConnected) return false;
  return activeElement.closest(selector) !== null;
}

/**
 * The keyboard is in this thread's terminal strip: a shell, its search box, a tab or a strip
 * button. Split view has a strip per pane, so another thread's strip does not count.
 */
export function isTerminalStripFocused(threadId: string | null): boolean {
  const activeElement = document.activeElement;
  if (!(activeElement instanceof HTMLElement) || !activeElement.isConnected) return false;
  const strip = activeElement.closest("[data-terminal-strip]");
  return strip !== null && strip.getAttribute("data-terminal-thread") === threadId;
}

/** The keyboard is in the strip or in another thread terminal, such as a right-dock Terminal pane. */
export function isThreadTerminalSurfaceFocused(): boolean {
  return focusIsWithin("[data-terminal-strip], .thread-terminal-drawer");
}
