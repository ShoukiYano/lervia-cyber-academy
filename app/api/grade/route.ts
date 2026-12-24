import { trialCommands, trialIds } from "../../../lib/trial";
import { z } from "zod";
import { createHmac, randomUUID } from "node:crypto";
import { createClient } from "@supabase/supabase-js";
import { initial, execute } from "../../../lib/shell";
import { all, isCTF, passed, xp } from "../../../lib/course";
const key = process.env.SUPABASE_SECRET_KEY || randomUUID();
const sign = (s: string) => createHmac("sha256", key).update(s).digest("hex");
const buckets = new Map<string, { until: number; count: number }>();
function limited(key: string, max: number) {
  const now = Date.now(),
    bucket = buckets.get(key);
  if (bucket && bucket.until > now) return ++bucket.count > max;
  if (buckets.size > 4096) {
    for (const [k, v] of buckets) if (v.until <= now) buckets.delete(k);
    if (buckets.size > 4096) return true;
  }
  buckets.set(key, { until: now + 60000, count: 1 });
  return false;
}
export async function POST(req: Request) {
  if (Number(req.headers.get("content-length")) > 65536)
    return Response.json({ ok: false }, { status: 413 });
  const ip = req.headers.get("x-real-ip") || "local";
  if (limited("ip:" + ip, 240))
    return Response.json({ ok: false }, { status: 429 });
  const data = z
    .object({
      i: z
        .number()
        .int()
        .min(0)
        .max(all.length - 1),
      lines: z.array(z.string().max(1024)).max(50).optional(),
      practice: z.boolean().optional(),
      ticket: z.string().max(128).optional(),
      flag: z.string().max(128).optional(),
    })
    .safeParse(await req.json().catch(() => null));
  if (!data.success) return Response.json({ ok: false }, { status: 400 });
  const { i, lines = [], ticket, flag } = data.data;
  let ok = false;
  const secret = process.env.SUPABASE_SECRET_KEY,
    url = process.env.NEXT_PUBLIC_SUPABASE_URL,
    token = req.headers.get("authorization")?.slice(7);
  const db = token && secret && url ? createClient(url, secret) : null;
  const user = db && token ? (await db.auth.getUser(token)).data.user : null;
  if ((token && !user) || user?.is_anonymous)
    return Response.json({ ok: false }, { status: 401 });
  if (!user) {
    if (!trialIds.includes(i) || data.data.practice || ticket || flag)
      return Response.json({ ok: false }, { status: 401 });
    if (lines.length !== 1 || !trialCommands.includes(lines[0]))
      return Response.json({ ok: false });
    const result = execute(initial(), lines[0]);
    return Response.json({ ok: passed(i, result), out: result.out });
  }
  const subject = (data.data.practice ? "practice:" : "rank:") + user.id;
  if (limited(subject, 90))
    return Response.json({ ok: false }, { status: 429 });
  if (isCTF(i)) {
    const stamp = ticket?.split(".")[0] || String(Date.now()),
      id = subject + "-" + i + "-" + stamp;
    const answer = "STUDY{" + sign("flag" + id).slice(0, 12) + "}";
    if (!ticket) {
      const file = [
        ".memo",
        "note.txt",
        "event.log",
        "code.txt",
        "hex.txt",
        "night.log",
        "net.log",
        "change.log",
        ".vault",
        "incident.log",
      ][i - 30];
      const b = Buffer.from(answer).toString("base64");
      const text = [
        answer,
        "archive\n" + answer,
        "INFO online\n".repeat(120) + "ALERT " + answer + "\nINFO end",
        b,
        Buffer.from(answer).toString("hex"),
        "15:00 normal\n03:11 " + answer,
        "ALLOW local\nDENY " + answer,
        "READ docs\nMODIFY " + answer,
        b,
        "incident 07\n" + b,
      ][i - 30];
      return Response.json({
        files: { [file]: text },
        ticket: stamp + "." + sign(id),
      });
    }
    ok =
      ticket === stamp + "." + sign(id) &&
      Number(stamp) <= Date.now() &&
      Date.now() - Number(stamp) < 900000 &&
      flag === answer;
  } else {
    let v = initial();
    for (const l of lines) {
      const r = execute(v, l);
      v = r.v;
      ok = passed(i, r);
    }
  }
  if (ok && db && user && !data.data.practice) {
    const { error } = await db
      .from("awards")
      .upsert(
        { owner: user.id, lesson: i, xp: xp(i) },
        { onConflict: "owner,lesson", ignoreDuplicates: true },
      );
    if (error) return Response.json({ ok: false }, { status: 500 });
  }
  return Response.json({ ok });
}
