import { trialCommands, trialIds } from "../../../lib/trial";
import { z } from "zod";
import { createHmac, randomUUID } from "node:crypto";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { initial, execute } from "../../../lib/shell";
import { all, isCTF, passed, xp } from "../../../lib/course";
import {
  isSuspiciousCtfSpeed,
  type AlertKind,
  type AlertSeverity,
} from "../../../lib/admin-governance";
import {
  checkRateLimit,
  clientIp,
  extractBearerToken,
  isAllowedOrigin,
  readJsonBody,
  safeEqual,
} from "../../../lib/server-security";
const key = process.env.SUPABASE_SECRET_KEY || randomUUID();
const sign = (s: string) => createHmac("sha256", key).update(s).digest("hex");

// In-memory anti-cheat trackers (best-effort; alerts persisted to security_alerts)
const issuedFlags = new Map<string, { owner: string; lesson: number; at: number }>();
const recentFailures = new Map<string, number[]>();

function rememberIssuedFlag(flagValue: string, owner: string, lesson: number) {
  if (issuedFlags.size > 4096) {
    const cutoff = Date.now() - 3600_000;
    for (const [k, v] of issuedFlags) {
      if (v.at < cutoff) issuedFlags.delete(k);
    }
  }
  issuedFlags.set(flagValue, { owner, lesson, at: Date.now() });
}

function recordFailureBurst(userId: string): number {
  const now = Date.now();
  const list = (recentFailures.get(userId) || []).filter((t) => now - t < 60_000);
  list.push(now);
  if (recentFailures.size > 2048) recentFailures.clear();
  recentFailures.set(userId, list);
  return list.length;
}

async function reportSecurityAlert(
  db: SupabaseClient | null,
  userId: string,
  kind: AlertKind,
  severity: AlertSeverity,
  detail: string,
  evidence: Record<string, unknown>,
) {
  if (!db) return;
  try {
    await db.from("security_alerts").insert({
      user_id: userId,
      kind,
      severity,
      detail: detail.slice(0, 500),
      evidence,
    });
  } catch {
    // Ignore if migration 012 is not yet applied
  }
}
export async function POST(req: Request) {
  if (!isAllowedOrigin(req))
    return Response.json({ ok: false }, { status: 403 });
  const ip = clientIp(req);
  if (checkRateLimit("grade:ip:" + ip, 240))
    return Response.json({ ok: false }, { status: 429 });
  const raw = await readJsonBody(req, 65536);
  if (!raw.ok) return Response.json({ ok: false }, { status: raw.status });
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
    .safeParse(raw.data);
  if (!data.success) return Response.json({ ok: false }, { status: 400 });
  const { i, lines = [], ticket, flag } = data.data;
  let ok = false;
  const secret = process.env.SUPABASE_SECRET_KEY,
    url = process.env.NEXT_PUBLIC_SUPABASE_URL,
    token = extractBearerToken(req);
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
  if (checkRateLimit("grade:" + subject, 90))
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
      rememberIssuedFlag(answer, user.id, i);
      return Response.json({
        files: { [file]: text },
        ticket: stamp + "." + sign(id),
      });
    }
    const stampNum = Number(stamp);
    const elapsedMs = Date.now() - stampNum;
    ok =
      Number.isFinite(stampNum) &&
      safeEqual(ticket, stamp + "." + sign(id)) &&
      stampNum <= Date.now() &&
      elapsedMs < 900000 &&
      typeof flag === "string" &&
      safeEqual(flag, answer);

    if (ok && isSuspiciousCtfSpeed(elapsedMs)) {
      await reportSecurityAlert(
        db,
        user.id,
        "SPEED_ANOMALY",
        "medium",
        `CTF #${i - 29} を ${Math.round(elapsedMs / 100) / 10} 秒でクリアしました。`,
        { lesson: i, elapsedMs },
      );
    } else if (!ok && typeof flag === "string") {
      const reused = issuedFlags.get(flag.trim());
      if (reused && reused.owner !== user.id) {
        await reportSecurityAlert(
          db,
          user.id,
          "FLAG_REUSE",
          "high",
          `別ユーザーに発行された CTF #${reused.lesson - 29} のFLAGが提出されました。`,
          { lesson: i, originalOwner: reused.owner },
        );
      }
      const failCount = recordFailureBurst(user.id);
      if (failCount === 5 || failCount === 15) {
        await reportSecurityAlert(
          db,
          user.id,
          "BRUTE_FORCE",
          failCount >= 15 ? "high" : "medium",
          `60秒間に ${failCount} 回の連続誤答が検知されました（課題 #${i}）。`,
          { lesson: i, failCount },
        );
      }
    }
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
