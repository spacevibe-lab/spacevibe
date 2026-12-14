// FILE: workspacePaneSlots.ts
// Purpose: Hands the right dock's Environment, Hub and Library tabs to ChatView, which owns
//          their state. The dock renders an empty slot element per tab; ChatView portals the
//          existing panel into it. ChatView also publishes which of these tabs a thread can
//          offer, so the dock's `+` menu lists only those.
// Layer: Chat right-dock UI state (dev-only workspace right-panel switch)
// Exports: slot store, slot key helper, availability selector

import { create } from "zustand";

export type WorkspacePaneSlotKind = "environment" | "hub" | "library";

export interface WorkspacePaneAvailability {
  /** The thread shows Environment (not the editor rail or a hidden header). */
  readonly environment: boolean;
  /** A hub (group) chat: Hub and Library are offered. */
  readonly hub: boolean;
}

interface WorkspacePaneSlotStore {
  slots: Record<string, HTMLElement | undefined>;
  availabilityByThreadId: Record<string, WorkspacePaneAvailability | undefined>;
  setSlot: (key: string, element: HTMLElement) => void;
  /** Clears a slot only while it still points at `element` (a newer mount may own it). */
  releaseSlot: (key: string, element: HTMLElement) => void;
  setAvailability: (threadId: string, availability: WorkspacePaneAvailability | null) => void;
}

export function workspacePaneSlotKey(threadId: string, kind: WorkspacePaneSlotKind): string {
  return `${threadId}:${kind}`;
}

export const useWorkspacePaneSlotStore = create<WorkspacePaneSlotStore>()((set, get) => ({
  slots: {},
  availabilityByThreadId: {},
  setSlot: (key, element) => {
    if (get().slots[key] === element) return;
    set((store) => ({ slots: { ...store.slots, [key]: element } }));
  },
  releaseSlot: (key, element) => {
    if (get().slots[key] !== element) return;
    set((store) => {
      const slots = { ...store.slots };
      delete slots[key];
      return { slots };
    });
  },
  setAvailability: (threadId, availability) => {
    const current = get().availabilityByThreadId[threadId] ?? null;
    if (
      current === availability ||
      (current !== null &&
        availability !== null &&
        current.environment === availability.environment &&
        current.hub === availability.hub)
    ) {
      return;
    }
    set((store) => {
      const availabilityByThreadId = { ...store.availabilityByThreadId };
      if (availability) availabilityByThreadId[threadId] = availability;
      else delete availabilityByThreadId[threadId];
      return { availabilityByThreadId };
    });
  },
}));

const NO_AVAILABILITY: WorkspacePaneAvailability = { environment: false, hub: false };

export function selectWorkspacePaneAvailability(threadId: string) {
  return (store: WorkspacePaneSlotStore): WorkspacePaneAvailability =>
    store.availabilityByThreadId[threadId] ?? NO_AVAILABILITY;
}

export function selectWorkspacePaneSlot(threadId: string, kind: WorkspacePaneSlotKind) {
  const key = workspacePaneSlotKey(threadId, kind);
  return (store: WorkspacePaneSlotStore): HTMLElement | null => store.slots[key] ?? null;
}
