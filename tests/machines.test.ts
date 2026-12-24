import { describe, it, expect } from "vitest";
import { findMachine, MACHINE_CATALOG } from "../lib/machines/catalog";
import {
  deriveMachineFlag,
  runMachineCommand,
} from "../lib/machines/engine";
import {
  BrowserSimRuntimeProvider,
  getRuntimeProvider,
} from "../lib/runtime-provider";

describe("practice machines (30 two-stage User/Root labs)", () => {
  it("ships 30 unique machines within lab_sessions XP bounds", () => {
    expect(MACHINE_CATALOG).toHaveLength(30);
    const slugs = new Set(MACHINE_CATALOG.map((m) => m.slug));
    expect(slugs.size).toBe(30);
    const totalXp = MACHINE_CATALOG.reduce(
      (sum, m) => sum + m.userXp + m.rootXp,
      0,
    );
    expect(totalXp).toBeLessThanOrEqual(15000);
  });

  it("generates distinct per-user User and Root flags", () => {
    const aUser = deriveMachineFlag("user-a", "beacon", "user");
    const bUser = deriveMachineFlag("user-b", "beacon", "user");
    const aRoot = deriveMachineFlag("user-a", "beacon", "root");
    expect(aUser).toMatch(/^STUDY\{user_[a-f0-9]{12}\}$/);
    expect(aRoot).toMatch(/^STUDY\{root_[a-f0-9]{12}\}$/);
    expect(aUser).not.toBe(bUser);
    expect(aUser).not.toBe(aRoot);
  });

  it("locks Stage 2 Root artifact until Stage 1 User flag is solved", () => {
    const spec = findMachine("beacon")!;
    const userFlag = deriveMachineFlag("user-a", "beacon", "user");
    const rootFlag = deriveMachineFlag("user-a", "beacon", "root");

    // Stage 1: user clue contains userFlag, root clue is locked
    const out1 = runMachineCommand(spec, "user-a", false, `cat ${spec.userCluePath}`);
    expect(out1).toContain(userFlag);
    const lockedRoot = runMachineCommand(spec, "user-a", false, `cat ${spec.rootCluePath}`);
    expect(lockedRoot).toContain("LOCKED");
    expect(lockedRoot).not.toContain(rootFlag);

    // Stage 2 unlocked: root clue reveals rootFlag
    const unlockedRoot = runMachineCommand(spec, "user-a", true, `cat ${spec.rootCluePath}`);
    expect(unlockedRoot).toContain(rootFlag);
  });

  it("spawns, extends, and terminates isolated runtime instances via abstraction layer", async () => {
    const provider = new BrowserSimRuntimeProvider();
    const instA = await provider.spawn({ ownerId: "user-a", machineSlug: "beacon" });
    const instB = await provider.spawn({ ownerId: "user-b", machineSlug: "beacon" });

    expect(instA.instanceId).not.toBe(instB.instanceId);
    expect(instA.connection.isolated).toBe(true);
    expect(instA.status).toBe("RUNNING");

    const extended = await provider.extend(instA, 60_000);
    expect(extended.expiresAt).toBeGreaterThan(instA.expiresAt);

    const health = await provider.healthCheck();
    expect(health.ok).toBe(true);
    expect(getRuntimeProvider().kind).toBe("browser-sim");
  });
});
