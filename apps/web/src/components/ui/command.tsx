"use client";

import { Dialog as CommandDialogPrimitive } from "@base-ui/react/dialog";
import { SearchIcon } from "~/lib/icons";
import type * as React from "react";
import { cn } from "~/lib/utils";
import { ShortcutKbd } from "./kbd";
import {
  Autocomplete,
  AutocompleteCollection,
  AutocompleteEmpty,
  AutocompleteGroup,
  AutocompleteGroupLabel,
  AutocompleteInput,
  AutocompleteItem,
  AutocompleteList,
  AutocompleteSeparator,
  AutocompleteStatus,
} from "~/components/ui/autocomplete";

const CommandDialog = CommandDialogPrimitive.Root;

const CommandDialogPortal = CommandDialogPrimitive.Portal;

const CommandCreateHandle = CommandDialogPrimitive.createHandle;

function CommandDialogTrigger(props: CommandDialogPrimitive.Trigger.Props) {
  return <CommandDialogPrimitive.Trigger data-slot="command-dialog-trigger" {...props} />;
}

function CommandDialogBackdrop({ className, ...props }: CommandDialogPrimitive.Backdrop.Props) {
  return (
    <CommandDialogPrimitive.Backdrop
      className={cn(
        "fixed inset-0 z-50 bg-black/60 transition-all duration-200 data-ending-style:opacity-0 data-starting-style:opacity-0",
        className,
      )}
      data-slot="command-dialog-backdrop"
      {...props}
    />
  );
}

function CommandDialogViewport({ className, ...props }: CommandDialogPrimitive.Viewport.Props) {
  return (
    <CommandDialogPrimitive.Viewport
      className={cn(
        "fixed inset-0 z-50 flex flex-col items-center justify-center px-4 py-[max(--spacing(4),4vh)] sm:pb-[15vh]",
        className,
      )}
      data-slot="command-dialog-viewport"
      {...props}
    />
  );
}

// Shared popup surface for command palettes and palette-styled dialogs (e.g. the quit confirm):
// same bg, border, overlay, shadow and nested-dialog motion as the ⌘P palette.
const commandDialogPopupClassName =
  "palette-surface squircle -translate-y-[calc(1.25rem*var(--nested-dialogs))] relative row-start-2 flex max-h-105 min-h-0 w-full min-w-0 max-w-xl scale-[calc(1-0.1*var(--nested-dialogs))] flex-col rounded-[var(--radius-menu)] border border-[color:var(--color-border-light)] bg-[var(--color-background-surface-under)] text-[var(--color-text-foreground)] opacity-[calc(1-0.1*var(--nested-dialogs))] shadow-[shadow:var(--shadow-elevated)] outline-none transition-[scale,opacity,translate] duration-200 ease-in-out will-change-transform before:pointer-events-none before:absolute before:inset-0 before:rounded-[calc(var(--radius-menu)-1px)] before:bg-[var(--color-background-elevated-secondary)]/72 before:shadow-[0_1px_--theme(--color-black/4%)] data-nested:data-ending-style:translate-y-8 data-nested:data-starting-style:translate-y-8 data-nested-dialog-open:origin-top data-ending-style:scale-98 data-starting-style:scale-98 data-ending-style:opacity-0 data-starting-style:opacity-0 **:data-[slot=scroll-area-viewport]:data-has-overflow-y:pe-1 dark:before:shadow-[0_-1px_--theme(--color-white/6%)]";

// Palette that rises from the composer (⌘K). Where the composer is not on screen it rises from 16px
// above the bottom of the main column, centred at the composer's usual max width. Both read the
// variables `lib/mainColumnStage.ts` publishes; without them the frame falls back to the window.
const PALETTE_WINDOW_GAP = "1rem";
const PALETTE_BOTTOM_Y = `var(--composer-bottom, calc(var(--main-column-bottom, 100%) - ${PALETTE_WINDOW_GAP}))`;
const PALETTE_FALLBACK_WIDTH = `min(var(--app-chat-max-width, 46rem), calc(var(--main-column-width, 100%) - 2rem))`;

