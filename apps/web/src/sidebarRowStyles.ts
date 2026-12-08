// FILE: sidebarRowStyles.ts
// Purpose: Shared layout and interaction tokens for sidebar header/thread rows.
// Layer: Sidebar UI styling
// Exports: row dimension, radius, hover/active, header + thread row class names

import { cn } from "./lib/utils";
import { hoverRevealHideClassName, type HoverRevealGroup } from "./rowHoverReveal";

/** Compact sidebar row height shared by projects, threads, chats, and settings nav. */
export const SIDEBAR_ROW_HEIGHT_CLASS_NAME =
  "min-h-[var(--app-density-row-height,1.75rem)] h-[var(--app-density-row-height,1.75rem)]";

export const SIDEBAR_ROW_RADIUS_CLASS_NAME = "rounded-md";

export const SIDEBAR_ROW_PADDING_CLASS_NAME = "px-2 py-[var(--app-density-row-padding-y,0.125rem)]";

export const SIDEBAR_ROW_GAP_CLASS_NAME = "gap-[var(--app-density-row-gap,0.5rem)]";

export const SIDEBAR_ROW_TEXT_CLASS_NAME = "text-ui font-normal";

export const SIDEBAR_ROW_FOCUS_CLASS_NAME =
  "outline-hidden transition-colors focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[color:var(--color-border-focus)]";

export const SIDEBAR_ROW_HOVER_CLASS_NAME =
  "hover:bg-[var(--sidebar-accent)] hover:text-[var(--sidebar-accent-foreground)]";

export const SIDEBAR_ROW_ACTIVE_CLASS_NAME =
  "bg-[var(--sidebar-selected)] text-[var(--sidebar-accent-foreground)] hover:bg-[var(--sidebar-selected)] hover:text-[var(--sidebar-accent-foreground)]";

export const SIDEBAR_ROW_IDLE_TEXT_CLASS_NAME = "text-foreground";

/** A chat back from snooze and not yet opened: outlined so it stands out until read. */
export const SIDEBAR_ROW_SNOOZE_REMINDER_CLASS_NAME = "bg-info/8 ring-1 ring-info/50 ring-inset";

/**
 * Resting foreground for primary sidebar item labels and their accompanying
 * leading/pin icons (inactive thread name, project/folder name, folder + pin
 * glyphs). Sits just below the full-foreground active row so resting items read
 * clearly without competing with the selected thread.
 */
export const SIDEBAR_ROW_LABEL_TEXT_CLASS_NAME = "text-foreground";

/** A project's display name in sidebar project rows and headers. */
export const SIDEBAR_PROJECT_NAME_CLASS_NAME = [
  "min-w-0 flex-1 truncate font-system-ui text-ui font-normal",
  SIDEBAR_ROW_LABEL_TEXT_CLASS_NAME,
].join(" ");

/**
 * A control that takes over a header row's leading glyph slot (the project pin, a hub's
 * thread disclosure). Pair it with `sidebarHoverRevealHideClassName("project-header")` on
 * the resting glyph so the two swap in place.
 */
export const SIDEBAR_HEADER_LEADING_ACTION_CLASS_NAME =
  "sidebar-icon-button absolute left-2 top-1/2 z-20 inline-flex size-4 -translate-y-1/2 cursor-pointer items-center justify-center rounded-sm transition-opacity hover:text-foreground focus-visible:outline-hidden focus-visible:ring-1 focus-visible:ring-ring";

/** Keeps a leading-slot action hidden until its `group/project-header` row is hovered or focused. */
export const SIDEBAR_HEADER_LEADING_ACTION_REVEAL_CLASS_NAME =
  "pointer-events-none opacity-0 md:group-hover/project-header:pointer-events-auto md:group-hover/project-header:opacity-100 md:project-header-focus:pointer-events-auto md:project-header-focus:opacity-100 focus-visible:pointer-events-auto focus-visible:opacity-100";

/** Soft grey of the rail's resting glyphs. Glyphs only: as text it reads near 3:1. */
export const SIDEBAR_SECTION_LABEL_TONE_CLASS_NAME = "text-[var(--color-text-foreground-tertiary)]";

/** Section label ("Threads"/"Pinned" and settings "App"/"SpaceVibe"), on the full muted token. */
export const SIDEBAR_SECTION_LABEL_CLASS_NAME = "text-ui font-normal text-muted-foreground";

/** Empty-state line under a sidebar section ("No projects yet"). */
export const SIDEBAR_EMPTY_STATE_CLASS_NAME = "px-2 pt-4 text-center text-ui text-muted-foreground";

/** Project/chat/settings header rows and settings sidebar nav items. */
export const SIDEBAR_HEADER_ROW_CLASS_NAME = [
  "flex w-full min-w-0 cursor-pointer items-center text-left select-none",
  SIDEBAR_ROW_HEIGHT_CLASS_NAME,
  SIDEBAR_ROW_GAP_CLASS_NAME,
  SIDEBAR_ROW_RADIUS_CLASS_NAME,
  SIDEBAR_ROW_PADDING_CLASS_NAME,
  SIDEBAR_ROW_TEXT_CLASS_NAME,
  SIDEBAR_ROW_FOCUS_CLASS_NAME,
].join(" ");

