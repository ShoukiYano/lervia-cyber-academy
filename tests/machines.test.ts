import { describe, it, expect } from "vitest";
import { findMachine, MACHINE_CATALOG } from "../lib/machines/catalog";
import {
  deriveMachineFlag,
  explainTerminalError,
  runMachineCommand,
  runMachineCommandWithState,
} from "../lib/machines/engine";
import {
  DIAGNOSTIC_QUESTIONS,
  ONBOARDING_STEPS,
  POST_TEST_QUESTIONS,
  recommendTrackMessage,
  scoreDiagnostic,
  scorePostTest,
} from "../lib/onboarding";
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

    const vpn = await provider.getVpnProfile("user-a");
    expect(vpn.filename).toBe("study-academy-wg.conf");
    expect(vpn.subnet).toBe("10.10.0.0/16");
    expect(vpn.config).toContain("[Interface]");
    expect(vpn.config).toContain("AllowedIPs = 10.10.0.0/16");
    expect(await provider.issueWsTerminalUrl(instA)).toBeNull();
  });

  it("supports cd, pwd, relative cat, and nmap in interactive machine shell", () => {
    const spec = findMachine("beacon")!;
    const cdRes = runMachineCommandWithState(
      spec,
      "user-a",
      false,
      "cd /var/www/html",
    );
    expect(cdRes.cwd).toBe("/var/www/html");
    expect(cdRes.output).toBe("");

    const pwdRes = runMachineCommandWithState(
      spec,
      "user-a",
      false,
      "pwd",
      cdRes.cwd,
    );
    expect(pwdRes.output).toBe("/var/www/html");

    const catRes = runMachineCommandWithState(
      spec,
      "user-a",
      false,
      "cat backup.conf",
      cdRes.cwd,
    );
    expect(catRes.output).toContain("STUDY{user_");

    const nmapRes = runMachineCommandWithState(
      spec,
      "user-a",
      false,
      "nmap 10.10.42.186",
    );
    expect(nmapRes.output).toContain("80/tcp");
    expect(nmapRes.output).toContain("22/tcp");
  });

  it("scores beginner diagnostic and post-test and explains terminal errors in Japanese", () => {
    expect(ONBOARDING_STEPS).toHaveLength(5);
    const perfectAnswers = Object.fromEntries(
      DIAGNOSTIC_QUESTIONS.map((q) => [q.id, q.answer]),
    );
    const scored = scoreDiagnostic(perfectAnswers);
    expect(scored.score).toBe(DIAGNOSTIC_QUESTIONS.length);
    expect(recommendTrackMessage(0)).toContain("STEP 02");
    expect(recommendTrackMessage(5)).toContain("STEP 05");

    const postAnswers = Object.fromEntries(
      POST_TEST_QUESTIONS.map((q) => [q.id, q.answer]),
    );
    expect(scorePostTest(postAnswers).score).toBe(POST_TEST_QUESTIONS.length);

    expect(
      explainTerminalError("cat: missing.txt: No such file or directory"),
    ).toContain("やさしい解説");
    expect(explainTerminalError("foo: command not found")).toContain("help");
    expect(explainTerminalError("normal output")).toBeNull();
  });
});