/** At most this tall; the list inside scrolls. */
export const COMPOSER_PALETTE_MAX_HEIGHT_PX = 504;

const composerPaletteStyle = {
  left: `var(--composer-left, calc(var(--main-column-left, 0px) + (var(--main-column-width, 100%) - ${PALETTE_FALLBACK_WIDTH}) / 2))`,
  width: `var(--composer-width, ${PALETTE_FALLBACK_WIDTH})`,
  bottom: `calc(100% - ${PALETTE_BOTTOM_Y})`,
  maxHeight: `min(${COMPOSER_PALETTE_MAX_HEIGHT_PX}px, calc(${PALETTE_BOTTOM_Y} - ${PALETTE_WINDOW_GAP}))`,
} satisfies React.CSSProperties;

// The popover fill at full opacity with a 1px ring, --shadow-dialog and --radius-dialog. The
// input is the first child and sits at the bottom (column-reverse), so DOM order is reading order
// from the input outward.
const composerPopupClassName =
  "absolute flex min-h-0 min-w-0 origin-bottom flex-col-reverse overflow-hidden rounded-[var(--radius-dialog)] border border-[color:var(--color-border)] bg-popover text-[var(--color-text-foreground)] shadow-[shadow:var(--shadow-dialog)] outline-none transition-[scale,opacity] duration-200 ease-in-out will-change-transform data-ending-style:scale-98 data-starting-style:scale-98 data-ending-style:opacity-0 data-starting-style:opacity-0";

function CommandDialogPopup({
  className,
  children,
  placement = "center",
  style,
  ...props
}: CommandDialogPrimitive.Popup.Props & {
  /** "center" is the classic centred palette; "composer" rises from the composer. */
  placement?: "center" | "composer";
}) {
  const fromComposer = placement === "composer";
  return (
    <CommandDialogPortal>
      <CommandDialogBackdrop />
      <CommandDialogViewport className={fromComposer ? "block p-0 sm:pb-0" : undefined}>
        <CommandDialogPrimitive.Popup
          className={cn(
            fromComposer ? composerPopupClassName : commandDialogPopupClassName,
            className,
          )}
          data-placement={placement}
          data-slot="command-dialog-popup"
          style={fromComposer ? { ...composerPaletteStyle, ...style } : style}
          {...props}
        >
          {children}
        </CommandDialogPrimitive.Popup>
      </CommandDialogViewport>
    </CommandDialogPortal>
  );
}

function Command({
  autoHighlight: autoHighlightProp,
  keepHighlight: keepHighlightProp,
  ...props
}: React.ComponentProps<typeof Autocomplete>) {
  const autoHighlight = autoHighlightProp ?? "always";
  const keepHighlight = keepHighlightProp ?? true;
  return (
    <Autocomplete
      autoHighlight={autoHighlight}
      inline
      keepHighlight={keepHighlight}
      open
      {...props}
    />
  );
}

function CommandInput({
  className,
  placeholder,
  ...props
}: React.ComponentProps<typeof AutocompleteInput>) {
  return (
    <div className="px-3 py-2">
      <AutocompleteInput
        autoFocus
        className={cn(
          "border-transparent! bg-transparent! shadow-none before:hidden has-focus-visible:ring-0",
          className,
        )}
        placeholder={placeholder}
        size="lg"
        startAddon={<SearchIcon />}
        {...props}
      />
    </div>
  );
}

function CommandList({ className, ...props }: React.ComponentProps<typeof AutocompleteList>) {
  return (
    <AutocompleteList
      className={cn("not-empty:scroll-py-1 not-empty:p-1", className)}
      data-slot="command-list"
      {...props}
    />
  );
}

