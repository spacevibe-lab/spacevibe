import { afterEach, describe, expect, it } from "vitest";

import {
  selectWorkspacePaneAvailability,
  selectWorkspacePaneSlot,
  useWorkspacePaneSlotStore,
  workspacePaneSlotKey,
} from "./workspacePaneSlots";

afterEach(() => {
  useWorkspacePaneSlotStore.setState(useWorkspacePaneSlotStore.getInitialState(), true);
});

// The store only compares element identity, so plain objects stand in for DOM nodes.
const element = (name: string) => ({ name }) as unknown as HTMLElement;

describe("workspace pane slots", () => {
  it("releases a slot only while it still points at the element releasing it", () => {
    const store = useWorkspacePaneSlotStore.getState();
    const key = workspacePaneSlotKey("thread-a", "environment");
    const first = element("first");
    const second = element("second");
    store.setSlot(key, first);
    store.setSlot(key, second);
    // The first mount's cleanup runs after the second mount took the slot.
    store.releaseSlot(key, first);
    expect(
      selectWorkspacePaneSlot("thread-a", "environment")(useWorkspacePaneSlotStore.getState()),
    ).toBe(second);
    store.releaseSlot(key, second);
    expect(
      selectWorkspacePaneSlot("thread-a", "environment")(useWorkspacePaneSlotStore.getState()),
    ).toBeNull();
  });

  it("keeps slots per thread and kind", () => {
    const store = useWorkspacePaneSlotStore.getState();
    store.setSlot(workspacePaneSlotKey("thread-a", "hub"), element("hub-a"));
    const state = useWorkspacePaneSlotStore.getState();
    expect(selectWorkspacePaneSlot("thread-b", "hub")(state)).toBeNull();
    expect(selectWorkspacePaneSlot("thread-a", "library")(state)).toBeNull();
  });

  it("publishes and clears what a thread can offer, without churn on equal values", () => {
    const store = useWorkspacePaneSlotStore.getState();
    expect(
      selectWorkspacePaneAvailability("thread-a")(useWorkspacePaneSlotStore.getState()),
    ).toEqual({
      environment: false,
      hub: false,
    });
    store.setAvailability("thread-a", { environment: true, hub: true });
    const published = useWorkspacePaneSlotStore.getState().availabilityByThreadId;
    store.setAvailability("thread-a", { environment: true, hub: true });
    expect(useWorkspacePaneSlotStore.getState().availabilityByThreadId).toBe(published);
    store.setAvailability("thread-a", null);
    expect(useWorkspacePaneSlotStore.getState().availabilityByThreadId["thread-a"]).toBeUndefined();
  });
});
