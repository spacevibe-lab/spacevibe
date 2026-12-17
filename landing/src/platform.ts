// The visitor's platform picks the shortcut text and the download label.
// Detection only changes labels; every Download link opens the latest release.
// Phones and tablets get a neutral label: the app is desktop only.

type Platform = "macOS" | "Windows" | "Linux";

function detectPlatform(): Platform | null {
  const ua = navigator.userAgent.toLowerCase();
  const touchMac = /macintosh/.test(ua) && navigator.maxTouchPoints > 1;
  if (/android|iphone|ipad|ipod|mobile/.test(ua) || touchMac) return null;
  const source = (
    (navigator as Navigator & { userAgentData?: { platform?: string } }).userAgentData?.platform ||
    navigator.platform ||
    ua
  ).toLowerCase();
  if (source.includes("mac")) return "macOS";
  if (source.includes("win")) return "Windows";
  if (source.includes("linux") || source.includes("x11")) return "Linux";
  return null;
}

export function applyPlatformLabels(): void {
  const platform = detectPlatform();
  // Default binding for "next chat that needs you": mod+alt+a (apps/server/src/keybindings.ts).
  const shortcut = platform === "Windows" || platform === "Linux" ? "Ctrl+Alt+A" : "⌥⌘A";
  for (const node of document.querySelectorAll("[data-shortcut]")) node.textContent = shortcut;
  for (const node of document.querySelectorAll("[data-download-label]")) {
    node.textContent = platform ? `Download for ${platform}` : "Download";
  }
}
