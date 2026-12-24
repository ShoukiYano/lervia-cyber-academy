import { it, expect } from "vitest";
import { read, seal } from "../lib/labs/proof";
import { createSession } from "../lib/labs/session";
import { rooms } from "../lib/labs/rooms";
import { empty, play, request } from "../lib/v2/engine";
import {
  assignments,
  changeRange,
  diagnostics,
  initialRange,
  mountedFiles,
  incidents,
} from "../lib/v2/range";
const guest = "d6f318ed-1024-44d0-88c2-b8e026439c42";
it("preserves lab session ownership across proof serialization", () => {
  const s = createSession(rooms[0], guest, 1000);
  expect(read(seal(s)).owner).toBe(guest);
});
it("does not give race resets free time", () => {
  const s = empty();
  const run = (action: string, time: number, answer = "") =>
    play(
      s,
      request.parse({ guest, id: "ctf1", action, answer, step: 0 }),
      time,
    );
  run("start", 100);
  run("hint", 110);
  run("answer", 1000, "wrong");
  run("reset", 1100);
  run("start", 2100);
  expect(run("answer", 5100, "LERVIA{/opt/app/log}").earned).toBe(50);
  expect(s.races).toEqual([{ id: "ctf1", at: 5100, ms: 5000, points: 345 }]);
  run("start", 6100);
  run("answer", 6200, "LERVIA{/opt/app/log}");
  expect(s.races).toHaveLength(1);
});
it("refuses stale changes and prevents a client submitting fabricated readiness", () => {
  const s = empty();
  const cmd = request.parse({
    guest,
    id: "Blackout",
    action: "range",
    change: { op: "power", node: 5, revision: 0, fixed: true, checked: true },
  });
  play(s, cmd, 400);
  expect(() => play(s, cmd, 401)).toThrow();
  expect(s.ranges![0].fixed).toBe(false);
  expect(
    mountedFiles(0, s.ranges![0])["fleet/postgres/service.conf"],
  ).toContain("host=Database");
  changeRange(0, s.ranges![0], { op: "power", node: 1, revision: 1 }, 450);
  expect(
    mountedFiles(0, s.ranges![0])["fleet/postgres/service.conf"],
  ).toBeUndefined();
  expect(mountedFiles(0, s.ranges![0])["fleet/postgres/status.log"]).toContain(
    "UNREACHABLE",
  );
});
for (const [org, ids] of assignments.entries())
  it("restores " + ids.join("/"), () => {
    const target = incidents[org],
      r = initialRange(org, 1000);
    function act(op: Parameters<typeof changeRange>[2]["op"], node = target) {
      changeRange(
        org,
        r,
        { op, node, revision: r.revision },
        1000 + r.revision,
      );
    }
    act("preserve");
    const copy = r.archive;
    expect(copy).toContain("OFF");
    act("power");
    act("fix", (org + 1) % 8);
    act("probe");
    expect(diagnostics(org, r).ready).toBe(false);
    act("fix", org);
    act("probe");
    expect(diagnostics(org, r).ready).toBe(true);
    act("preserve");
    expect(r.archive).toBe(copy);
    act("reset");
    expect(r.archive).toBeUndefined();
    expect(diagnostics(org, r).ready).toBe(false);
  });