/**
 * Thread rows nested under a project. Two stacked lines (title + status, then
 * agent + latest message) in a two-column grid so the status glyph pins to the
 * row's right edge on line 1 while the message spans the full width on line 2.
 * The row itself carries no padding or fill: `SIDEBAR_THREAD_ROW_OUTLINE_CLASS_NAME`
 * draws the selection/hover ring into the surrounding gap instead, so neither state
 * shifts the text.
 */
export const SIDEBAR_THREAD_ROW_BASE_CLASS_NAME = [
  "relative grid h-auto w-full translate-x-0 grid-cols-[minmax(0,1fr)_auto] items-center gap-x-2 gap-y-0.5 justify-start py-0 text-left select-none",
  "pl-8 pr-2 text-ui-lg",
  // The menu button's own fills, focus ring and overflow clip would hide the outline (D2, D8).
  "overflow-visible bg-transparent hover:bg-transparent active:bg-transparent data-[active=true]:bg-transparent focus-visible:ring-0 outline-hidden",
].join(" ");

/**
 * Thread row's selection/hover outline (D2): a pseudo-element 7px above and below the
 * row, reaching into the 16px list gap, and 9px left of the title (`pl-8` minus 9px).
 * It ends at the row's right edge, which `pr-2` keeps 8px past the status glyph.
 * `resolveThreadRowClassName` only recolors its border, so the text never shifts.
 */
export const SIDEBAR_THREAD_ROW_OUTLINE_CLASS_NAME =
  "before:absolute before:-inset-y-[7px] before:left-[23px] before:right-0 before:rounded-[10px] before:border before:border-transparent before:pointer-events-none before:transition-colors";

// Keyboard focus reads the same as hover (no separate focus ring), per the rulebook.
export const SIDEBAR_THREAD_ROW_HOVER_OUTLINE_CLASS_NAME =
  "hover:before:border-[var(--sidebar-border)] focus-visible:before:border-[var(--sidebar-border)]";

/** Selected/open row: a neutral line a step stronger than hover, never a fill or accent. */
export const SIDEBAR_THREAD_ROW_ACTIVE_OUTLINE_CLASS_NAME =
  "before:border-[color-mix(in_srgb,var(--sidebar-foreground)_18%,transparent)]";

/** Line 1 of a thread row (title + trailing status): fixed to the shared row height so
 * agent-created child-thread stems and chips (anchored to that CSS var) still land on it. */
export const SIDEBAR_THREAD_ROW_LINE1_CLASS_NAME = cn(
  "col-start-1 row-start-1 flex min-w-0 items-center gap-1.5",
  SIDEBAR_ROW_HEIGHT_CLASS_NAME,
);

/** Line 2 of a thread row: agent/provider logo + latest agent message, one line, ellipsis. */
export const SIDEBAR_THREAD_ROW_LINE2_CLASS_NAME =
  "col-span-2 row-start-2 flex min-w-0 items-center gap-1.5 text-ui-xs text-[var(--color-text-foreground-tertiary)]";

/** Left padding of a thread row (`pl-8` above), where its provider glyph starts. */
export const SIDEBAR_THREAD_ROW_PADDING_PX = 32;

/** Centres an absolutely placed control on a thread row's first line, at any row height. */
export const SIDEBAR_THREAD_ROW_FIRST_LINE_CENTER_CLASS_NAME =
  "top-[calc(var(--app-density-row-height,1.75rem)/2)]";

/** A parent's stem: one hairline hung from the glyph centre, never covering row content. */
export const SIDEBAR_CHILD_STEM_CLASS_NAME =
  "pointer-events-none absolute z-10 border-[color:var(--color-border-heavy)]";

/** Width of the child-count chip (`SidebarChildThreadsChip`) at one digit. */
export const SIDEBAR_CHILD_CHIP_WIDTH_PX = 18;

/** Gap between the child-count chip and the provider glyph it precedes. */
export const SIDEBAR_CHILD_CHIP_GAP_PX = 4;

/** Indent per level for agent-created child threads, under the parent's title. */
export const SIDEBAR_CHILD_INDENT_PX = 24;

/** Centre of a thread row's leading glyph from the row's content edge; stems hang from here. */
export const SIDEBAR_THREAD_GLYPH_CENTER_PX = 6;

/** Spacing between a header row and its nested thread list, and between thread rows. */
export const SIDEBAR_NESTED_LIST_GAP_CLASS_NAME = "gap-0.5";

export const SIDEBAR_NESTED_LIST_OFFSET_CLASS_NAME = "pt-0.5";

/** Sidebar row groups whose resting status fades to yield its slot to a hover toolbar. */
export type SidebarHoverRevealGroup = Exclude<HoverRevealGroup, "picker-row">;

/**
 * Fade a resting glyph out the moment its row reveals the hover action toolbar. A project
 * header (folder icon + run-status dot) and a thread row (meta chips, timestamp/status
 * slot, jump hint) both follow the shared rule in `rowHoverReveal.ts`; project headers
 * reveal on keyboard `focus-visible`, thread rows on any `focus-within`.
 */
export function sidebarHoverRevealHideClassName(group: SidebarHoverRevealGroup): string {
  return hoverRevealHideClassName(group);
}

export const SIDEBAR_HEADER_LABEL_CLASS_NAME = "truncate";