// Caller-gated status/empty message for `mode="none"` palettes, where
// Autocomplete.Empty cannot self-gate (it needs Root's `items`). Renders a
// polite live region as a SIBLING of CommandList so non-option content never
// sits inside the listbox; keep it mounted and swap its children.
function CommandStatus({ className, ...props }: React.ComponentProps<typeof AutocompleteStatus>) {
  return (
    <AutocompleteStatus
      className={cn("p-1 font-normal", className)}
      data-slot="command-status"
      {...props}
    />
  );
}

function CommandEmpty({ className, ...props }: React.ComponentProps<typeof AutocompleteEmpty>) {
  return (
    <AutocompleteEmpty
      className={cn("not-empty:py-6", className)}
      data-slot="command-empty"
      {...props}
    />
  );
}

function CommandPanel({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      className={cn(
        "-mx-px not-has-[+[data-slot=command-footer]]:-mb-px relative min-h-0 rounded-t-lg not-has-[+[data-slot=command-footer]]:rounded-b-[var(--radius-menu)] border border-b-0 border-[color:var(--color-border-light)] bg-[var(--color-background-surface-under)] shadow-xs/5 [clip-path:inset(0_1px)] not-has-[+[data-slot=command-footer]]:[clip-path:inset(0_1px_1px_1px_round_0_0_calc(var(--radius-menu)-1px)_calc(var(--radius-menu)-1px))] before:pointer-events-none before:absolute before:inset-0 before:rounded-t-[calc(var(--radius-lg)-1px)] **:data-[slot=scroll-area-scrollbar]:mt-2",
        className,
      )}
      {...props}
    />
  );
}

function CommandGroup({ className, ...props }: React.ComponentProps<typeof AutocompleteGroup>) {
  return <AutocompleteGroup className={className} data-slot="command-group" {...props} />;
}

function CommandGroupLabel({
  className,
  ...props
}: React.ComponentProps<typeof AutocompleteGroupLabel>) {
  return (
    <AutocompleteGroupLabel className={className} data-slot="command-group-label" {...props} />
  );
}

function CommandCollection({ ...props }: React.ComponentProps<typeof AutocompleteCollection>) {
  return <AutocompleteCollection data-slot="command-collection" {...props} />;
}

function CommandItem({ className, ...props }: React.ComponentProps<typeof AutocompleteItem>) {
  return <AutocompleteItem className={cn("py-1", className)} data-slot="command-item" {...props} />;
}

function CommandSeparator({
  className,
  ...props
}: React.ComponentProps<typeof AutocompleteSeparator>) {
  return (
    <AutocompleteSeparator
      className={cn("my-2", className)}
      data-slot="command-separator"
      {...props}
    />
  );
}

function CommandShortcut({ className, children, ...props }: React.ComponentProps<"kbd">) {
  if (typeof children === "string") {
    return (
      <ShortcutKbd
        shortcutLabel={children}
        data-slot="command-shortcut"
        groupClassName={cn("ms-auto", className)}
        {...props}
      />
    );
  }
  return (
    <kbd
      className={cn(
        "ms-auto font-medium font-sans text-[var(--color-text-foreground-tertiary)] text-ui leading-snug tracking-widest",
        className,
      )}
      data-slot="command-shortcut"
      {...props}
    >
      {children}
    </kbd>
  );
}

function CommandFooter({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      className={cn(
        "flex items-center justify-between gap-2 rounded-b-[calc(var(--radius-menu)-1px)] border-t px-5 py-3 text-muted-foreground text-ui leading-snug",
        className,
      )}
      data-slot="command-footer"
      {...props}
    />
  );
}

export {
  commandDialogPopupClassName,
  CommandCreateHandle,
  Command,
  CommandCollection,
  CommandDialog,
  CommandDialogPopup,
  CommandDialogTrigger,
  CommandEmpty,
  CommandFooter,
  CommandGroup,
  CommandGroupLabel,
  CommandInput,
  CommandItem,
  CommandList,
  CommandPanel,
  CommandSeparator,
  CommandShortcut,
  CommandStatus,
};
