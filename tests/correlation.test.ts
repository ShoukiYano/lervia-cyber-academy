import { empty, play, request, sign, verify } from "../lib/v2/engine";
import { expect, it } from "vitest";
import {
  caseReport,
  receipt,
  caseBoard,
  caseFiles,
  records,
} from "../lib/v2/correlation";
import { dutyFleet, dutyFiles } from "../lib/v2/duty-fleet";
import {
  advanceShift,
  updateShift,
  passedDuty,
  feeds,
  priority,
} from "../lib/v2/shift";
import { terminalResponse } from "../lib/v2/manual";
import { services } from "../lib/v2/range";

it("retains signed evidence across reload and rejects a stale tab", () => {
  const guest = "183f4c0b-4909-48fb-8346-b709aeef61da";
  const s = empty();
  const call = (
    index: number,
    op: string,
    version: number,
    terminal?: string,
  ) =>
    request.parse({
      guest,
      id: "soc1",
      action: "duty",
      duty: { index, op, version, terminal },
    });
  play(s, call(3, "begin", 0), 1000);
  const r = records(1000, 2)[1];
  const pin = call(2, "terminal", 1, "soc pin " + r.r + " " + r.f);
  play(s, pin, 2000);
  const restored = verify(sign(s, guest), guest);
  expect(restored.shift?.pins?.[2].row).toBe(1);
  expect(() => play(restored, pin, 2200)).toThrow();
  expect(restored.shift?.linked).toBeUndefined();
});
function investigation() {
  const start = 1000;
  let s = updateShift(undefined, { op: "begin", version: 0, index: 3 }, start);
  function run(i: number, command: string, at = 20) {
    s = terminalResponse(advanceShift(s, start + at * 4000), {
      op: "terminal",
      terminal: "soc " + command,
      index: i,
      version: 0,
    });
    return s;
  }
  function pin(i: number, row: number) {
    const r = records(start, i)[row];
    return run(i, "pin " + r.r + " " + r.f);
  }
  function link() {
    pin(2, 1);
    pin(0, 0);
    pin(4, 1);
    return run(4, "link a-103 a-101 a-105");
  }
  function dispatch(i: number, at: number) {
    const a = feeds[3][i];
    s = updateShift(
      s,
      { op: "inspect", version: 0, index: i },
      start + 4000 * at,
    );
    s = updateShift(
      s,
      {
        op: "decide",
        version: 0,
        index: i,
        rank: priority(a),
        reason: a.reason,
      },
      start + 4000 * at,
    );
  }
  return { run, pin, link, dispatch, get: () => s };
}
it("rejects early events, mismatched records, clock errors and a matching ID sent to a different host", () => {
  const d = investigation();
  expect(() => d.run(4, "pin r1 f1", 2)).toThrow();
  expect(() => d.dispatch(2, 2)).toThrow();
  const [a, b] = records(1000, 2);
  expect(d.run(2, "pin " + a.r + " " + b.f).pins).toBeUndefined();
  expect(d.run(0, "link a-103 a-101 a-105").linked).toBeUndefined();
  d.pin(2, 1);
  d.pin(1, 0);
  d.pin(4, 1);
  expect(d.run(2, "link a-103 a-102 a-105").log[0]).toContain("通信が不一致");
  d.pin(0, 0);
  expect(d.run(2, "link a-101 a-103 a-105").log[0]).toContain("時系列が不一致");
  const s = d.run(2, "link a-103 a-101 a-105");
  expect(s.linked).toBe(20);
  const copy = JSON.parse(JSON.stringify(s));
  expect(caseBoard(copy).map((x) => x.utc)).toEqual([10, 14, 22, 29]);
  expect(caseFiles(copy, 2)["case.log"]).toContain("Echo");
  expect(d.pin(2, 0).pins?.[2].row).toBe(1);
  expect(() => d.dispatch(4, 22)).toThrow();
});
it("restores the source, verifies both sites, and finishes with full marks", () => {
  const d = investigation();
  d.link();
  expect(d.run(0, "confirm").tickets[0].closed).toBeUndefined();
  d.run(2, "diagnose jobs package p1");
  d.run(2, "isolate jobs");
  d.run(2, "repair withdraw");
  d.run(2, "verify", 26);
  d.run(2, "prevent approval", 26);
  expect(d.run(2, "close", 26).tickets[2].closed).toBeUndefined();
  expect(dutyFleet(advanceShift(d.get(), 400000), 0).impact).toEqual([]);
  expect(d.run(4, "confirm ok123", 26).log[0]).toContain("Echo");
  expect(d.run(0, "confirm wrong", 26).log[0]).toContain("確認番号が不一致");
  d.run(0, "confirm " + receipt(d.get(), 0).code, 27);
  d.run(4, "confirm " + receipt(d.get(), 4).code, 27);
  d.run(2, "close", 27);
  d.dispatch(1, 28);
  d.dispatch(3, 28);
  d.dispatch(5, 28);
  const result = advanceShift(d.get(), 1000 + 48 * 4000);
  expect(result.score).toBe(100);
  expect(caseReport(result)).toContain("06:00:10 A-103 Phantom");
  expect(passedDuty(result)).toBe(true);
  for (const [i] of result.tickets.entries()) {
    const f = dutyFleet(result, i);
    expect(f.affected).toBe(0);
    expect(dutyFiles(f)["fleet/" + services[f.root] + "/status.log"]).toContain(
      "ONLINE",
    );
  }
});
