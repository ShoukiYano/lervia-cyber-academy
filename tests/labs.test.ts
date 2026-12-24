import "./member-mock";
import { expect, test } from "vitest";
import { rooms } from "../lib/labs/rooms";
import { advance, createSession, present } from "../lib/labs/session";
import { formats } from "../lib/labs/model";
import { POST } from "../app/api/labs/route";
import { needed, observations } from "../lib/labs/incidents";
import { fieldFor, requiredTool } from "../lib/labs/field";
const start = 1000000;
test("調査機器の接続と証拠の保全", () => {
  const room = rooms.find((r) => r.id === 11)!;
  const s = createSession(room, "guest", start);
  const view = () =>
    present(s, room, start + 2000, { feedback: "", wrong: false });
  for (const machine of ["box", "lab"] as const)
    advance(s, room, { kind: "start", machine }, start);
  advance(s, room, { kind: "sync" }, start + 1100);
  const send = (kind: import("../lib/labs/model").Action["kind"], value = "") =>
    advance(s, room, { kind, value, index: s.done }, start + 2000);
  send("sync");
  expect(view().observations).toHaveLength(12);
  expect(view().summary).toBeUndefined();
  send("command", "cat /evidence/market.log");
  expect(s.r.out).toContain("O-742");
  send("visit", "market");
  send("select", "E02");
  send("node", "market");
  expect(view().pages.market).toBeUndefined();
  expect(view().r.v.files["/evidence/market.log"]).toBeUndefined();
  expect(view().investigation?.selected).toBeUndefined();
  send("select", "E02");
  expect(send("answer", "R-816").wrong).toBe(true);
  send("node", "market");
  send("select", "E02");
  send("answer", "R-816");
  send("node", "market");
  expect(view().investigation?.evidence[0].id).toBe("E02");
  send("pause");
  expect(view().observations).toEqual([]);
  expect(view().pages).toEqual({});
});
test("ルーム構成", () => {
  expect(rooms.map((r) => r.tasks.length)).toEqual([
    5, 8, 6, 8, 8, 8, 7, 8, 10, 12, 8, 8, 8, 8, 8, 8, 4, 4, 4, 4, 4, 4, 4,
  ]);
  expect(new Set(rooms.flatMap((r) => r.tasks.map((t) => t.type)))).toEqual(
    new Set(formats),
  );
});
for (const r of rooms.filter(
  (r) => r.category !== "分岐調査" && r.category !== "長編調査",
))
  test("全タスクを完了 " + r.title, () => {
    const s = createSession(r, "guest", start);
    const send = (
      kind:
        | "node"
        | "apply"
        | "command"
        | "answer"
        | "sync"
        | "select"
        | "visit"
        | "hint",
      value = "",
    ) => advance(s, r, { kind, value, index: s.done }, start + 2000);
    advance(s, r, { kind: "start", machine: "box" }, start);
    advance(s, r, { kind: "start", machine: "lab" }, start);
    advance(s, r, { kind: "sync" }, start + 1100);
    send("sync");
    expect(s.done).toBe(1);
    for (let i = 1; i < r.tasks.length; i++) {
      const task = r.tasks[i];
      if (i === 3 && fieldFor(r.id))
        send("node", s.investigation!.nodes[2].host);
      if (i === 7 && fieldFor(r.id)) send("apply");
      const tool = requiredTool(r.id, i);
      if (tool) send("command", tool + " --sample");
      send("hint");
      expect(s.hints[i]).toHaveLength(1);
      if (task.answer.startsWith("site:")) send("visit", task.answer.slice(5));
      else if (["FILE_STATE", "NO_ANSWER"].includes(task.type))
        send("command", task.hints[3]);
      else {
        const probe = needed(r.id, i);
        if (probe) {
          send("select", "E01");
          expect(send("answer", task.answer).wrong).toBe(true);
          send("select", observations(r.id, i === 7)[probe[2]].id);
        }
        send("answer", "wrong");
        expect(s.done).toBe(i);
        send(
          "answer",
          task.type === "FLAG"
            ? Object.values(s.files)
                .join(" ")
                .match(/STUDY\{\w+\}/)![0]
            : task.answer,
        );
      }
      expect(s.done, task.title + " " + s.r.error).toBe(i + 1);
    }
    const earned = s.earned;
    send("answer", "");
    expect(s.earned).toBe(earned);
    expect(earned).toBe(r.tasks.length * r.xp);
    advance(s, r, { kind: "retry" }, start + 5000);
    expect(s.done).toBe(0);
    expect(s.earned).toBe(earned);
  });
