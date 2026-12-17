// FILE: newProjectPickerRequestStore.ts
// Purpose: Carries "open the New project picker on this new-thread page" from an entry point (the
//          sidebar "+", ⌘K, a keybinding, a remote workspace) to the page's composer, with the
//          Space and the computer the entry asked for.
// Layer: Web UI state

import type { SpaceId, ThreadId } from "@spacevibe/contracts";
import { create } from "zustand";

export interface NewProjectPickerRequest {
  readonly id: number;
  /** The new-thread page (a draft) the picker belongs to. */
  readonly threadId: ThreadId;
  /** The Space the picked project is filed in; absent means the Space active at pick time. */
  readonly spaceId?: SpaceId | null;
  /** The computer the picker starts on; absent means this computer. */
  readonly computerId?: string;
  /** True once the page has opened the picker, so coming back to the page does not reopen it. */
  readonly opened: boolean;
}

interface NewProjectPickerRequestStore {
  request: NewProjectPickerRequest | null;
  nextId: number;
  open: (input: Omit<NewProjectPickerRequest, "id" | "opened">) => void;
  markOpened: (id: number) => void;
}

export const useNewProjectPickerRequestStore = create<NewProjectPickerRequestStore>((set, get) => ({
  request: null,
  nextId: 1,
  open: (input) => {
    const id = get().nextId;
    set({ request: { ...input, id, opened: false }, nextId: id + 1 });
  },
  markOpened: (id) =>
    set((state) =>
      state.request?.id === id ? { request: { ...state.request, opened: true } } : state,
    ),
}));
