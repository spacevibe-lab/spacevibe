// FILE: WorkspacePaneSlot.tsx
// Purpose: The right dock's Environment tab body: an empty element that ChatView fills with the
//          existing panel through a portal (workspacePaneSlots.ts), so the panel keeps its single
//          owner instead of being rebuilt for the dock.
// Layer: Chat right-dock UI (dev-only workspace right-panel switch)
// Exports: WorkspacePaneSlot

import { useCallback } from "react";

import { cn } from "~/lib/utils";

import {
  type WorkspacePaneSlotKind,
  useWorkspacePaneSlotStore,
  workspacePaneSlotKey,
} from "./workspacePaneSlots";

// The Environment tab as drawn for the workspace redesign (DESIGN.md section 9): sections part by
// space rather than hairlines, section labels take the muted tone and the panel title is ink.
// Scoped to the slot so the floating overlay, which the switch-off path still uses, is unchanged.
const ENVIRONMENT_TAB_CLASS_NAME = cn(
  "[&_.environment-section-divider]:my-1.5 [&_.environment-section-divider]:border-transparent",
  "[&_.environment-panel-label]:text-muted-foreground",
  "[&_.environment-panel-title]:!font-medium [&_.environment-panel-title]:!text-foreground",
);

export function WorkspacePaneSlot(props: { threadId: string; kind: WorkspacePaneSlotKind }) {
  const key = workspacePaneSlotKey(props.threadId, props.kind);
  const ref = useCallback(
    (element: HTMLDivElement | null) => {
      if (!element) return;
      const store = useWorkspacePaneSlotStore.getState();
      store.setSlot(key, element);
      return () => useWorkspacePaneSlotStore.getState().releaseSlot(key, element);
    },
    [key],
  );
  return (
    <div
      ref={ref}
      className={cn(
        "flex h-full min-h-0 w-full min-w-0",
        props.kind === "environment" && ENVIRONMENT_TAB_CLASS_NAME,
      )}
      data-workspace-pane-slot={props.kind}
    />
  );
}
