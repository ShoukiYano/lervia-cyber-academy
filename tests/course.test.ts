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
cases.forEach((m, j) =>
  test(m.title, async () => {
    const i = j + 30,
      { files, ticket } = await call({ i });
    const flag = execute(initial(files), m.example).out.match(
      /STUDY\{\w+\}/,
    )?.[0];
    expect((await call({ i, ticket, flag })).ok).toBe(true);
    expect((await call({ i, ticket, flag: "bad" })).ok).toBe(false);
  }),
);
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
