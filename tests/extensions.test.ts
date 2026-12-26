import "./member-mock";
import { test, expect } from "vitest";
import { execute, initial, home } from "../lib/shell";
import { pack, unpack } from "../lib/snapshots";
import { evaluate, schema } from "../lib/exercise";
import { all, chapters, passed } from "../lib/course";
import { POST } from "../app/api/grade/route";
test("all chapters", () => {
  chapters.forEach((_, i) =>
    expect(all.some((m) => m.chapter === i)).toBe(true),
  );
});
test("glob", () => {
  expect(execute(initial(), "ls *.txt").out).toContain("welcome.txt");
  expect(execute(initial(), "ls old.???").out).toBe("old.txt");
  expect(execute(initial(), "echo '*.txt'").out).toBe("*.txt");
});
test("permission inheritance", () => {
  const v = execute(
    initial(),
    "umask 077 && mkdir private && touch private/note",
  ).v;
  expect(v.mode[home + "/private/note"]).toBe("600");
  expect(
    execute(v, "chmod 000 private && cat private/note").error,
  ).toBeTruthy();
  expect(
    execute(v, "chown observer private/note && cat private/note").error,
  ).toBeTruthy();
});
test("trash", () => {
  const v = execute(initial(), "trash old.txt").v;
  expect(v.files[home + "/old.txt"]).toBeUndefined();
  expect(execute(v, "restore old.txt && cat old.txt").out).toBe("archive");
});
test("diff snapshots", () => {
  const a = execute(initial(), "touch log"),
    b = execute(a.v, "rm log");
  expect(unpack(pack([a, b]))).toEqual([a, b]);
});
test("grading", () => {
  expect(passed(1, execute(initial(), "pwd ; echo /home/student"))).toBe(false);
  expect(passed(29, execute(initial(), "echo hi > report.txt"))).toBe(false);
});
test("custom exercises", () => {
  const x = schema.parse({
    story: "read",
    files: [],
    rule: "read",
    target: "welcome.txt",
    hint: "",
  });
  expect(evaluate(x, execute(initial(), "cat welcome.txt"))).toBe(true);
  expect(evaluate(x, execute(initial(), "echo welcome.txt"))).toBe(false);
});
test("ticket scopes", async () => {
  async function call(browser: string, extra: object) {
    return (
      await POST(
        new Request("http://localhost", {
          method: "POST",
          headers: { authorization: "Bearer " + browser },
          body: JSON.stringify({ i: 30, ...extra }),
        }),
      )
    ).json();
  }
  const { files, ticket } = await call("a", {});
  const flag = String(files["archive/2026/.hidden/.memo"] || "").match(
    /STUDY\{\w+\}/,
  )?.[0];
  expect(flag).toBeTruthy();
  expect((await call("b", { ticket, flag })).ok).toBe(false);
  expect((await call("a", { ticket, flag })).ok).toBe(true);
});
test("invalid option", () =>
  expect(execute(initial(), "ls -z").error).toBeTruthy());
