import { expect, it } from "vitest";
import { advanceShift, feeds, priority, updateShift } from "../lib/v2/shift";
import { dutyFleet, dutyFiles } from "../lib/v2/duty-fleet";
import { services } from "../lib/v2/range";
import { terminalResponse, evidence } from "../lib/v2/manual";
import { play, empty, request } from "../lib/v2/engine";

function desk(index = 0, i = 1) {
  const a = feeds[index][i],
    start = 2000;
  let s = advanceShift(
    updateShift(undefined, { op: "begin", index, version: 0 }, start),
    start + a.at * 1000,
  );
  const service = services[dutyFleet(s, i).root];
  const e = evidence(start, index, i, service);
  const run = (line: string, sec = 0) => {
    s = terminalResponse(advanceShift(s, start + (a.at + sec) * 1000), {
      op: "terminal",
      terminal: "soc " + line,
      index: i,
      version: 0,
    });
    return dutyFleet(s, i);
  };
  const save = () => run("preserve " + e.sensor + " " + e.business);
  const diagnose = () =>
    run("diagnose " + service + " " + e.cause + " p" + priority(a));
  return { run, save, diagnose, service, e, get: () => s };
}
// The fourth shift requires a joint investigation, covered by correlation.test.ts.
for (const [index, feed] of feeds.slice(0,3).entries())
  for (const [i, a] of feed.entries()) {
    it("manual response: " + a.title, () => {
      const { run, save, diagnose, service, e } = desk(index, i);
      expect(save().t.manual).toBeDefined();
      if (priority(a) === 0) {
        expect(run("dismiss " + e.cause).t.closed).toBeDefined();
        return;
      }
      expect(diagnose().t.manual?.identified).toBeDefined();
      expect(run("isolate " + service).isolated).toBe(true);
      expect(run("repair " + e.record[1]).status).toContain("BOOTING");
      expect(run("verify", 5).t.manual?.verified).toBeUndefined();
      expect(run("verify", 6).affected).toBe(0);
      expect(
        run("prevent " + e.record[2], 7).t.manual?.prevention,
      ).toBeDefined();
      const final = run("close", 99);
      expect(final.t.closed).toBeDefined();
      expect(dutyFiles(final)["duty.log"]).toContain("手動復旧完了");
    });
  }
it("allows dispatch while a different incident is isolated manually", () => {
  const d = desk();
  d.save();
  d.diagnose();
  d.run("isolate postgres");
  const inspected = updateShift(
    d.get(),
    { op: "inspect", index: 2, version: 0 },
    3000,
  );
  const assigned = updateShift(
    inspected,
    { op: "decide", index: 2, rank: 2, reason: 3, version: 0 },
    3000,
  );
  expect(assigned.tickets[2].outOfOrder).toBeUndefined();
  expect(advanceShift(assigned, 23000).tickets[2].closed).toBe(21);
  expect(assigned.tickets[1].manual?.isolation).toBe(0);
});
it("allows an entire shift to be closed from the terminal", () => {
  let s = updateShift(undefined, { op: "begin", index: 0, version: 0 }, 1000);
  for (const i of [1, 0, 2, 3, 4, 5]) {
    const a = feeds[0][i];
    const service = services[dutyFleet(s, i).root];
    const e = evidence(s.start, 0, i, service);
    const run = (cmd: string, delay = 0) => {
      s = terminalResponse(
        advanceShift(s, 1000 + Math.max(a.at, s.elapsed + delay) * 1000),
        { op: "terminal", index: i, version: 0, terminal: "soc " + cmd },
      );
    };
    run("preserve " + e.sensor + " " + e.business);
    if (priority(a) === 0) {
      run("dismiss " + e.cause);
      continue;
    }
    run("diagnose " + service + " " + e.cause + " p" + priority(a));
    run("isolate " + service);
    run("repair " + e.record[1]);
    run("verify", 6);
    run("prevent " + e.record[2]);
    run("close");
  }
  expect(s.score).toBe(100);
  expect(s.tickets.every((t) => t.closed !== undefined)).toBe(true);
});
it("rejects shortcuts and recurs unless prevention is applied", () => {
  const d = desk();
  expect(d.run("preserve e001 b002").t.manual).toBeUndefined();
  d.save();
  expect(d.run("diagnose postgres dns p1").t.misses).toBe(1);
  d.diagnose();
  expect(() =>
    updateShift(
      d.get(),
      { op: "decide", index: 1, rank: 1, reason: 2, version: 0 },
      2000,
    ),
  ).toThrow();
  expect(d.run("repair expand").t.manual?.repair).toBeUndefined();
  d.run("isolate postgres");
  expect(d.run("repair purge").t.manual?.repair).toBeUndefined();
  d.run("repair expand");
  d.run("verify", 6);
  expect(d.run("prevent heartbeat", 7).t.manual?.prevention).toBeUndefined();
  expect(d.run("close", 65).t.closed).toBeUndefined();
  const relapse = d.run("close", 66);
  expect(relapse.t.manual?.relapses).toBe(1);
  expect(relapse.status[5]).toBe("STOPPED");
  d.run("isolate postgres", 68);
  d.run("repair expand", 69);
  d.run("verify", 75);
  d.run("prevent capacity", 76);
  expect(d.run("close", 77).affected).toBe(0);
});
it("keeps the original archive and requires reconciliation in propagation order", () => {
  const d = desk();
  const original = dutyFiles(d.save())["evidence.txt"];
  d.diagnose();
  d.run("isolate postgres", 61);
  d.run("repair expand", 62);
  expect(d.run("verify", 70).t.manual?.verified).toBeUndefined();
  expect(d.run("reconcile https", 70).t.manual?.reconciled).toBeUndefined();
  expect(d.run("reconcile orders", 71).status[4]).toBe("ONLINE");
  d.run("reconcile https", 72);
  const fixed = d.run("verify", 73);
  expect(fixed.affected).toBe(0);
  expect(dutyFiles(fixed)["evidence.txt"]).toBe(original);
  expect(original).toContain("ledger");
  const relapse = d.run("close", 129);
  expect(relapse.report.join()).toContain("00:30");
  expect(relapse.status[4]).toBe("STOPPED");
});
it("server accepts a complete manual incident and awards only after closure", () => {
  const state = empty();
  const run = (terminal?: string, sec = 0) =>
    play(
      state,
      request.parse({
        guest: "183f4c0b-4909-48fb-8346-b709aeef61da",
        action: "duty",
        id: "soc1",
        duty: {
          version: state.version,
          op: terminal ? "terminal" : "begin",
          index: terminal ? 1 : 0,
          training: true,
          terminal,
        },
      }),
      1000 + sec * 1000,
    );
  run();
  const e = evidence(1000, 0, 1, "postgres");
  run("soc preserve " + e.sensor + " " + e.business);
  run("soc diagnose postgres space p1");
  run("soc isolate postgres");
  run("soc repair expand");
  run("soc verify", 24);
  run("soc prevent capacity", 26);
  expect(state.terminalPass).toBeUndefined();
  run("soc close", 28);
  expect(state.terminalPass).toBe(29000);
  expect(state.shift?.elapsed).toBe(7);
});
