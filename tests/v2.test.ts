import { expect, it } from "vitest";
import { exercises } from "../lib/v2/content";
import { courseFor } from "../lib/v2/courses";
import { incidents, orgFor } from "../lib/v2/range";
import {
  checkCertificate,
  catalog,
  empty,
  play,
  request,
  sign,
  verify,
} from "../lib/v2/engine";
const guest = "d6f318ed-1024-44d0-88c2-b8e026439c42";
it("isolates signed guest progress", () => {
  const proof = sign(empty(), guest);
  expect(verify(proof, guest)).toEqual(empty());
  expect(() => verify(proof, "other")).toThrow();
  expect(() => verify(proof.replace(/^./, "!"), guest)).toThrow();
});
it("has unique public summaries and private questions", () => {
  expect(new Set(catalog.map((x) => x.id)).size).toBe(70);
  expect(catalog.reduce((n, x) => n + x.count, 0)).toBe(155);
  expect(JSON.stringify(catalog)).not.toContain('"answer"');
});
for (const e of exercises)
  it("grades " + e.id + " once", () => {
    const s = empty();
    let now = 1000;
    const course = courseFor(e.id);
    const org = orgFor(e.id);
    const doIt = (action: string, answer = "", change?: object) =>
      play(
        s,
        request.parse({
          guest,
          id: e.id,
          change,
          action,
          answer,
          report: "教材の記録を確認して対応を実施しました",
          step: s.runs[e.id]?.step,
        }),
        (now += 5000),
        true,
      );
    if (course) {
      expect(() => doIt("start")).toThrow();
      for (const id of course.tasks)
        s.runs[id] = {
          step: 1,
          done: 300,
          start: 0,
          end: 0,
          elapsed: 300,
          review: 0,
          miss: 0,
          hints: [],
        };
    }
    for (let n = 0; n < 2; n++) {
      const v = doIt("start");
      expect(v.detail?.data.length).toBeGreaterThan(0);
      expect(doIt("answer", "?").ok).toBe(false);
      expect(doIt("hint").detail?.hint).toBeTruthy();
      for (const question of e.questions) {
        if (question.options)
          expect(question.options).toContain(question.answer);
        if (org >= 0 && s.runs[e.id].step === 4) {
          const op = (op: string, node = incidents[org]) =>
            doIt("range", "", { op, node, revision: s.ranges![org].revision });
          op("reset");
          const submit = () => doIt("answer", s.runs[e.id].flag).ok;
          expect(submit()).toBe(false);
          op("preserve");
          op("power");
          op("probe");
          expect(submit()).toBe(false);
          op("fix", org);
          op("probe");
          op("power", 10);
          op("probe");
          expect(submit()).toBe(false);
          op("power", 10);
          expect(submit()).toBe(false);
          op("probe");
        }
        expect(doIt("answer", question.answer || s.runs[e.id].flag).ok).toBe(
          true,
        );
      }
      expect(s.runs[e.id].done).toBeTruthy();
      if (course) {
        const token = s.runs[e.id].certificate!;
        expect(checkCertificate(token).course).toBe(course.name);
        expect(() => checkCertificate("x" + token)).toThrow();
      }
      expect(s.history.filter((v) => v.event.includes(" XP"))).toHaveLength(1);
      doIt("reset");
    }
  });
it("rejects expired and stale submissions", () => {
  const s = empty(),
    id = "Genesis";
  play(s, request.parse({ guest, id, action: "start" }), 1);
  for (const [step, now] of [
    [1, 2],
    [0, 9999999],
  ])
    expect(() =>
      play(
        s,
        request.parse({ guest, id, step, action: "answer", answer: id }),
        now,
      ),
    ).toThrow();
});
