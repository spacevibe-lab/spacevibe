import { describe, expect, it } from "vitest";

import { confirmRequestFromLegacyMessage, confirmRequestFromMessage } from "./confirmRequest";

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
