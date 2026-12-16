// FILE: composerTiles.ts
// Purpose: The workspace composer's controls (DESIGN.md section 9): the context that turns
//   tiles on for the chat composer, which provides it, and the classes its controls share.
//   Controls other surfaces reuse (mic, permission, run-in, computer picker) stay plain
//   outside it.
// Layer: Chat composer presentation
// Exports: ComposerTilesProvider, useComposerTiles, tile class names

import { createContext, useContext } from "react";

import { cn } from "~/lib/utils";
import { buttonVariants } from "../ui/button";

// Read through context because some controls sit behind components that other surfaces
// reuse and that have no reason to know which composer they are in.
const ComposerTilesContext = createContext(false);

export const ComposerTilesProvider = ComposerTilesContext.Provider;

export function useComposerTiles(): boolean {
  return useContext(ComposerTilesContext);
}

/** A 28px tile with a label. Pair with `Button variant="tile" size="sm"`. */
export const COMPOSER_TILE_LABEL_CLASS_NAME =
  "h-7 min-w-0 gap-1.5 px-2 text-ui font-normal sm:h-7 sm:px-2 sm:text-ui [&_svg]:mx-0";

/** A 28px icon-only tile. Pair with `Button variant="tile" size="icon-sm"`. */
export const COMPOSER_TILE_ICON_CLASS_NAME = "size-7 sm:size-7";

/** The 32px square send and everything that takes its place. Pair with `variant="tile-send"`. */
export const COMPOSER_TILE_SEND_CLASS_NAME = "size-8 rounded-md sm:size-8";

/** A context tile holding a name: its own width while it fits, never squeezed under 120px
 *  before the row wraps, then the name ends in "…". */
export const COMPOSER_TILE_NAME_CLASS_NAME =
  "min-w-0 max-w-[max-content] shrink grow basis-[7.5rem]";

/** The fill inside a tile (effort pill, Fast badge): the open-item tone over the field. */
export const COMPOSER_TILE_INSET_CLASS_NAME =
  "flex h-5 shrink-0 items-center justify-center rounded-md [background-image:linear-gradient(var(--open-item),var(--open-item))] text-ui-sm text-[var(--color-text-foreground-secondary)]";

/** Tile classes for triggers that render their own element (menu and combobox triggers). */
export function composerTileTriggerClassName(className?: string): string {
  return cn(
    buttonVariants({ variant: "tile", size: "sm" }),
    COMPOSER_TILE_LABEL_CLASS_NAME,
    className,
  );
}

/** A tile that only states a value (a locked worktree, a read-only project). */
export const COMPOSER_TILE_STATIC_CLASS_NAME =
  "inline-flex h-7 min-w-0 items-center gap-1.5 rounded-md bg-[var(--color-background-control-opaque)] px-2 text-ui text-[var(--color-text-foreground)]";

/** The row of context tiles under the card: centred, wrapping before a name gets too short. */
export const WORKSPACE_CONTEXT_ROW_CLASS_NAME =
  "flex w-full min-w-0 flex-wrap items-center justify-center gap-1 px-1 pt-2";
