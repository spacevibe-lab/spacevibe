// FILE: useOpenNewProjectPicker.ts
// Purpose: The one way to add a project: open a new-thread page with the New project picker open.
//          Every former Create project entry (sidebar "+", rail, ⌘K, keybinding, remote workspace,
//          first run, terminal thread) calls this.
// Layer: Web hook

import type { SpaceId } from "@spacevibe/contracts";

import { appHistory } from "../appNavigation";
import { delegateAddProjectToHost } from "../lib/hosts/workspaceFrame";
import { useNewProjectPickerRequestStore } from "../newProjectPickerRequestStore";
import { toastManager } from "../components/ui/toast";
import { useHandleNewChat } from "./useHandleNewChat";
import { useStableCallback } from "./useStableCallback";

export interface OpenNewProjectPickerInput {
  /** The Space the picked project is filed in. Without it the Space active at pick time is used. */
  spaceId?: SpaceId | null;
  /** The computer the picker starts on. Without it, this computer. */
  computerId?: string;
}

/** The computer of the remote workspace on screen, so "+" there adds to that computer. */
function readRouteComputerId(): string | undefined {
  const { pathname, search } = appHistory.location;
  if (pathname !== "/remote") return undefined;
  return new URLSearchParams(search).get("environment") ?? undefined;
}

export function useOpenNewProjectPicker() {
  const { handleNewChat } = useHandleNewChat();
  return useStableCallback(async (input: OpenNewProjectPickerInput = {}): Promise<void> => {
    // Inside a remote workspace frame the host owns the picker.
    if (delegateAddProjectToHost()) return;
    // Read before the new page replaces the route.
    const computerId = input.computerId ?? readRouteComputerId();
    // The home-chat draft needs no project, so this works with zero projects.
    const result = await handleNewChat();
    if (!result.ok || !result.threadId) {
      toastManager.add({
        type: "error",
        title: "Could not open the project picker",
        description: result.ok ? "Try again in a moment." : result.error,
      });
      return;
    }
    useNewProjectPickerRequestStore.getState().open({
      threadId: result.threadId,
      ...(input.spaceId !== undefined ? { spaceId: input.spaceId } : {}),
      ...(computerId !== undefined ? { computerId } : {}),
    });
  });
}
