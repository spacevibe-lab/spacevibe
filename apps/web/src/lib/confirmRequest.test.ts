import { describe, expect, it } from "vitest";

import {
  confirmRequestFromLegacyMessage,
  confirmRequestFromMessage,
  splitPathAfterSlashes,
} from "./confirmRequest";

describe("confirmRequestFromMessage", () => {
  it("splits the first line from the rest and keeps the words", () => {
    expect(
      confirmRequestFromMessage('Delete "Demo"?\n\nThis removes it forever.', {
        confirmLabel: "Delete thread",
        destructive: true,
      }),
    ).toEqual({
      title: 'Delete "Demo"?',
      body: "This removes it forever.",
      confirmLabel: "Delete thread",
      destructive: true,
    });
  });

  it("splits a one-line message after its question", () => {
    expect(
      confirmRequestFromMessage("Delete this comment thread? This cannot be undone.", {
        confirmLabel: "Delete comment",
      }),
    ).toEqual({
      title: "Delete this comment thread?",
      body: "This cannot be undone.",
      confirmLabel: "Delete comment",
    });
  });

  it("leaves a lone question without a body", () => {
    expect(confirmRequestFromMessage("Delete “Work”?", { confirmLabel: "Delete space" })).toEqual({
      title: "Delete “Work”?",
      confirmLabel: "Delete space",
    });
  });

  it("gives a plain string the legacy label", () => {
    expect(confirmRequestFromLegacyMessage("Quit?").confirmLabel).toBe("Confirm");
  });
});

describe("splitPathAfterSlashes", () => {
  it("breaks after each slash and keeps the full path", () => {
    const parts = splitPathAfterSlashes("/Users/me/work/app");
    expect(parts).toEqual(["/", "Users/", "me/", "work/", "app"]);
    expect(parts.join("")).toBe("/Users/me/work/app");
  });

  it("handles a trailing slash and an empty path", () => {
    expect(splitPathAfterSlashes("a/b/")).toEqual(["a/", "b/"]);
    expect(splitPathAfterSlashes("")).toEqual([]);
  });
});
