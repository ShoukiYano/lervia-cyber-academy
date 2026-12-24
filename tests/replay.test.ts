import { test, expect } from "vitest";
import { execute, complete, initial } from "../lib/shell";
import { isLesson, replay, replayNames } from "../lib/replay";
for (const name of replayNames) {
  test("監査教材 " + name, () => {
    if (!isLesson(name)) throw Error(name);
    const v = initial();
    const lesson = replay(name, ["--speed", "2", "--detail"]);
    expect(lesson.speed).toBe(2);
    expect(lesson.frames).toHaveLength(5);
    expect(execute(v, name + " --detail --speed 2").out).toEqual(lesson.out);
    expect(execute(v, name + " --help").out).toContain("Ctrl+C");
    expect(complete(v, name + " --de")).toBe(name + " --detail");
    for (const arg of [
      "--speed",
      "--speed 0",
      "--speed 10",
      "--detail --detail",
      "target.example",
      "--help x",
      "| cat",
      "> file",
    ]) {
      const r = execute(v, name + " " + arg);
      expect(r.error).toBeTruthy();
      expect(r.v.files).toEqual(v.files);
    }
  });
}
