// FILE: editorRailStore.ts
// Purpose: The editor view's Files / Diff / Search items for the sidebar's top nav row.
//          The editor workspace publishes them while it is mounted; the nav row
//          renders them as a group after the fixed items. While the sidebar is
//          collapsed the editor shows its own activity bar instead.
// Layer: Web UI store (per window, not persisted)
// Exports: useEditorRailStore, EditorRailItem

import type { ComponentType } from "react";
import { create } from "zustand";

import type { EditorActivityBarItem } from "./lib/editorCenterMode";

export interface EditorRailItem {
  readonly id: EditorActivityBarItem;
  readonly glyph: ComponentType<{ className?: string }>;
  readonly label: string;
  readonly active: boolean;
  readonly onSelect: () => void;
}

interface EditorRailState {
  /** Null while no editor view is mounted. */
  items: ReadonlyArray<EditorRailItem> | null;
  publish: (items: ReadonlyArray<EditorRailItem>) => void;
  clear: () => void;
}

export const useEditorRailStore = create<EditorRailState>((set) => ({
  items: null,
  publish: (items) => set({ items }),
  clear: () => set({ items: null }),
}));