test("server timer, pause, stop, resume, no completion by click", () => {
  const r = rooms[0],
    s = createSession(r, "u", start);
  advance(s, r, { kind: "answer", index: 0 }, start);
  expect(s.done).toBe(0);
  advance(s, r, { kind: "start", machine: "box" }, start);
  advance(s, r, { kind: "start", machine: "lab" }, start);
  advance(s, r, { kind: "sync" }, start + 1100);
  advance(s, r, { kind: "sync" }, start + 1700);
  expect(s.network).toBe("接続完了");
  advance(s, r, { kind: "pause", machine: "lab" }, start + 1800);
  expect(s.network).toBe("切断");
  expect(s.r.v.files["/home/student/lab"]).toBeUndefined();
  advance(s, r, { kind: "extend" }, start + 2000);
  expect(s.expiresAt).toBe(start + 3600000);
  advance(s, r, { kind: "command", value: "pwd" }, s.expiresAt);
  expect(s.box.status).toBe("EXPIRED");
  expect(s.done).toBe(1);
  advance(s, r, { kind: "resume" }, s.expiresAt + 1);
  expect(s.box.status).toBe("OFF");
  expect(s.done).toBe(1);
  expect(
    JSON.stringify(
      present(s, r, start, { feedback: "", wrong: false }).roomData,
    ),
  ).not.toContain('"answer"');
});
test("guest isolation, signed state and admin control", async () => {
  const guest = crypto.randomUUID();
  const call = (args: object, member = false) =>
    POST(
      new Request("http://localhost/api/labs", {
        method: "POST",
        headers: member ? { authorization: "Bearer member" } : {},
        body: JSON.stringify({ guest, id: 1, ...args }),
      }),
    );
  expect((await call({})).status).toBe(401);
  expect((await call({ proof: "abc" })).status).toBe(401);
  expect((await call({ admin: "list" }, true)).status).toBe(403);
  const { read, seal } = await import("../lib/labs/proof");
  const state = createSession(rooms[0], "member", start);
  expect(read(seal(state)).owner).toBe("member");
  expect(() => read("abc")).toThrow();
});
test("無制限、復元後の権限、再挑戦で報酬が増えない", () => {
  const room = { ...rooms[6], minutes: 0 };
  const s = createSession(room, "browser", start);
  for (const machine of ["box", "lab"] as const)
    advance(s, room, { kind: "start", machine }, start);
  advance(s, room, { kind: "sync" }, start + 1100);
  advance(s, room, { kind: "sync" }, start + 1700);
  const earned = s.earned;
  expect(s.expiresAt).toBe(0);
  advance(
    s,
    room,
    { kind: "command", value: "chmod 600 lab/private.txt" },
    start + 1900,
  );
  advance(s, room, { kind: "stop", machine: "lab" }, start + 2000);
  advance(s, room, { kind: "sync" }, start + 2500);
  advance(s, room, { kind: "start", machine: "lab" }, start + 2700);
  advance(s, room, { kind: "sync" }, start + 4000);
  advance(s, room, { kind: "sync" }, start + 5000);
  expect(s.r.v.mode["/home/student/lab/private.txt"]).toBe("600");
  expect(s.earned).toBe(earned);
  expect(s.network).toBe("接続完了");
});
