import { test, expect } from "vitest";
import { POST as grade } from "../app/api/grade/route";
import { POST as v2 } from "../app/api/v2/route";
import { all } from "../lib/course";
const request = (body: object) =>
  new Request("http://localhost", {
    method: "POST",
    body: JSON.stringify(body),
  });
test("Only the five Linux basics are public", async () => {
  for (const i of [1, 2, 3, 4, 5]) {
    expect(all[i].chapter).toBe(1);
    expect(
      (await (await grade(request({ i, lines: [all[i].example] }))).json()).ok,
    ).toBe(true);
  }
  for (const i of [0, 6, 29, 30, 40])
    expect((await grade(request({ i }))).status).toBe(401);
  expect((await grade(request({ i: 1, practice: true }))).status).toBe(401);
  expect(
    await (await grade(request({ i: 1, lines: ["ls && pwd"] }))).json(),
  ).toEqual({ ok: false });
  expect((await v2(request({ guest: crypto.randomUUID() }))).status).toBe(401);
});
