import { SpaceId, ThreadId } from "@spacevibe/contracts";
import { afterEach, describe, expect, it } from "vitest";

import { useNewProjectPickerRequestStore } from "./newProjectPickerRequestStore";

const THREAD_ID = ThreadId.makeUnsafe("thread-home-draft");

afterEach(() => {
  useNewProjectPickerRequestStore.setState({ request: null });
});

describe("newProjectPickerRequestStore", () => {
  it("a request is consumed once, so a reused draft never sees it again", () => {
    const store = useNewProjectPickerRequestStore.getState();
    store.open({ threadId: THREAD_ID, spaceId: SpaceId.makeUnsafe("space-a"), computerId: "pc-1" });
    const request = useNewProjectPickerRequestStore.getState().request!;
    expect(request.threadId).toBe(THREAD_ID);

    useNewProjectPickerRequestStore.getState().consume(request.id);

    expect(useNewProjectPickerRequestStore.getState().request).toBeNull();
  });

  it("consuming an older request does not drop a newer one", () => {
    const store = useNewProjectPickerRequestStore.getState();
    store.open({ threadId: THREAD_ID });
    const first = useNewProjectPickerRequestStore.getState().request!;
    useNewProjectPickerRequestStore.getState().open({ threadId: THREAD_ID, computerId: "pc-2" });

    useNewProjectPickerRequestStore.getState().consume(first.id);

    expect(useNewProjectPickerRequestStore.getState().request).toMatchObject({
      computerId: "pc-2",
    });
  });
});
