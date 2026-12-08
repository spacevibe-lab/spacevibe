// FILE: AppRailThemeToggle.tsx
// Purpose: Bottom-row quick toggle that flips the resolved theme between light and dark.
// Layer: App rail control
// Depends on: useTheme, SidebarIconButton, AppRail button styling

import { useTranslation } from "~/i18n";
import { useTheme } from "~/hooks/useTheme";
import { MoonIcon, SunIcon } from "~/lib/icons";
import { APP_RAIL_GLYPH_CLASS_NAME, appRailButtonClassName } from "./AppRail";
import { SidebarIconButton } from "./SidebarIconButton";

export function AppRailThemeToggle() {
  const { t } = useTranslation();
  const { resolvedTheme, setTheme } = useTheme();
  const isDark = resolvedTheme === "dark";
  const label = t(isDark ? "workspace:railThemeToLight" : "workspace:railThemeToDark");

  return (
    <SidebarIconButton
      icon={isDark ? SunIcon : MoonIcon}
      label={label}
      tooltip={label}
      tooltipSide="top"
      iconClassName={APP_RAIL_GLYPH_CLASS_NAME}
      className={appRailButtonClassName(false)}
      onClick={() => setTheme(isDark ? "light" : "dark")}
    />
  );
}
