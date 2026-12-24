import { z } from "zod";
import { home, type Result } from "./shell";
export const schema = z.object({
  story: z.string().min(1).max(500),
  files: z
    .array(
      z.object({
        name: z
          .string()
          .regex(/^[\w.一-龥ぁ-んァ-ヶ-]{1,60}$/)
          .refine(
            (s) =>
              ![".", "..", "__proto__", "constructor", "Documents"].includes(s),
          ),
        body: z.string().max(1024),
      }),
    )
    .max(12)
    .refine((a) => new Set(a.map((f) => f.name)).size === a.length),
  rule: z.enum(["file", "directory", "output", "read"]),
  target: z.string().trim().min(1).max(120),
  hint: z.string().max(250),
});
export type Exercise = z.infer<typeof schema>;
export function evaluate(x: Exercise, r: Result) {
  if (r.error || r.v.status || !r.used.length) return false;
  const value = r.v.files[home + "/" + x.target];
  if (x.rule === "file") return typeof value === "string";
  if (x.rule === "directory") return value === null;
  if (x.rule === "read")
    return (
      ["cat", "head", "less", "tail"].includes(r.used.at(-1)!) &&
      typeof value === "string" &&
      r.out === value
    );
  return (
    r.out === x.target &&
    ["grep", "wc", "sort", "uniq", "cat", "head", "tail", "base64"].includes(
      r.used.at(-1)!,
    )
  );
}
export function decode(body: string) {
  try {
    return schema.safeParse(JSON.parse(body)).data;
  } catch {
    return undefined;
  }
}
