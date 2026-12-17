// FILE: SidebarPanelTitle.tsx
// Purpose: Title row at the top of a sidebar panel ("Settings", "Automations"), aligned with
//          the thread surface picker's title so every panel opens on the same baseline.
// Layer: Sidebar UI primitive

import type { ReactNode } from "react";

import { ArrowLeftIcon } from "~/lib/icons";
import { useTranslation } from "~/i18n";
import { SidebarIconButton } from "./SidebarIconButton";

/** Panel title type: display face at the title size (titles may use a fixed size). */
export const SIDEBAR_PANEL_TITLE_CLASS_NAME =
  "font-display font-medium min-w-0 truncate text-[17px] text-foreground";

export function SidebarPanelTitle({
  title,
  as: Heading = "h2",
  onBack,
  children,
}: {
  title: string;
  /** "h1" where the panel title is the page's own title (a route with no other heading). */
  as?: "h1" | "h2";
  /**
   * The workspace redesign has no Home tab, so a panel that replaces the thread list leads back
   * to it with a back button before its title.
   */
  onBack?: (() => void) | undefined;
  children?: ReactNode;
}) {
  const { t } = useTranslation();
  return (
    <div className="flex items-center gap-1 pt-1.5 pb-1 pr-2.5 pl-1.5">
      {onBack ? (
        <SidebarIconButton
          icon={ArrowLeftIcon}
          label={t("workspace:sidebar_backToThreads")}
          tooltip={t("workspace:sidebar_backToThreads")}
          tooltipSide="bottom"
          size="lg"
          glyph="leading"
          className="ms-1"
          onClick={onBack}
        />
      ) : null}
      <Heading
        className={
          onBack ? "flex h-8 min-w-0 items-center pe-2.5" : "flex h-8 min-w-0 items-center px-2.5"
        }
      >
        <span className={SIDEBAR_PANEL_TITLE_CLASS_NAME}>{title}</span>
      </Heading>
      {children ? <div className="ml-auto flex items-center gap-1.5">{children}</div> : null}
    </div>
  );
}
