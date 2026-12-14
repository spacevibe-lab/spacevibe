// FILE: SidebarNavTabs.tsx
// Purpose: The 4-tab navigation bar at the top of the sidebar card (Home, Tasks, Code review,
//          Settings) that stands in for the vertical app rail while APP_RAIL_ENABLED is off,
//          and its footer variant: the workspace redesign's icon row at the bottom of the card
//          (Tasks and Code review, then Settings at the right end; the thread list is Home).
// Layer: App shell component
// Exports: SidebarNavTabs
// Depends on: AppRailItem (items, glyph pairs and handlers are built by Sidebar), SidebarIconButton.

import type { ReactNode } from "react";

import { TasksCoachmark } from "./OneTimeCoachmark";
import { APP_RAIL_LABEL_KEYS, type AppRailItem } from "./AppRail";
import { SidebarIconButton } from "./SidebarIconButton";
import { useTranslation } from "~/i18n";
import { cn } from "~/lib/utils";
import { SIDEBAR_SECTION_LABEL_TONE_CLASS_NAME } from "~/sidebarRowStyles";

function SidebarNavTab({
  item,
  variant = "tabs",
}: {
  item: AppRailItem;
  variant?: "tabs" | "footer";
}) {
  const { t } = useTranslation();
  const labelKey = Object.hasOwn(APP_RAIL_LABEL_KEYS, item.id)
    ? APP_RAIL_LABEL_KEYS[item.id as keyof typeof APP_RAIL_LABEL_KEYS]
    : undefined;
  const itemLabel = labelKey ? t(labelKey) : item.label;
  const label = item.badge
    ? t("common:symbol9", { value0: itemLabel, value1: item.badge.accessibleLabel })
    : itemLabel;
  const button = (
    <SidebarIconButton
      // Outline glyph in every state: the active tab shows through its fill and ring, since
      // not every tab icon has a filled twin.
      icon={item.glyphs.idle}
      iconClassName="size-4"
      label={label}
      size="lg"
      tooltip={item.id === "tasks" ? undefined : label}
      tooltipSide={variant === "footer" ? "top" : "bottom"}
      aria-current={item.active ? "page" : undefined}
      // No focus ring: keyboard focus takes the hover look.
      className={cn(
        "h-(--control-height-sm) items-center justify-center rounded-lg outline-none transition-colors",
        variant === "footer" ? "w-(--control-height-sm)" : "w-full",
        item.active
          ? variant === "footer"
            ? "bg-open-item text-foreground"
            : "bg-[var(--card)] text-foreground shadow-[0_0_0_1px_var(--color-border)]"
          : cn(
              variant === "footer"
                ? "text-muted-foreground"
                : SIDEBAR_SECTION_LABEL_TONE_CLASS_NAME,
              "hover:bg-[var(--sidebar-accent)] hover:text-[var(--sidebar-accent-foreground)] focus-visible:bg-[var(--sidebar-accent)] focus-visible:text-[var(--sidebar-accent-foreground)]",
            ),
      )}
      onClick={item.onSelect}
      {...(item.onMouseEnter ? { onMouseEnter: item.onMouseEnter } : {})}
      {...(item.onFocus ? { onFocus: item.onFocus } : {})}
    />
  );
  return (
    // The app tour finds destinations by their item id.
    <div className="relative min-w-0" data-app-tour={item.id}>
      {item.id === "tasks" ? <TasksCoachmark tooltip={label}>{button}</TasksCoachmark> : button}
      {item.badge ? (
        <span
          aria-hidden
          className="pointer-events-none absolute top-1 right-1 size-1.5 rounded-full bg-[var(--color-text-accent)]"
        />
      ) : null}
    </div>
  );
}

export function SidebarNavTabs({
  items,
  variant = "tabs",
  trailingItems = [],
  trailing,
}: {
  items: ReadonlyArray<AppRailItem>;
  /** "footer": one row of 28px icon buttons at the bottom of the card (workspace redesign). */
  variant?: "tabs" | "footer";
  /** Footer only: destinations at the right end (Settings). */
  trailingItems?: ReadonlyArray<AppRailItem>;
  /** Footer only: extra controls before the trailing destinations (update, beta, debug). */
  trailing?: ReactNode;
}) {
  const { t } = useTranslation();
  if (variant === "footer") {
    return (
      <nav
        aria-label={t("common:primary")}
        className="flex shrink-0 items-center justify-between gap-1 p-2 font-system-ui"
      >
        <div className="flex items-center gap-1">
          {items.map((item) => (
            <SidebarNavTab key={item.id} item={item} variant="footer" />
          ))}
        </div>
        <div className="flex items-center gap-1">
          {trailing}
          {trailingItems.map((item) => (
            <SidebarNavTab key={item.id} item={item} variant="footer" />
          ))}
        </div>
      </nav>
    );
  }
  return (
    <nav
      aria-label={t("common:primary")}
      className="mx-2 mt-2 mb-0.5 grid shrink-0 grid-cols-4 gap-0.5 rounded-(--radius-input) bg-[var(--color-background-control-opaque)] p-[3px] font-system-ui"
    >
      {items.map((item) => (
        <SidebarNavTab key={item.id} item={item} />
      ))}
    </nav>
  );
}
