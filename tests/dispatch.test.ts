import { test, expect } from "vitest";
import { dispatchRooms, scenario } from "../lib/labs/dispatch";
import { advance, createSession, present } from "../lib/labs/session";
import { type Action } from "../lib/labs/model";
import { handover } from "../lib/labs/voyage";
function engine(id: number) {
  const room = dispatchRooms.find((r) => r.id === id)!;
  let time = 1000000;
  const s = createSession(room, "guest", time);
  const send = (
    kind: Action["kind"],
    value = "",
    machine: Action["machine"] = "box",
  ) => {
    const result = advance(
      s,
      room,
      { kind, value, machine, index: s.done },
      time,
    );
    return present(s, room, time, result);
  };
  function boot() {
    send("start");
    send("start", "", "lab");
    time += 1100;
    send("sync");
    time += 600;
    send("sync");
    expect(s.done).toBe(1);
  }
  boot();
  const act = (x: string) => send("dispatch", x);
  function collect(tool: string, id: string) {
    const r = send("command", tool + " --sample");
    expect(r.r.out).toContain(id);
    send("select", id);
    expect(s.investigation!.evidence.some((x) => x.id === id)).toBe(true);
  }
  return { s, send, act, collect, boot };
}
for (const [expected, path, miss] of [
  ["閉ざされた灯台", [1, 2, 0, 0], false],
  ["巡る幻影", [1, 2, 0, 2], false],
  ["島ごとの空", [2, 2, 0, 1], false],
  ["霧の向こう", [1, 2, 0, 1], true],
  ["つながる灯り", [1, 2, 0, 3], false],
  ["つながる灯り", [1, 3, 3, 3], "loss"],
  ["群島の夜明け", [1, 3, 3, 3], false],
] as const) {
  test("長編 ・ " + expected, () => {
    let previous: ReturnType<typeof engine>["s"] | undefined;
    for (const [i, choice] of path.entries()) {
      const id = 20 + i;
      const { s, collect, act, send } = engine(id);
      if (previous) {
        expect(handover(previous, "other", id)).toBeUndefined();
        expect(handover(previous, "guest", id + 1)).toBeUndefined();
        s.trail = handover(previous, "guest", id);
        expect(s.trail).toHaveLength(i);
      }
      expect(handover(s, "guest", id + 1)).toBeUndefined();
      if (!(i === 2 && miss === "loss") && !(!i && miss === true))
        collect("autopsy", "E01");
      if (i === 2 || (!i && miss === true)) collect("zeek", "E03");
      collect("lynis", "E02");
      if (!i || ((miss === true || path[0] === 2) && i === 3)) {
        act("choose3");
        expect(s.dispatch?.decision).toBeUndefined();
      }
      act("choose" + choice);
      collect("zeek", "POST");
      const result = act("finish");
      expect(s.earned).toBe(400);
      if (i === 3) {
        expect(result.dispatch?.ending).toBe(expected);
        expect(result.summary).not.toContain("undefined");
        send("retry");
        expect(s.trail).toHaveLength(3);
        expect(s.earned).toBe(400);
      }
      previous = s;
    }
  });
}
test("同じ証拠・対応でも暫定措置を後回しにすると続報と結末が変わる", () => {
  const route = (early: boolean) => {
    const { send, act, collect } = engine(18);
    act("call");
    if (early) act("protect");
    act("seal");
    const news = send("sync").dispatchInfo!.update!;
    collect("zeek", "E03");
    collect("burpsuite", "E02");
    if (!early) act("protect");
    act("choose2");
    collect("zap", "POST");
    return [news, act("finish").dispatch?.ending];
  };
  const early = route(true),
    late = route(false);
  expect(early[0]).not.toEqual(late[0]);
  expect(early[1]).toBe("両立");
  expect(late[1]).toBe("対応遅延");
});
for (const room of dispatchRooms.filter((r) => r.id < 20)) {
  const focused = scenario(room.id)!.focused;
  const broad = room.id - 17;
  for (const end of [
    "両立",
    "対応遅延",
    "根拠不足",
    "記録欠落",
    "全体停止",
    "再発",
    "現場連携",
  ])
    test(room.title + " " + end, () => {
      const { s, send, act, collect, boot } = engine(room.id);
      expect(send("sync").dispatchInfo?.result).toBeUndefined();
      if (end === "対応遅延") {
        act("seal");
        act("call");
      }
      if (end === "現場連携") {
        act("call");
        collect("wazuh", "E07");
      }
      if (end === "根拠不足") collect("zap", "E04");
      else if (end === "記録欠落") collect("zeek", "E03");
      else collect("autopsy", "E01");
      collect(["lynis", "gobuster", "wazuh"][room.id - 17], "E02");
      expect(s.done).toBe(2);
      if (end === "対応遅延") expect(s.dispatch!.turn).toBe(4);
      const selection =
        end === "全体停止" || end === "現場連携"
          ? broad
          : end === "再発"
            ? 3 - broad - focused
            : focused;
      act("choose" + selection);
      expect(s.done).toBe(3);
      act("choose" + focused);
      expect(s.dispatch!.decision).toBe(selection);
      act("finish");
      expect(s.completedAt).toBe(0);
      collect("wireshark", "POST");
      if (end === "現場連携") {
        expect(send("sync").dispatchInfo?.assist).toBeTruthy();
        act("assist");
        act("finish");
        expect(s.completedAt).toBe(0);
        collect("tcpdump", "FOLLOW");
      }
      const result = act("finish");
      expect(result.dispatch?.ending).toBe(end);
      expect(result.summary).toBeTruthy();
      expect(result.earned).toBe(400);
      send("retry");
      expect(s.dispatch?.previous[0]).toContain(end);
      expect(s.investigation?.evidence).toHaveLength(0);
      boot();
      expect(s.earned).toBe(400);
    });
}
test("初動の順番・期限と証拠の検証", () => {
  const { s, send, act, collect } = engine(17);
  act("choose1");
  send("select", "E01");
  expect(s.investigation?.evidence).toHaveLength(0);
  send("command", "autopsy --invalid");
  expect(s.dispatch?.turn).toBe(0);
  send("command", "wazuh --sample");
  send("select", "E01");
  expect(s.investigation?.evidence).toHaveLength(0);
  act("call");
  send("node", "edge");
  send("node", "edge");
  expect(send("command", "autopsy --detail").r.out).not.toContain("E01");
  act("seal");
  expect(s.dispatch?.sealed).toBe(false);
  collect("autopsy", "E07");
  collect("lynis", "E02");
  act("choose1");
  collect("zeek", "POST");
  expect(act("finish").dispatch?.ending).toBe("対応遅延");
});
test("先に保護すれば4手目でも業務継続できる", () => {
  const { act, collect } = engine(17);
  act("protect");
  act("seal");
  collect("zeek", "E03");
  collect("sqlmap", "E02");
  act("choose1");
  collect("wazuh", "POST");
  expect(act("finish").dispatch?.ending).toBe("両立");
});
