import { expect, it } from "vitest";
import {
  advanceShift,
  feeds,
  priority,
  updateShift,
  type ShiftAction,
} from "../lib/v2/shift";
import {
  traceFault,
  dutyFiles,
  dutyFleet,
  fleetAt,
} from "../lib/v2/duty-fleet";
import { play, empty, request } from "../lib/v2/engine";
import { initialRange, services, assignments } from "../lib/v2/range";
it("validates upstream dependency from the live topology", () => {
  const { get } = desk(1);
  const s = advanceShift(get(), 45000);
  const cmd = {
    op: "trace" as const,
    index: 5,
    version: 0,
    failed: 6,
    blocked: 7,
  };
  expect(() => traceFault(get(), cmd)).toThrow();
  expect(traceFault(s, { ...cmd, failed: 5 }).tickets[5].trace?.valid).toBe(
    false,
  );
  expect(traceFault(s, cmd).tickets[5].trace?.valid).toBe(true);
  expect(() => traceFault(s, cmd)).toThrow();
  expect(dutyFleet(s, 5).indirect).toContain(7);
});
it("preserves an existing range while duty state changes across a reload", () => {
  const state = empty();
  const prior = initialRange(0, 123);
  prior.off = [1, 5];
  prior.archive = "original snapshot";
  state.ranges = { 0: structuredClone(prior) };
  const run = (op: string, index: number, now: number) =>
    play(
      state,
      request.parse({
        guest: "183f4c0b-4909-48fb-8346-b709aeef61da",
        id: "soc1",
        action: "duty",
        duty: { op, index, version: state.version },
      }),
      now,
    );
  run("begin", 0, 1000);
  run("contain", 1, 2000);
  run("skip", 0, 3000);
  const restored = JSON.parse(JSON.stringify(state));
  expect(fleetAt(restored.shift, 0, 33000)?.impact).toEqual([]);
  expect(fleetAt(restored.shift, 0, 63000)?.impact).toEqual([4]);
  expect(state.ranges[0]).toEqual(prior);
});
function desk(index = 0) {
  let s = updateShift(undefined, { op: "begin", index, version: 0 }, 0);
  const run = (
    op: ShiftAction["op"],
    i: number,
    t: number,
    rank?: number,
    reason?: number,
  ) =>
    (s = updateShift(s, { op, index: i, rank, reason, version: 0 }, t * 1000));
  const at = (t: number, i = 1) => dutyFleet(advanceShift(s, t * 1000), i);
  return { run, at, get: () => s };
}
// The fourth shift requires a joint investigation, covered by correlation.test.ts.
for (const [index, feed] of feeds.slice(0,3).entries())
  for (const [i, a] of feed.entries()) {
    it(index + " " + a.title + " 同じ時刻の端末と構成図が一致", () => {
      const { get, run, at } = desk(index);
      if (a.at) expect(fleetAt(get(), a.org, a.at * 1000 - 1)).toBeUndefined();
      expect(assignments[a.org].length).toBeGreaterThan(0);
      const fleet = at(a.at + 160, i),
        files = dutyFiles(fleet);
      expect(fleet.affected > 0).toBe(!!priority(a));
      for (const [n, status] of fleet.status.entries())
        expect(files["fleet/" + services[n] + "/status.log"]).toContain(status);
      run("inspect", i, a.at + 161);
      run("decide", i, a.at + 162, priority(a), a.reason);
      const final = at(a.at + 190, i);
      expect(final.status.every((v) => v === "ONLINE")).toBe(true);
      expect(final.impact).toEqual(fleet.impact);
      expect(final.t.closed).toBeDefined();
    });
  }
it("dispatching a lower priority job accelerates the waiting bank outage", () => {
  const { run, at } = desk();
  expect(at(11).impact).toEqual([]);
  run("inspect", 2, 1);
  run("decide", 2, 2, 2, 3);
  expect(at(11).impact).toEqual([4]);
  expect(at(11).range.log.join()).toContain("00:10");
  expect(at(41).status[4]).toBe("STOPPED");
  expect(at(41).status[2]).toBe("DEGRADED");
  expect(at(41).affected).toBe(3);
});
it("protects a held queue for 45 seconds without extending SLA", () => {
  const { run, at } = desk();
  run("contain", 1, 6);
  expect(() => run("contain", 1, 8)).toThrow();
  expect(at(50).isolated).toBe(true);
  expect(at(51).isolated).toBe(false);
  expect(at(74).impact).toEqual([]);
  expect(at(75).impact).toEqual([4]);
  expect(at(90).t.late).toBe(true);
});
it("incorrect dismissal and unnecessary dispatch have physical consequences", () => {
  const { run, at } = desk();
  run("inspect", 1, 0);
  run("decide", 1, 1, 0, 0);
  expect(at(11).impact).toEqual([4]);
  run("inspect", 0, 12);
  run("decide", 0, 13, 1, 2);
  expect(at(14, 0).status[8]).toBe("STOPPED");
  expect(at(34, 0).status[8]).toBe("STOPPED");
  run("decide", 0, 35, 0, 0);
  expect(at(45, 0).affected).toBe(0);
});
it("successful response freezes spread and only releases power after boot", () => {
  const { run, at } = desk();
  run("inspect", 1, 5);
  run("decide", 1, 25, 1, 2);
  expect(at(39).status[5]).toBe("BOOTING");
  expect(at(44).impact).toEqual([]);
  expect(at(45).affected).toBe(0);
});
it("upstream loss and restoration alter host accessibility", () => {
  const { run, at } = desk(1);
  expect(at(45, 5).status[7]).toBe("UNREACHABLE");
  expect(dutyFiles(at(45, 5))["fleet/browser/service.conf"]).toBeUndefined();
  run("inspect", 5, 46);
  run("decide", 5, 47, 1, 2);
  expect(dutyFiles(at(67, 5))["fleet/browser/service.conf"]).toContain(
    "host=Employee PC",
  );
});
