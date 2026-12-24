import { test, expect } from "vitest";
import { build } from "../src/features/visualizer/engine/events";
import { analyze, explain } from "../src/features/visualizer/engine/explain";
import { frameAt } from "../src/features/visualizer/engine/playback";
import { execute, initial, home } from "../lib/shell";
const record = (line: string) => {
  const before = initial(),
    result = execute(before, line);
  return build({ line, before, result, sessionId: "test" }, "test-execution");
};
test("recorded stages, no second execution", () => {
  const r = record("cat application.log | grep ERROR | wc -l");
  expect(r.output).toBe("2");
  const grep = r.events.find((e) => e.stage?.command === "grep")!.stage!;
  expect([grep.inputLines, grep.outputLines]).toEqual([5, 2]);
  expect(grep.notes.filter((t) => t.startsWith("除外"))).toHaveLength(3);
  r.events.forEach((e, i) => {
    expect(e.sequence).toBe(i);
    if (i)
      expect(e.timestamp).toBe(
        r.events[i - 1].timestamp + r.events[i - 1].duration,
      );
  });
  expect(r.events.at(-1)?.screen).toBe("2");
  expect(analyze('grep -in "error" application.log').map((x) => x.x)).toEqual([
    "grep",
    "-i",
    "-n",
    '"error"',
    "application.log",
  ]);
});
test("file state at each cursor", () => {
  const r = record(
    "touch demo ; chmod 600 demo ; mv demo renamed ; rm renamed",
  );
  const at = (c: string) =>
    frameAt(r, r.events.find((e) => e.stage?.command === c)!.sequence).vm.tree;
  expect(at("touch")[home + "/demo"]).toContain("644");
  expect(at("chmod")[home + "/demo"]).toContain("600");
  expect(at("mv")[home + "/renamed"]).toContain("600");
  expect(at("rm")[home + "/renamed"]).toBeUndefined();
  expect(r.end.tree).toEqual(r.start.tree);
});
test("tool packet direction and click explanation", () => {
  const r = record("burpsuite --sample");
  expect(JSON.stringify(r.events)).toContain("Repository • データ取得");
  const packets = r.events.filter((e) => e.packet);
  expect(packets.map((e) => e.packet?.protocol)).toEqual([
    "DNS",
    "DNS",
    "TCP",
    "TCP",
    "TCP",
    "HTTP",
    "HTTP",
  ]);
  expect(packets[2].source).toBe(packets[3].destination);
  expect(frameAt(r, 0).packets).toHaveLength(0);
  expect(explain("443/tcp")).toContain("HTTPS");
  expect(record("cat missing").events.at(-1)?.status).toBe("FAILED");
  expect(record("ping unregistered").events.some((e) => e.packet)).toBe(false);
});
