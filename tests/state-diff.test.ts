import { describe, it, expect } from "vitest";
import { execute, initial } from "../lib/shell";
import { computeVmDiff, explainPerm, formatPerm } from "../lib/state-diff";

describe("state-diff (Before -> After visualizer)", () => {
  it("formats octal permissions and explains them in Japanese", () => {
    expect(formatPerm("600")).toBe("600 (rw-------)");
    expect(formatPerm("644")).toBe("644 (rw-r--r--)");
    expect(formatPerm("755")).toBe("755 (rwxr-xr-x)");
    expect(explainPerm("600")).toContain("所有者のみ");
    expect(explainPerm("777")).toContain("危険");
  });

  it("detects chmod permission change clearly", () => {
    const before = initial();
    const after = execute(before, "chmod 600 old.txt").v;
    const diff = computeVmDiff(before, after);
    expect(diff.some((c) => c.kind === "chmod" && c.summary.includes("600 (rw-------)"))).toBe(true);
  });

  it("detects mkdir, touch, rm, and cd changes", () => {
    const v0 = initial();
    const v1 = execute(v0, "mkdir sample").v;
    expect(computeVmDiff(v0, v1).some((c) => c.kind === "created_dir")).toBe(true);

    const v2 = execute(v1, "cd sample").v;
    expect(computeVmDiff(v1, v2).some((c) => c.kind === "cwd")).toBe(true);

    const v3 = execute(v2, "touch note.txt").v;
    expect(computeVmDiff(v2, v3).some((c) => c.kind === "created_file")).toBe(true);

    const v4 = execute(v3, "rm note.txt").v;
    expect(computeVmDiff(v3, v4).some((c) => c.kind === "deleted")).toBe(true);
  });

  it("returns empty diff for read-only commands like ls", () => {
    const before = initial();
    const after = execute(before, "ls").v;
    expect(computeVmDiff(before, after)).toEqual([]);
  });
});
