import "./member-mock";
import { expect, test } from "vitest";
import { readFileSync } from "node:fs";
import { toolkit, categories, flows } from "../lib/toolkit";
import { builtins, publicLesson, matchesAnswer } from "../lib/tool-missions";
import { grade, emptyProgress } from "../lib/tool-state";
import { execute, initial } from "../lib/shell";
import { POST } from "../app/api/tools/route";
test("図鑑とSQL初期教材の対応", () => {
  const migration = readFileSync("supabase/migrations/004_tools.sql", "utf8");
  expect(toolkit).toHaveLength(22);
  expect(builtins).toHaveLength(20);
  expect(flows).toHaveLength(10);
  for (const t of toolkit) {
    expect(categories[t.category]).toBeTruthy();
    expect(flows[t.flow]).toHaveLength(4);
    expect(builtins.some((m) => m.tools.includes(t.id))).toBe(true);
    expect(migration).toContain(JSON.stringify(t).replaceAll("'", "''"));
    expect(execute(initial(), t.id).out).toContain(t.about);
    expect(execute(initial(), t.id + " --sample").out).toEqual(t.sample);
    expect(execute(initial(), t.id + " --terms").out).toContain(t.term);
    const saved = execute(initial(), t.id + " --save");
    const file = "/home/student/" + t.id + "-sample.txt";
    expect(saved.v.files[file]).toBe(t.sample);
    expect(execute(saved.v, t.id + " --reset").v.files[file]).toBeUndefined();
    saved.v.files[file] = "changed";
    expect(execute(saved.v, t.id + " --reset").v.files[file]).toBe("changed");
  }
  let p = emptyProgress();
  for (const m of builtins) {
    expect(migration).toContain(JSON.stringify(m).replaceAll("'", "''"));
    expect(publicLesson(m)).not.toHaveProperty("answer");
    expect(matchesAnswer(m, m.answer, false)).toBe(true);
    expect(matchesAnswer(m, m.check, true)).toBe(true);
    expect(matchesAnswer(m, "", false)).toBe(false);
    for (const review of [false, false, true]) p = grade(p, m, true, review, 1);
  }
  expect(p.xp).toBe(1200);
  expect(p.reviews).toHaveLength(20);
});
test("ゲストは管理画面・正解キーにアクセス不可", async () => {
  const request = (body: object, member = true) =>
    POST(
      new Request("http://localhost/api/tools", {
        method: "POST",
        headers: member ? { authorization: "Bearer member" } : {},
        body: JSON.stringify(body),
      }),
    );
  expect((await request({}, false)).status).toBe(401);
  expect((await request({ edit: true })).status).toBe(403);
  expect((await request({ profile: toolkit[0] })).status).toBe(403);
  expect((await request({ save: builtins[0] })).status).toBe(403);
  const wrong = await (await request({ id: 20, answer: "wrong" })).json();
  expect(wrong.ok).toBe(false);
  expect(JSON.stringify(wrong)).not.toContain(builtins[19].answer);
  expect(wrong.why).toBeUndefined();
});
