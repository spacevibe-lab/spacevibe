import { assert, describe, it } from "vitest";
import {
  DEFAULT_TOAST_TIMEOUT_MS,
  islandMustCollapseForStage,
  resolveIslandMessageVisibility,
  shouldRunVisibleToastAutoDismiss,
  shouldUseCompactToast,
  withDefaultToastTimeout,
} from "./toast.logic";

describe("shouldUseCompactToast", () => {
  it("uses the compact layout for a plain toast", () => {
    assert.equal(shouldUseCompactToast({ data: {} }), true);
  });

  it("honors the contextual override even with copyable items", () => {
    assert.equal(
      shouldUseCompactToast({
        data: {
          compactContextual: true,
          copyItems: [{ label: "path", text: "/tmp" }],
        },
      }),
      true,
    );
  });

  it("renders expanded when the toast has copyable items or actions", () => {
    assert.equal(
      shouldUseCompactToast({
        data: { copyItems: [{ label: "path", text: "/tmp" }] },
      }),
      false,
    );
    assert.equal(shouldUseCompactToast({ data: { copyText: "x" } }), false);
    assert.equal(shouldUseCompactToast({ actionProps: {} }), false);
    assert.equal(shouldUseCompactToast({ data: { secondaryActionProps: {} } }), false);
  });

  it("keeps an empty copy item list compact", () => {
    assert.equal(shouldUseCompactToast({ data: { copyItems: [] } }), true);
  });
});

describe("shouldRunVisibleToastAutoDismiss", () => {
  it("also pauses for explicit, visibility, and window-focus gates", () => {
    assert.equal(
      shouldRunVisibleToastAutoDismiss({
        paused: true,
        documentVisible: true,
        windowFocused: true,
        toastFocused: false,
      }),
      false,
    );
    assert.equal(
      shouldRunVisibleToastAutoDismiss({
        paused: false,
        documentVisible: false,
        windowFocused: true,
        toastFocused: false,
      }),
      false,
    );
    assert.equal(
      shouldRunVisibleToastAutoDismiss({
        paused: false,
        documentVisible: true,
        windowFocused: false,
        toastFocused: false,
      }),
      false,
    );
  });
});

describe("withDefaultToastTimeout", () => {
  it("lets info toasts close after the 8 second default", () => {
    assert.equal(DEFAULT_TOAST_TIMEOUT_MS, 8_000);
    assert.deepEqual(withDefaultToastTimeout({ type: "info", title: "Saved" }), {
      type: "info",
      title: "Saved",
    });
  });

  it("keeps an error toast until it is dismissed", () => {
    assert.equal(
      withDefaultToastTimeout<{ type: string; timeout?: number }>({ type: "error" }).timeout,
      0,
    );
  });

  it("keeps a timeout the caller set on an error toast", () => {
    assert.equal(withDefaultToastTimeout({ type: "error", timeout: 3_000 }).timeout, 3_000);
    assert.equal(withDefaultToastTimeout({ type: "error", timeout: undefined }).timeout, undefined);
  });
});

describe("resolveIslandMessageVisibility", () => {
  const messages = (count: number) => Array.from({ length: count }, () => ({}));

  it("shows up to two messages in full", () => {
    const result = resolveIslandMessageVisibility(messages(2), {
      expanded: false,
      stageCollapsed: false,
    });
    assert.deepEqual(result, { visible: [true, true], hiddenCount: 0 });
  });

  it("collapses the third and later messages behind a count", () => {
    const result = resolveIslandMessageVisibility(messages(5), {
      expanded: false,
      stageCollapsed: false,
    });
    assert.deepEqual(result, { visible: [true, true, false, false, false], hiddenCount: 3 });
  });

  it("shows every message once expanded", () => {
    const result = resolveIslandMessageVisibility(messages(4), {
      expanded: true,
      stageCollapsed: false,
    });
    assert.equal(result.hiddenCount, 0);
  });

  it("shows only the newest when a dialog needs the room, even if expanded", () => {
    const result = resolveIslandMessageVisibility(messages(3), {
      expanded: true,
      stageCollapsed: true,
    });
    assert.deepEqual(result, { visible: [true, false, false], hiddenCount: 2 });
  });

  it("keeps a closing message rendered and out of the count", () => {
    const result = resolveIslandMessageVisibility([{}, {}, { transitionStatus: "ending" }, {}], {
      expanded: false,
      stageCollapsed: false,
    });
    assert.deepEqual(result, { visible: [true, true, true, false], hiddenCount: 1 });
  });
});

describe("islandMustCollapseForStage", () => {
  it("keeps the stack when the dialog and its padding fit above it", () => {
    assert.equal(islandMustCollapseForStage({ islandTopPx: 400, dialogHeightPx: 360 }), false);
  });

  it("collapses when the dialog is taller than the space above", () => {
    assert.equal(islandMustCollapseForStage({ islandTopPx: 400, dialogHeightPx: 380 }), true);
  });

  it("collapses when the stage squeezed the dialog to the space above", () => {
    assert.equal(islandMustCollapseForStage({ islandTopPx: 400, dialogHeightPx: 368 }), true);
  });

  it("ignores a missing dialog", () => {
    assert.equal(islandMustCollapseForStage({ islandTopPx: 10, dialogHeightPx: 0 }), false);
  });
});
