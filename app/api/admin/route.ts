import { createClient } from "@supabase/supabase-js";
import { z } from "zod";
import {
  sanitizeDisplayName,
  validateEmail,
  validatePassword,
} from "../../../lib/auth-validation";
import {
  checkRateLimit,
  clientIp,
  extractBearerToken,
  isAllowedOrigin,
  readJsonBody,
} from "../../../lib/server-security";

const roleSchema = z.enum(["student", "instructor", "admin"]);

const postSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("set_role"),
    targetId: z.string().uuid(),
    role: roleSchema,
  }),
  z.object({
    action: z.literal("create_user"),
    email: z.string().max(254),
    password: z.string().max(128),
    displayName: z.string().max(50),
    role: roleSchema.default("student"),
  }),
  z.object({
    action: z.literal("delete_user"),
    targetId: z.string().uuid(),
  }),
]);

const jsonError = (message: string, status = 400) =>
  Response.json({ message }, { status });

async function requireAdmin(req: Request) {
  const token = extractBearerToken(req);
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const secret = process.env.SUPABASE_SECRET_KEY;
  if (!token || !url || !secret) {
    return { error: jsonError("認証情報を確認できません。", 401) };
  }
  const db = createClient(url, secret, { auth: { persistSession: false } });
  const { data: userData, error: authErr } = await db.auth.getUser(token);
  const user = userData.user;
  if (authErr || !user || user.is_anonymous) {
    return { error: jsonError("再ログインしてください。", 401) };
  }
  const { data: profile, error: profErr } = await db
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .single();
  if (profErr || profile?.role !== "admin") {
    return { error: jsonError("管理者権限が必要です。", 403) };
  }
  return { db, user };
}

export async function GET(req: Request) {
  if (!isAllowedOrigin(req)) return jsonError("不正な送信元です。", 403);
  if (checkRateLimit("admin:get:ip:" + clientIp(req), 120))
    return jsonError("リクエストが多すぎます。", 429);

  const auth = await requireAdmin(req);
  if ("error" in auth) return auth.error;
  const { db, user } = auth;
  if (checkRateLimit("admin:get:user:" + user.id, 60))
    return jsonError("リクエストが多すぎます。", 429);

  const [listed, profilesRes, awardsRes, logsRes, materialsRes] =
    await Promise.all([
      db.auth.admin.listUsers({ page: 1, perPage: 200 }),
      db.from("profiles").select("id,role,created_at,updated_at"),
      db.from("awards").select("owner,xp"),
      db
        .from("audit_logs")
        .select("id,actor,subject,action,created_at")
        .order("created_at", { ascending: false })
        .limit(50),
      db.from("materials").select("id", { count: "exact", head: true }),
    ]);

  if (listed.error || profilesRes.error) {
    return jsonError("管理データの取得に失敗しました。", 503);
  }

  const roleMap = new Map(
    (profilesRes.data || []).map((p) => [p.id, p.role as string]),
  );
  const awardStats = new Map<string, { cleared: number; xp: number }>();
  for (const a of awardsRes.data || []) {
    const cur = awardStats.get(a.owner) || { cleared: 0, xp: 0 };
    cur.cleared += 1;
    cur.xp += a.xp || 0;
    awardStats.set(a.owner, cur);
  }

  const users = (listed.data?.users || []).map((u) => {
    const st = awardStats.get(u.id) || { cleared: 0, xp: 0 };
    return {
      id: u.id,
      email: u.email || "",
      displayName:
        typeof u.user_metadata?.display_name === "string"
          ? u.user_metadata.display_name
          : "",
      role: roleMap.get(u.id) || "student",
      emailConfirmed: Boolean(u.email_confirmed_at),
      createdAt: u.created_at,
      lastSignInAt: u.last_sign_in_at || null,
      cleared: st.cleared,
      xp: st.xp,
    };
  });

  const summary = {
    totalUsers: users.length,
    admins: users.filter((u) => u.role === "admin").length,
    instructors: users.filter((u) => u.role === "instructor").length,
    students: users.filter((u) => u.role === "student").length,
    totalAwards: (awardsRes.data || []).length,
    materials: materialsRes.count ?? 0,
  };

  return Response.json({
    me: user.id,
    summary,
    users,
    logs: logsRes.data || [],
  });
}

