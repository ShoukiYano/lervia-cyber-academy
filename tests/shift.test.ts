import { expect, it } from "vitest";
import {
  passedDuty,
  advanceShift,
  updateShift,
  feeds,
  priority,
  penalty,
  type Shift,
  type ShiftAction,
} from "../lib/v2/shift";
import { empty, play, request } from "../lib/v2/engine";

function desk(index = 0) {
  let state: Shift = updateShift(
    undefined,
    { op: "begin", index, version: 0 },
    0,
  );
  function act(
    op: ShiftAction["op"],
    i: number,
    t: number,
    rank?: number,
    reason?: number,
  ) {
    state = updateShift(
      state,
      { op, index: i, version: 0, rank, reason },
      t * 1000,
    );
    return state;
  }
  return { act, get: () => state };
}
it("delivers alerts exactly once and blocks premature or duplicate actions", () => {
  const { get, act } = desk();
  expect(get().log.length).toBe(4);
  expect(() => act("inspect", 4, 24)).toThrow();
  expect(() => act("decide", 1, 0, 1, 2)).toThrow();
  act("inspect", 1, 0);
  act("decide", 1, 0, 1, 2);
  act("inspect", 2, 1);
  expect(() => act("decide", 2, 19, 2, 3)).toThrow();
  expect(act("decide", 2, 20, 2, 3).tickets[1].closed).toBe(20);
  const later = advanceShift(get(), 60000);
  expect(later.log.filter((v) => v.includes("受信 •"))).toHaveLength(6);
  expect(advanceShift(later, 60000)).toEqual(later);
  expect(get().elapsed).toBe(20);
});
it("reopens false negatives, charges priority inversion and keeps deadline history", () => {
  const { act, get } = desk();
  act("inspect", 1, 0);
  act("decide", 1, 0, 0, 0);
  act("inspect", 2, 1);
  act("decide", 2, 2, 2, 3);
  const s = advanceShift(get(), 91000);
  expect(s.tickets[1]).toMatchObject({ misses: 1, late: true });
  expect(s.log.join()).toContain("再通報");
  expect(penalty(feeds[0][1], s.tickets[1])).toBe(20);
  expect(penalty(feeds[0][2], s.tickets[2])).toBe(6);
});
it("requires evidence even for a correct classification and allows parallel validation", () => {
  const { act, get } = desk();
  act("inspect", 0, 0);
  act("inspect", 1, 0);
  act("decide", 1, 0, 1, 2);
  act("decide", 0, 0, 0, 1);
  expect(advanceShift(get(), 10000).tickets[0].misses).toBe(1);
});
// The fourth shift requires a joint investigation, covered by correlation.test.ts.
for (const [index, feed] of feeds.slice(0,3).entries()) {
  it("can earn full marks in shift " + index, () => {
    const { act, get } = desk(index);
    let t = 0;
    for (const i of [
      [1, 0, 3, 2, 5, 4],
      [0, 1, 3, 4, 5, 2],
      [2, 1, 4, 0, 5, 3],
    ][index]) {
      const a = feed[i];
      t = Math.max(t, a.at);
      act("inspect", i, t);
      act("decide", i, t, priority(a), a.reason);
      if (priority(a)) t += 20;
    }
    const s = act("review", 0, t);
    expect(s.score).toBe(100);
    expect(passedDuty(s)).toBe(true);
    expect(passedDuty({ ...s, score: 70 })).toBe(false);
    expect(advanceShift(get(), 9000000)).toEqual(s);
  });
}
it("rejects stale state, keeps scores and leaves existing simulations alone", () => {
  const s = empty();
  const duty = (op: string, index: number, version = s.version) =>
    request.parse({
      guest: "183f4c0b-4909-48fb-8346-b709aeef61da",
      id: "soc1",
      action: "duty",
      duty: { op, index, version },
    });
  play(s, duty("begin", 0), 0);
  expect(() => play(s, duty("skip", 0, 0), 100)).toThrow();
  expect(s.ranges).toBeUndefined();
  expect(s.runs).toEqual({});
  expect(() => play(s, duty("begin", 4), 120)).toThrow();
  const { act, get } = desk();
  for (const i of [1, 0, 3, 2, 5, 4]) {
    const a = feeds[0][i];
    const t = Math.max(
      a.at,
      get().elapsed +
        (get().tickets.some((ticket) => ticket.until && ticket.rank) ? 20 : 0),
    );
    act("inspect", i, t);
    act("decide", i, t, priority(a), a.reason);
  }
  s.shift = get();
  play(s, duty("begin", 2), 300000);
  expect(s.dutyBest?.[0]).toBeDefined();
});
