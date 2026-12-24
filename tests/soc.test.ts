import { it, expect } from "vitest";
import {
  initialRange,
  incidents,
  changeRange,
  mountedFiles,
  orgs,
  diagnostics,
  type Change,
} from "../lib/v2/range";
import { signals } from "../lib/v2/soc";
import { practical } from "../lib/v2/practical";

for (const [org, name] of orgs.entries()) {
  it(
    name + " verifies time, provenance, diagnosis and uninterrupted service",
    () => {
      const root = incidents[org],
        r = initialRange(org);
      function run(
        op: Change["op"],
        at: number,
        node = root,
        extra: Partial<Change> = {},
      ) {
        return changeRange(
          org,
          r,
          { op, node, revision: r.revision, ...extra },
          at + 1000,
        );
      }
      run("watch", 0);
      const c = r.cascade!;
      const logs = () => signals(org, root, c, r.opened);
      expect(logs()).toHaveLength(2);
      const evidence = signals(org, root, { ...c, last: 3000 }, r.opened)
        .filter((s) => s.level === "HIGH")
        .map((s) => s.id);
      const submit = (at: number, node = root, cause = org) =>
        run("diagnose", at, node, { cause, evidence });
      expect(submit(2999)).toContain("根拠");
      expect(submit(3000, 14)).toContain("原因を再確認");
      expect(submit(3000, root, (org + 1) % 8)).toContain("原因を再確認");
      expect(
        run("diagnose", 3001, root, {
          cause: org,
          evidence: [evidence[0], evidence[0]],
        }),
      ).toContain("根拠");
      expect(run("fix", 3002, org)).toContain("SOC");
      expect(submit(3003)).toContain("原因特定");
      expect(c.soc?.misses).toBe(4);
      expect(mountedFiles(org, r)["soc.log"]).toContain(evidence[1]);
      run("hold", 3500);
      run("preserve", 3600);
      run("power", 4000);
      run("fix", 10000, org);
      run("hold", 10001);
      run("probe", 10002);
      expect(diagnostics(org, r).ready).toBe(false);
      run("power", 19000, 10);
      expect(mountedFiles(org, r)["soc.log"]).toBe("collector unavailable");
      run("power", 19100, 10);
      run("probe", 25200);
      expect(c.finish).toBeUndefined();
      run("probe", 35199);
      expect(c.finish).toBeUndefined();
      run("probe", 35200);
      expect(diagnostics(org, r).ready).toBe(true);
      expect(logs().at(-1)?.detail).toContain("業務疎通 OK");
      expect(practical(org, c)).toBe(org === 1);
      run("reset", 36000);
      expect(mountedFiles(org, r)["soc.log"]).toBeUndefined();
    },
  );
}
it("records impact times even after reconnect, and rejects stale operations", () => {
  const r = initialRange(0);
  changeRange(0, r, { op: "watch", node: 0, revision: 0 }, 100);
  changeRange(0, r, { op: "hold", node: 0, revision: 1 }, 150100);
  const s = signals(0, 5, r.cascade!, r.opened);
  expect(s.filter((v) => v.level === "HIGH").map((v) => v.at)).toEqual([
    0, 3000, 30000, 75000, 135000,
  ]);
  expect(new Set(s.map((v) => v.id)).size).toEqual(s.length);
  expect(() =>
    changeRange(0, r, { op: "probe", node: 0, revision: 1 }, 160100),
  ).toThrow("stale");
});
