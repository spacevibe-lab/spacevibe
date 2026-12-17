import { describe, expect, it } from "vitest";

import { CONFIRM_TEXT_LIMITS } from "@spacevibe/contracts";

import {
  clipConfirmRequest,
  confirmRequestFromLegacyMessage,
  confirmRequestFromMessage,
} from "./confirmRequest";

describe("confirmRequestFromMessage", () => {
  it("splits the first line from the rest", () => {
    expect(
      confirmRequestFromMessage("Quit SpaceVibe?\nChats keep running.", { confirmLabel: "Quit" }),
    ).toEqual({ title: "Quit SpaceVibe?", body: "Chats keep running.", confirmLabel: "Quit" });
  });

  it("splits a one-line message after its question", () => {
    expect(
      confirmRequestFromMessage("Delete it? This cannot be undone.", { confirmLabel: "Delete" }),
    ).toEqual({ title: "Delete it?", body: "This cannot be undone.", confirmLabel: "Delete" });
  });

  it("gives a plain message the legacy verb", () => {
    expect(confirmRequestFromLegacyMessage("Quit?").confirmLabel).toBe("Confirm");
  });
});

describe("clipConfirmRequest", () => {
  it("keeps a request within its caps and leaves short text alone", () => {
    const short = { title: "Delete?", confirmLabel: "Delete" };
    expect(clipConfirmRequest(short)).toEqual(short);
    const clipped = clipConfirmRequest({
      title: "t".repeat(5_000),
      body: "b".repeat(9_000),
      item: { kind: "path", path: "/p".repeat(5_000), branch: "x".repeat(300) },
      confirmLabel: "c".repeat(200),
      cancelLabel: "n".repeat(200),
    });
    expect(clipped.title).toHaveLength(CONFIRM_TEXT_LIMITS.title);
    expect(clipped.title.endsWith("…")).toBe(true);
    expect(clipped.body).toHaveLength(CONFIRM_TEXT_LIMITS.body);
    expect(clipped.confirmLabel).toHaveLength(CONFIRM_TEXT_LIMITS.label);
    expect(clipped.cancelLabel).toHaveLength(CONFIRM_TEXT_LIMITS.label);
    expect(clipped.item?.kind === "path" && clipped.item.path).toHaveLength(
      CONFIRM_TEXT_LIMITS.path,
    );
    expect(clipped.item?.branch).toHaveLength(CONFIRM_TEXT_LIMITS.branch);
  });

  it("never splits a surrogate pair at the cut", () => {
    const clipped = clipConfirmRequest({
      title: "😀".repeat(2_000),
      confirmLabel: "OK",
    });
    expect(clipped.title.length).toBeLessThanOrEqual(CONFIRM_TEXT_LIMITS.title);
    expect(clipped.title.slice(0, -1)).not.toMatch(/[\ud800-\udbff]$/);
  });
});
