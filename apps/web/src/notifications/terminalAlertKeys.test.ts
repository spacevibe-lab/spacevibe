import { beforeEach, describe, expect, it, vi } from "vitest";

describe("terminalAlertEventKey", () => {
  beforeEach(() => {
    vi.resetModules();
  });

  const loadClient = async () => {
    vi.resetModules();
    return import("./terminalAlertKeys");
  };
  const asked = (createdAt: string) =>
    ({
      threadId: "thread-a",
      terminalId: "terminal-1",
      state: "attention",
      createdAt,
    }) as const;
  const source = { threadId: "thread-a", terminalId: "terminal-1" };

  it("gives two clients the same key for one terminal event", async () => {
    const first = await loadClient();
    const second = await loadClient();
    first.noteTerminalAlertEvent(asked("2026-12-22T09:00:00.000Z"));
    second.noteTerminalAlertEvent(asked("2026-12-22T09:00:00.000Z"));
    expect(first.terminalAlertEventKey(source, "attention")).toBe(
      second.terminalAlertEventKey(source, "attention"),
    );
  });

  it("gives a terminal that asks again seconds later a new key", async () => {
    const client = await loadClient();
    client.noteTerminalAlertEvent(asked("2026-12-22T09:00:00.000Z"));
    const first = client.terminalAlertEventKey(source, "attention");
    client.noteTerminalAlertEvent(asked("2026-12-22T09:00:10.000Z"));
    expect(client.terminalAlertEventKey(source, "attention")).not.toBe(first);
  });

  it("keeps a finished event from changing the key of a question", async () => {
    const client = await loadClient();
    client.noteTerminalAlertEvent(asked("2026-12-22T09:00:00.000Z"));
    const question = client.terminalAlertEventKey(source, "attention");
    client.noteTerminalAlertEvent({ ...asked("2026-12-22T09:00:05.000Z"), state: "review" });
    expect(client.terminalAlertEventKey(source, "attention")).toBe(question);
  });

  it("never reuses a key when the event is unknown", async () => {
    const client = await loadClient();
    expect(client.terminalAlertEventKey(source, "review")).not.toBe(
      client.terminalAlertEventKey(source, "review"),
    );
  });
});
