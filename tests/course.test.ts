import "./member-mock";
import { test, expect } from "vitest";
import { execute, initial, path, home, complete } from "../lib/shell";
import { extra, course, passed, cases, xp } from "../lib/course";
import { POST } from "../app/api/grade/route";
course.forEach((m, i) =>
  test(m.title, () => {
    expect(passed(i, execute(initial(), m.example))).toBe(true);
    expect(passed(i, execute(initial(), "lss"))).toBe(false);
  }),
);
extra.forEach((m) =>
  test(m.title, () => {
    expect(passed(m.id, execute(initial(), m.example))).toBe(true);
    expect(passed(m.id, execute(initial(), "pwd"))).toBe(false);
  }),
);
const call = async (data: object) =>
  (
    await POST(
      new Request("http://localhost", {
        method: "POST",
        headers: { authorization: "Bearer member" },
        body: JSON.stringify(data),
      }),
    )
  ).json();
cases.forEach((m) =>
  test(`CTF #${m.id}: ${m.title}`, async () => {
    const i = m.id,
      { files, modes, trash, env, ticket } = await call({ i });
    const vm = initial(files, { modes, trash, env });
    const out = execute(vm, m.example).out;
    const matches = out.match(/STUDY\{\w+\}/g) || [];
    // The final output should yield the real flag (last match when multi-step commands also print context)
    const flag = matches.at(-1);
    expect(flag).toBeTruthy();
    expect((await call({ i, ticket, flag })).ok).toBe(true);
    expect((await call({ i, ticket, flag: "bad" })).ok).toBe(false);
  }),
);
test("CTF chmod lock blocks direct cat until chmod 600", async () => {
  const { files, modes, trash, env } = await call({ i: 38 });
  const vm = initial(files, { modes, trash, env });
  expect(execute(vm, "cat .vault").v.status).toBe(1);
});
test("仮想環境", () => {
  const v = initial();
  const a = execute(v, "mkdir sample && cd sample && touch test.txt && ls");
  expect(a.out).toContain("test.txt");
  expect(v.files[a.v.cwd]).toBeUndefined();
  expect(path(a.v.cwd, "..")).toBe(home);
  expect(complete(v, "pw")).toBe("pwd");
  expect(execute(v, "chmod 000 welcome.txt && cat welcome.txt").v.status).toBe(
    1,
  );
  expect(xp(0)).toBe(50);
});
