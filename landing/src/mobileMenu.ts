// Mobile menu below 640px: the button toggles the panel, any link or Escape closes it.

export function initMobileMenu(): void {
  const button = document.getElementById("mobile-menu-btn");
  const panel = document.getElementById("mobile-nav-panel");
  if (!button || !panel) return;

  const setOpen = (open: boolean) => {
    panel.classList.toggle("hidden", !open);
    button.setAttribute("aria-expanded", String(open));
  };
  button.addEventListener("click", () => setOpen(panel.classList.contains("hidden")));
  for (const link of panel.querySelectorAll("a"))
    link.addEventListener("click", () => setOpen(false));
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && !panel.classList.contains("hidden")) {
      setOpen(false);
      button.focus();
    }
  });
}