export async function POST(req: Request) {
  if (!isAllowedOrigin(req)) return jsonError("不正な送信元です。", 403);
  if (checkRateLimit("admin:post:ip:" + clientIp(req), 60))
    return jsonError("リクエストが多すぎます。", 429);

  const auth = await requireAdmin(req);
  if ("error" in auth) return auth.error;
  const { db, user } = auth;
  if (checkRateLimit("admin:post:user:" + user.id, 30))
    return jsonError("操作が集中しています。少し待ってください。", 429);

  const raw = await readJsonBody(req, 16384);
  if (!raw.ok) return jsonError("入力形式を確認してください。", raw.status);
  const parsed = postSchema.safeParse(raw.data);
  if (!parsed.success) return jsonError("入力項目を確認してください。", 400);

  const body = parsed.data;

  if (body.action === "set_role") {
    if (body.targetId === user.id && body.role !== "admin") {
      return jsonError("自分自身の管理者権限は解除できません。", 400);
    }
    const updated = await db
      .from("profiles")
      .upsert(
        {
          id: body.targetId,
          role: body.role,
          updated_at: new Date().toISOString(),
        },
        { onConflict: "id" },
      )
      .select("id")
      .single();
    if (updated.error) return jsonError("ロールを更新できませんでした。", 500);
    await db
      .from("audit_logs")
      .insert({
        actor: user.id,
        subject: body.targetId,
        action: `admin set_role:${body.role}`,
      })
      .then(() => null, () => null);
    return Response.json({ ok: true });
  }

  if (body.action === "create_user") {
    const email = body.email.trim().toLowerCase();
    const emailErr = validateEmail(email);
    if (emailErr) return jsonError(emailErr, 400);
    const displayName = sanitizeDisplayName(body.displayName);
    if (!displayName)
      return jsonError("表示名を1〜50文字で入力してください。", 400);
    const pwErr = validatePassword(body.password);
    if (pwErr) return jsonError(pwErr, 400);

    const created = await db.auth.admin.createUser({
      email,
      password: body.password,
      email_confirm: true,
      user_metadata: { display_name: displayName },
    });
    if (created.error || !created.data.user) {
      return jsonError(
        created.error?.message?.toLowerCase().includes("already")
          ? "そのメールアドレスはすでに登録されています。"
          : "ユーザーを作成できませんでした。",
        400,
      );
    }
    const newId = created.data.user.id;
    const prof = await db
      .from("profiles")
      .upsert(
        { id: newId, role: body.role, updated_at: new Date().toISOString() },
        { onConflict: "id" },
      );
    if (prof.error)
      return jsonError("ロールの初期設定に失敗しました。", 500);
    await db
      .from("audit_logs")
      .insert({
        actor: user.id,
        subject: newId,
        action: `admin create_user:${body.role}`,
      })
      .then(() => null, () => null);
    return Response.json({ ok: true, id: newId });
  }

  if (body.action === "delete_user") {
    if (body.targetId === user.id) {
      return jsonError("自分自身は管理一覧から削除できません。", 400);
    }
    await db.storage
      .from("learning-backups")
      .remove([`${body.targetId}/settings.json`])
      .catch(() => null);
    const deleted = await db.auth.admin.deleteUser(body.targetId);
    if (deleted.error) return jsonError("ユーザーを削除できませんでした。", 500);
    await db
      .from("audit_logs")
      .insert({
        actor: user.id,
        subject: body.targetId,
        action: "admin delete_user",
      })
      .then(() => null, () => null);
    return Response.json({ ok: true });
  }

  return jsonError("未対応の操作です。", 400);
}
