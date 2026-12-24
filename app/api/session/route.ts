import { createClient } from "@supabase/supabase-js";
import { z } from "zod";
import { parseDeviceLabel } from "../../../lib/admin-governance";
import {
  checkRateLimit,
  clientIp,
  extractBearerToken,
  isAllowedOrigin,
  readJsonBody,
} from "../../../lib/server-security";

const bodySchema = z.object({
  sessionId: z.string().uuid().optional(),
});

export async function POST(req: Request) {
  if (!isAllowedOrigin(req))
    return Response.json({ ok: false }, { status: 403 });
  if (checkRateLimit("session:ip:" + clientIp(req), 120))
    return Response.json({ ok: false }, { status: 429 });

  const token = extractBearerToken(req);
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const secret = process.env.SUPABASE_SECRET_KEY;
  if (!token || !url || !secret)
    return Response.json({ ok: false }, { status: 401 });

  const db = createClient(url, secret, { auth: { persistSession: false } });
  const { data: userData } = await db.auth.getUser(token);
  const user = userData.user;
  if (!user || user.is_anonymous)
    return Response.json({ ok: false }, { status: 401 });

  const raw = await readJsonBody(req, 4096);
  const parsed = raw.ok ? bodySchema.safeParse(raw.data) : null;
  const sessionId = parsed?.success ? parsed.data.sessionId : undefined;

  const ip = clientIp(req);
  const userAgent = (req.headers.get("user-agent") || "").slice(0, 300);
  const deviceLabel = parseDeviceLabel(userAgent);
  const nowIso = new Date().toISOString();

  if (sessionId) {
    const existing = await db
      .from("login_sessions")
      .select("id,revoked_at")
      .eq("id", sessionId)
      .eq("user_id", user.id)
      .maybeSingle();
    if (existing.error) {
      // Migration 012 not applied yet — degrade gracefully.
      return Response.json({ ok: true, tracked: false });
    }
    if (existing.data?.revoked_at) {
      return Response.json({ ok: false, revoked: true }, { status: 401 });
    }
    if (existing.data) {
      await db
        .from("login_sessions")
        .update({ ip, user_agent: userAgent, device_label: deviceLabel, last_seen_at: nowIso })
        .eq("id", sessionId)
        .eq("user_id", user.id);
      return Response.json({ ok: true, sessionId, tracked: true });
    }
  }

  const inserted = await db
    .from("login_sessions")
    .insert({
      user_id: user.id,
      ip,
      user_agent: userAgent,
      device_label: deviceLabel,
      created_at: nowIso,
      last_seen_at: nowIso,
    })
    .select("id")
    .single();

  if (inserted.error) {
    return Response.json({ ok: true, tracked: false });
  }
  return Response.json({ ok: true, sessionId: inserted.data.id, tracked: true });
}
