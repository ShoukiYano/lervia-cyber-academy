import { expect, it } from "vitest";
import { createHmac } from "node:crypto";
import { deadlines, nextWave, stories } from "../lib/v2/cascade";
import {
  assignments,
  changeRange,
  initialRange,
  diagnostics,
  mountedFiles,
  previewRange,
  incidents,
  requiredEvidence,
  type Change,
} from "../lib/v2/range";
import {
  checkCertificate,
  empty,
  play,
  request,
  sign,
  verify,
} from "../lib/v2/engine";

function lab(org = 0) {
  const r = initialRange(org, 50);
  function send(op: Change["op"], t: number, node = incidents[org]) {
    return changeRange(org, r, { op, node, revision: r.revision }, 1000 + t);
  }
  send("scenario", 0);
  return { r, send };
}
it("recovers after inactivity without mutating source or duplicating events", () => {
  const { r } = lab();
  const prior = structuredClone(r);
  for (const [i, t] of deadlines.entries()) {
    expect(previewRange(0, r, 999 + t).cascade?.pending).toHaveLength(i);
    expect(previewRange(0, r, 1000 + t).cascade?.pending).toHaveLength(i + 1);
  }
  const full = previewRange(0, r, 9000000);
  expect(full.cascade?.records.filter((v) => v.includes("•"))).toHaveLength(4);
  expect(previewRange(0, full, 9000000)).toEqual(full);
  expect(r).toEqual(prior);
});
for (const [org, names] of assignments.entries())
  it(names.join("/") + " cascades and must recover in sequence", () => {
    const { r, send } = lab(org);
    send("preserve", 2000);
    const original = r.archive;
    send("power", 140000);
    expect(diagnostics(org, r).online(incidents[org])).toBe(false);
    send("fix", 145999, org);
    expect(r.fixed).toBe(false);
    send("fix", 146000, org);
    expect(r.fixed).toBe(true);
    const nodes = stories[org].waves.map((w) => w[0]);
    expect(r.cascade?.impact).toEqual(nodes);
    send("repair", 146010, nodes[2]);
    expect(r.cascade?.pending).toEqual(nodes);
    send("probe", 146020);
    expect(diagnostics(org, r).ready).toBe(false);
    for (const n of nodes) send("repair", 147000, n);
    send("probe", 150000);
    expect(r.cascade?.finish?.score).toBe(40);
    expect(diagnostics(org, r).ready).toBe(true);
    expect(r.archive).toBe(original);
    expect(previewRange(org, r, 9999999)).toEqual(r);
    send("reset", 151000);
    expect(r.cascade).toBeUndefined();
    expect(r.opened).toBe(50);
    expect(r.off).toEqual([incidents[org]]);
  });
for (const [org, story] of stories.entries())
  it(story.name + " diverts once and changes which service fails", () => {
    const { r, send } = lab(org);
    send("divert", 1000);
    send("divert", 2000);
    expect(nextWave(r)).toBe(48000);
    expect(previewRange(org, r, 50999).cascade?.pending).toHaveLength(0);
    const impacted = previewRange(org, r, 160000).cascade!.impact;
    expect(impacted[0]).not.toBe(story.waves[0][0]);
    expect(new Set(impacted).size).toBe(3);
    expect(impacted).not.toContain(incidents[org]);
  });
it("stops propagation during hold and preserves boot timeline", () => {
  const { r, send } = lab();
  send("hold", 2000);
  send("preserve", 3000);
  send("fallback", 3500);
  send("power", 4000);
  expect(mountedFiles(0, r)["fleet/postgres/status.log"]).toContain("BOOTING");
  send("forward", 4000);
  expect(mountedFiles(0, r)["fleet/postgres/status.log"]).toContain("ONLINE");
  send("fix", 240000, 0);
  send("probe", 250000);
  expect(r.checked).toBe(false);
  send("hold", 260000);
  send("probe", 261000);
  expect(r.cascade?.finish).toMatchObject({
    score: 100,
    title: "代替窓口で業務継続",
  });
  expect(r.cascade?.pending).toEqual([]);
});
it("contains the fault without a fallback", () => {
  const { r, send } = lab();
  send("hold", 100);
  send("preserve", 500);
  send("power", 1000);
  send("fix", 7000, 0);
  send("hold", 7100);
  send("probe", 7200);
  expect(r.cascade?.finish?.title).toBe("初動で封じ込め");
});
it("raises a service deadline breach on accumulated holds", () => {
  const { r, send } = lab();
  send("hold", 1);
  send("hold", 60001);
  send("hold", 60012);
  expect(previewRange(0, r, 121011).cascade?.breached).toBe(false);
  expect(previewRange(0, r, 121012).cascade?.breached).toBe(true);
});
it("rushed reboot and wrong mitigation consume the safety margin", () => {
  const { r, send } = lab();
  send("power", 5000);
  expect(nextWave(r)).toBe(10000);
  send("preserve", 6000);
  send("fix", 12000, 4);
  expect(r.cascade?.pending).toEqual([4]);
  expect(mountedFiles(0, r)["fleet/orders/status.log"]).toContain("DEGRADED");
  send("fix", 14000, 0);
  send("repair", 15000, 4);
  send("probe", 16000);
  expect(r.cascade?.finish?.score).toBe(65);
});
it("enforces evidence references after guest restore", () => {
  const { r, send } = lab();
  send("preserve", 100);
  send("power", 85000);
  send("fix", 91000, 0);
  send("repair", 92000, 4);
  send("repair", 92000, 2);
  send("probe", 93000);
  const s = empty(),
    guest = "d6f318ed-1024-44d0-88c2-b8e026439c42";
  s.ranges = { 0: r };
  s.runs.Blackout = {
    step: 4,
    start: 1000,
    end: 200000,
    elapsed: 0,
    review: 0,
    miss: 0,
    hints: [],
    flag: "LERVIA{test}",
  };
  const restored = verify(sign(s, guest), guest);
  function submit(report: string) {
    return play(
      restored,
      request.parse({
        guest,
        id: "Blackout",
        step: 4,
        answer: "LERVIA{test}",
        action: "answer",
        report,
      }),
      96000,
    );
  }
  expect(submit("確認の上で対処して復旧を実施しました").ok).toBe(false);
  expect(
    submit(requiredEvidence(0, r).join(" ") + " 記録保全後、照合し復旧").ok,
  ).toBe(true);
});
it("accepts previous certificate signatures only for verification", () => {
  const prev = process.env.LAB_PREVIOUS_CERT_SECRET;
  try {
    const body = Buffer.from(JSON.stringify({ course: "test" })).toString(
      "base64url",
    );
    const token =
      body +
      "." +
      createHmac("sha256", "test-key")
        .update("cert:" + body)
        .digest("base64url");
    process.env.LAB_PREVIOUS_CERT_SECRET = "test-key";
    expect(checkCertificate(token).course).toBe("test");
    delete process.env.LAB_PREVIOUS_CERT_SECRET;
    expect(() => checkCertificate(token)).toThrow();
  } finally {
    if (prev === undefined) delete process.env.LAB_PREVIOUS_CERT_SECRET;
    else process.env.LAB_PREVIOUS_CERT_SECRET = prev;
  }
});
