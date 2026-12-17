import "@fontsource/cal-sans/400.css";
import "@fontsource-variable/jetbrains-mono/wght.css";
import "./styles.css";
import { startHero } from "./hero.js";

// The visitor's platform picks the shortcut text and the download label.
// Detection only changes labels; every Download link opens the latest release.
// Phones and tablets get a neutral label: the app is desktop only.
const platform = (() => {
  const ua = navigator.userAgent.toLowerCase();
  const touchMac = /macintosh/.test(ua) && navigator.maxTouchPoints > 1;
  if (/android|iphone|ipad|ipod|mobile/.test(ua) || touchMac) return null;
  const source = (navigator.userAgentData?.platform || navigator.platform || ua).toLowerCase();
  if (source.includes("mac")) return "macOS";
  if (source.includes("win")) return "Windows";
  if (source.includes("linux") || source.includes("x11")) return "Linux";
  return null;
})();

// Default binding for "next chat that needs you": mod+alt+a (apps/server/src/keybindings.ts).
const shortcut = platform === "Windows" || platform === "Linux" ? "Ctrl+Alt+A" : "⌥⌘A";
for (const node of document.querySelectorAll("[data-shortcut]")) node.textContent = shortcut;
for (const node of document.querySelectorAll("[data-download-label]")) {
  node.textContent = platform ? `Download for ${platform}` : "Download";
}

startHero({ shortcut });

// Mobile menu below 640px.
const menuButton = document.getElementById("mobile-menu-btn");
const menuPanel = document.getElementById("mobile-nav-panel");
if (menuButton && menuPanel) {
  const setOpen = (open) => {
    menuPanel.classList.toggle("hidden", !open);
    menuButton.setAttribute("aria-expanded", String(open));
  };
  menuButton.addEventListener("click", () => setOpen(menuPanel.classList.contains("hidden")));
  for (const link of menuPanel.querySelectorAll("a"))
    link.addEventListener("click", () => setOpen(false));
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && !menuPanel.classList.contains("hidden")) {
      setOpen(false);
      menuButton.focus();
    }
  });
}
