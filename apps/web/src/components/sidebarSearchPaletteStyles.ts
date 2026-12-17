// FILE: sidebarSearchPaletteStyles.ts
// Purpose: Class names of the sidebar command palette, shared by its modes and the
//          single-chat import that renders inside it.
// Layer: Web UI styles

// Palette skin of the ⌘K palette and the single-chat import inside it: 44px bare input at the
// bottom, settings-scale type, 28px rows with the menu-item radius, single keycap pills. The
// results list is column-reversed (the first result sits next to the input), so a group's label
// takes `order-1` to stay at its top and sticks there while rows pass under it.
export const PALETTE_INPUT_CLASS =
  "font-system-ui h-11 w-full min-w-0 bg-transparent px-3.5 text-ui-lg text-foreground outline-none placeholder:text-[var(--color-text-foreground-tertiary)]";
export const PALETTE_GROUP_LABEL_CLASS =
  "sticky top-0 z-10 order-1 flex items-center justify-between bg-popover px-2.5 pt-2 pb-1 font-normal text-ui-xs text-muted-foreground";
// Reversed so a group's first row is the one nearest the input; the sibling margin of the shared
// group is dropped because the list's gap spaces the groups.
export const PALETTE_GROUP_CLASS = "flex flex-col-reverse [[role=group]+&]:mt-0!";
export const PALETTE_LIST_CLASS = "flex shrink-0 flex-col-reverse gap-1 px-1.5 pt-1 pb-1";
// The scroller keeps its start at the bottom, so the rows next to the input are what shows first.
// Padding at the top clears the pinned group label when a row is scrolled into view.
export const PALETTE_SCROLLER_CLASS =
  "order-2 flex min-h-0 flex-col-reverse overflow-y-auto overscroll-contain scroll-pt-10 [scrollbar-width:thin]";
export const PALETTE_STATUS_ORDER_CLASS = "order-1";
export const PALETTE_ITEM_CLASS =
  "palette-row squircle min-h-7 cursor-pointer items-center gap-3 rounded-[var(--radius-menu-item)] px-2.5 py-0 text-foreground data-highlighted:bg-zinc-500/8 data-highlighted:text-foreground sm:min-h-7 dark:data-highlighted:bg-zinc-400/10";
export const PALETTE_ICON_CLASS = "size-3.5 shrink-0 text-muted-foreground";
export const PALETTE_TEXT_CLASS = "min-w-0 flex-1 truncate text-ui";
export const PALETTE_META_CLASS =
  "max-w-[45%] shrink-0 truncate text-ui-meta text-[var(--color-text-foreground-tertiary)]";
export const PALETTE_KBD_CLASS = "h-[17px] min-w-0 text-ui-xs";
export const PALETTE_STATUS_CLASS = "px-4 pt-1 pb-3 text-ui text-muted-foreground";
