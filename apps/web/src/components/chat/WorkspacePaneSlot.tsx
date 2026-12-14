// FILE: WorkspacePaneSlot.tsx
// Purpose: The right dock's Environment, Hub and Library tab bodies. Each is an empty element
//          that ChatView fills with the existing panel through a portal (workspacePaneSlots.ts),
//          so the panels keep their single owner instead of being rebuilt for the dock.
// Layer: Chat right-dock UI (dev-only workspace right-panel switch)
// Exports: WorkspacePaneSlot

import { useCallback } from "react";

import {
  type WorkspacePaneSlotKind,
  useWorkspacePaneSlotStore,
  workspacePaneSlotKey,
} from "./workspacePaneSlots";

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
      className="flex h-full min-h-0 w-full min-w-0"
      data-workspace-pane-slot={props.kind}
    />
  );
}
