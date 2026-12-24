import { test, expect } from "vitest";
import { createSession, advance, present } from "../lib/labs/session";
import { dispatchRooms } from "../lib/labs/dispatch";
import { build } from "../src/features/visualizer/engine/events";
import type { Action } from "../lib/labs/model";
import { health } from "../lib/labs/operations";
function sim() {
  const room = dispatchRooms.find((r) => r.id === 17)!;
  const s = createSession(room, "guest", 1000);
  let time = 1000;
  function send(
    kind: Action["kind"],
    value = "",
    machine: Action["machine"] = "box",
  ) {
    const res = advance(s, room, { kind, value, machine, index: s.done }, time);
    return present(s, room, time, res);
  }
  send("start");
  send("start", "", "lab");
  time += 1150;
  send("sync");
  time += 600;
  send("sync");
  const c = s.investigation!;
  const ops = (v: string) => send("ops", v);
  const get = (host: string) => {
    const v = send("visit", host);
    return build(
      {
        sessionId: s.sessionId,
        line: "GET",
        before: v.r.v,
        result: v.r,
        nodes: c.nodes,
        page: {
          url: "http://" + host + ".lab.test",
          service: health(c).find((n) => n.host === host),
          body: v.pages[host] ?? "timeout",
        },
      },
      "test",
    );
  };
  return { s, c, send, ops, get };
}
test("service failure, cache and delayed recovery", () => {
  const { s, c, send, ops, get } = sim();
  ops("incident");
  expect(c.nodes.every((n) => n.running)).toBe(true);
  expect(send("command", "labstatus").r.out).toContain(
    "503 Service Unavailable",
  );
  expect(send("command", "lablog").r.out).toContain("REQ-");
  expect(send("command", "wazuh --sample").r.out).toContain(
    "台帳サービス応答不可",
  );
  const f = get("front");
  expect(f.events.find((e) => e.title === "HTTP 応答")?.packet?.data).toContain(
    "503 Service Unavailable",
  );
  expect(s.visited).not.toContain("front");
  expect(get("edge").output).toContain("キャッシュ");
  ops("verify");
  expect(c.ops?.phase).toBe("fault");
  ops("restore");
  expect(health(c)[0].code).toBe(503);
  ops("tick");
  expect(health(c)[0].code).toBe(200);
  expect(c.ops?.pending).toBe(12);
  ops("tick");
  ops("verify");
  expect(c.ops?.phase).toBe("draining");
  ops("tick");
  ops("verify");
  expect(c.ops?.phase).toBe("verified");
  expect(get("edge").output).not.toContain("キャッシュ");
  expect(s.earned).toBe(100);
  expect(s.dispatch?.turn).toBe(1);
});
test("priority trades faster recovery for resubmissions", () => {
  const { c, ops, send } = sim();
  ops("incident");
  ops("limit");
  ops("restore");
  ops("tick");
  ops("tick");
  expect(c.ops?.pending).toBe(0);
  expect(send("command", "labstatus").r.out).toContain("rejected=8");
  ops("verify");
  expect(c.ops?.phase).toBe("draining");
  ops("release");
  ops("verify");
  expect(c.ops?.outcomes?.[0]).toContain("20秒");
  ops("incident");
  expect(c.ops?.outcomes).toHaveLength(1);
  ops("cancel");
  expect(c.ops?.pending).toBe(0);
});
test("stopped server does not return HTTP or complete a handshake", () => {
  const { c, send, ops, get } = sim();
  send("node", "ledger");
  const r = get("ledger");
  expect(
    r.events.some(
      (e) => e.title === "SYN-ACK" || e.packet?.protocol === "HTTP",
    ),
  ).toBe(false);
  expect(r.events.at(-1)?.status).toBe("FAILED");
  expect(health(c)[0].code).toBe(503);
  send("node", "ledger");
  expect(health(c)[0].code).toBe(200);
  for (let i = 0; i < 50; i++) ops("check");
  expect(c.ops?.samples.length).toBe(36);
  ops("incident");
  send("reset", "", "lab");
  expect(c.ops).toBeUndefined();
});
