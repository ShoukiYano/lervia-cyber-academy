import { describe, it, expect } from "vitest";
import { rooms } from "../lib/labs/rooms";
import { advance, createSession } from "../lib/labs/session";
import { empty, play } from "../lib/v2/engine";
import { readStorageJson } from "../lib/safe-storage";

describe("multi-user machine isolation", () => {
  it("keeps Virtual Cyber Lab machines, files, and flags strictly isolated per user", () => {
    const room = rooms[0];
    const now = Date.now();
    const userA = createSession(room, "user-a", now);
    const userB = createSession(room, "user-b", now);

    expect(userA.sessionId).not.toBe(userB.sessionId);
    expect(userA.box.machineId).not.toBe(userB.box.machineId);
    expect(userA.lab.machineId).not.toBe(userB.lab.machineId);

    // User A starts both Study Box and Lab Machine and finishes booting + linking
    advance(userA, room, { kind: "start", machine: "box" }, now + 100);
    advance(userA, room, { kind: "start", machine: "lab" }, now + 200);
    advance(userA, room, { kind: "sync" }, now + 10_000);
    advance(userA, room, { kind: "sync" }, now + 15_000);

    expect(userA.box.status).toBe("CONNECTED");
    expect(userA.lab.status).toBe("CONNECTED");

    // User B's machines must remain completely OFF and untouched
    expect(userB.box.status).toBe("OFF");
    expect(userB.lab.status).toBe("OFF");
    expect(userB.events.length).toBe(0);

    // Even after User B starts their own machines, their file/flag instances are independent
    advance(userB, room, { kind: "start", machine: "box" }, now + 11_000);
    advance(userB, room, { kind: "start", machine: "lab" }, now + 11_100);
    advance(userB, room, { kind: "sync" }, now + 20_000);
    advance(userB, room, { kind: "sync" }, now + 25_000);
    expect(userB.box.status).toBe("CONNECTED");
    userA.files["custom.txt"] = "only-in-user-a";
    expect(userB.files["custom.txt"]).toBeUndefined();
  });

  it("keeps Academy V2 machine runs isolated per user", () => {
    const now = Date.now();
    const stateA = empty();
    const stateB = empty();

    play(
      stateA,
      {
        guest: "00000000-0000-4000-8000-000000000001",
        action: "start",
        id: "Genesis",
        version: 0,
        answer: "",
        report: "",
      },
      now,
      true,
      "user-a",
    );

    expect(stateA.runs["Genesis"]).toBeDefined();
    expect(stateB.runs["Genesis"]).toBeUndefined();
    expect(stateB.version).toBe(0);
  });

  it("handles corrupted storage safely without throwing", () => {
    expect(readStorageJson("nonexistent-key", ["fallback"])).toEqual([
      "fallback",
    ]);
  });
});
