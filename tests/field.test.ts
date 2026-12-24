import { test, expect } from "vitest";
import { toolkit } from "../lib/toolkit";
import { field } from "../lib/labs/field";
import { rooms } from "../lib/labs/rooms";
import { createSession, advance, present } from "../lib/labs/session";
import type { Action } from "../lib/labs/model";
function lab(id: number) {
  const room = rooms.find((r) => r.id === id)!;
  const s = createSession(room, "test", 10000);
  function send(
    kind: Action["kind"],
    value = "",
    machine: Action["machine"] = "box",
    time = 12000,
  ) {
    const feedback = advance(
      s,
      room,
      { kind, value, index: s.done, machine },
      time,
    );
    return present(s, room, time, feedback);
  }
  send("start", "", "box", 10000);
  send("start", "", "lab", 10000);
  send("sync", "", "box", 11100);
  send("sync");
  return { s, send };
}
test("全ツールに連携先がある", () =>
  expect(field.flatMap((f) => f.tools.split(" ")).sort()).toEqual(
    toolkit.map((t) => t.id).sort(),
  ));
for (const f of field)
  for (const tool of f.tools.split(" "))
    test(tool + " は稼働中の記録だけを表示", () => {
      const { s, send } = lab(f.room);
      const c = s.investigation!;
      send("node", c.nodes[2].host);
      const query = () => send("command", tool + " --sample").r.out;
      const full = query();
      const row = c.readings![0].ids[0];
      expect(row).toBeTruthy();
      const host = send("sync").observations!.find((x) => x.id === row)!.host;
      expect(full).toContain(row);
      expect(full).not.toContain("E10");
      send("command", tool + " --save");
      send("node", host);
      expect(query()).not.toContain(row + " ");
      expect(send("command", "cat " + tool + "-sample.txt").r.out).toBe(full);
      send("command", tool + " --reset");
      expect(
        send("command", "cat " + tool + "-sample.txt").r.error,
      ).toBeTruthy();
      send("node", host);
      expect(query()).toBe(full);
      send("pause", "", "lab");
      expect(query()).not.toContain(row);
      expect(c.fresh).toBe(false);
    });
test("別ツールの出力・古い測定・先行適用は無効", () => {
  const { s, send } = lab(14);
  send("visit", "reef");
  send("apply");
  expect(s.investigation!.applied).toBeFalsy();
  send("command", "tcpdump --sample");
  send("select", "E02");
  expect(send("answer", "W-35").wrong).toBe(true);
  send("command", "wireshark --find W-34");
  send("select", "E02");
  expect(send("answer", "W-35").wrong).toBe(true);
  send("command", "wireshark --detail");
  send("select", "E02");
  send("node", "panel");
  send("node", "panel");
  expect(send("answer", "W-35").wrong).toBe(true);
  expect(s.done).toBe(2);
});
test("通常ルームは教材フォルダの変更を反映", () => {
  const { send } = lab(1);
  send("command", "touch lab/check.txt");
  expect(send("command", "autopsy --sample").r.out).toContain("check.txt");
});
