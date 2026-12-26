import { createClient } from "@supabase/supabase-js";
import { z } from "zod";
import { all, ctfNumber, isCTF } from "../../../lib/course";
import {
  analyzeWeakChapters,
  buildProgressCsv,
  isValidHttpsUrl,
} from "../../../lib/admin-governance";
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
  z.object({
    action: z.literal("revoke_user_sessions"),
    targetId: z.string().uuid(),
  }),
  z.object({
    action: z.literal("revoke_session"),
    sessionId: z.string().uuid(),
  }),
  z.object({
    action: z.literal("create_assignment"),
    targetUser: z.string().uuid().optional().or(z.literal("")),
    cohort: z.string().trim().min(1).max(80).default("全体"),
    lessonId: z.number().int().min(0).max(all.length - 1),
    dueAt: z.string().optional().or(z.literal("")),
  }),
  z.object({
    action: z.literal("delete_assignment"),
    id: z.string().uuid(),
  }),
  z.object({
    action: z.literal("save_sso_provider"),
    name: z.string().trim().min(1).max(80),
    protocol: z.enum(["SAML", "OIDC"]),
    domain: z.string().trim().min(3).max(120),
    issuerUrl: z.string().trim().min(8).max(500),
    clientId: z.string().trim().max(200).default(""),
    metadataUrl: z.string().trim().max(500).default(""),
    enabled: z.boolean().default(false),
  }),
  z.object({
    action: z.literal("delete_sso_provider"),
    id: z.string().uuid(),
  }),
  z.object({
    action: z.literal("resolve_alert"),
    id: z.string().uuid(),
    status: z.enum(["open", "reviewed", "dismissed", "actioned"]),
    note: z.string().trim().max(300).default(""),
  }),
  z.object({
    action: z.literal("approve_registration"),
    requestId: z.string().uuid(),
    role: roleSchema.default("student"),
    note: z.string().trim().max(300).default(""),
  }),
  z.object({
    action: z.literal("reject_registration"),
    requestId: z.string().uuid(),
    note: z.string().trim().max(300).default(""),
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

  const [
    listed,
    profilesRes,
    awardsRes,
    logsRes,
    materialsRes,
    sessionsRes,
    assignmentsRes,
    ssoRes,
    alertsRes,
    requestsRes,
  ] = await Promise.all([
    db.auth.admin.listUsers({ page: 1, perPage: 200 }),
    db.from("profiles").select("id,role,created_at,updated_at"),
    db.from("awards").select("owner,lesson,xp"),
    db
      .from("audit_logs")
      .select("id,actor,subject,action,created_at")
      .order("created_at", { ascending: false })
      .limit(50),
    db.from("materials").select("id", { count: "exact", head: true }),
    db
      .from("login_sessions")
      .select("id,user_id,ip,device_label,created_at,last_seen_at,revoked_at")
      .order("last_seen_at", { ascending: false })
      .limit(100),
    db
      .from("admin_assignments")
      .select("id,target_user,cohort,lesson_id,title,due_at,created_at")
      .order("created_at", { ascending: false })
      .limit(100),
    db
      .from("sso_providers")
      .select("id,name,protocol,domain,issuer_url,client_id,metadata_url,enabled,updated_at")
      .order("name"),
    db
      .from("security_alerts")
      .select(
        "id,user_id,kind,severity,detail,evidence,status,created_at,resolved_at,resolution_note",
      )
      .order("created_at", { ascending: false })
      .limit(100),
    db
      .from("registration_requests")
      .select(
        "id,user_id,email,display_name,note,status,requested_ip,created_at,reviewed_by,reviewed_at,review_note",
      )
      .order("created_at", { ascending: false })
      .limit(200),
  ]);

  if (listed.error || profilesRes.error) {
    return jsonError("管理データの取得に失敗しました。", 503);
  }

  const roleMap = new Map(
    (profilesRes.data || []).map((p) => [p.id, p.role as string]),
  );
  const awardsData = awardsRes.data || [];
  const awardStats = new Map<string, { cleared: number; xp: number }>();
  for (const a of awardsData) {
    const cur = awardStats.get(a.owner) || { cleared: 0, xp: 0 };
    cur.cleared += 1;
    cur.xp += a.xp || 0;
    awardStats.set(a.owner, cur);
  }

  const users = (listed.data?.users || [])
    .filter((u) => u.user_metadata?.approval_status !== "pending")
    .map((u) => {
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

  const urlObj = new URL(req.url);
  if (urlObj.searchParams.get("format") === "csv") {
    const csv = buildProgressCsv(users);
    return new Response(csv, {
      status: 200,
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": 'attachment; filename="academy-progress.csv"',
        "Cache-Control": "no-store",
      },
    });
  }

  const weakChapters = analyzeWeakChapters(
    users.map((u) => u.id),
    awardsData.map((a) => ({ owner: a.owner, lesson: a.lesson })),
  );

  const migrationReady =
    !sessionsRes.error &&
    !assignmentsRes.error &&
    !ssoRes.error &&
    !alertsRes.error;
  const approvalMigrationReady = !requestsRes.error;

  const openAlerts = (alertsRes.data || []).filter((a) => a.status === "open").length;
  const registrationRequests = requestsRes.data || [];
  const pendingRequests = registrationRequests.filter(
    (r) => r.status === "pending",
  ).length;

  const summary = {
    totalUsers: users.length,
    admins: users.filter((u) => u.role === "admin").length,
    instructors: users.filter((u) => u.role === "instructor").length,
    students: users.filter((u) => u.role === "student").length,
    totalAwards: awardsData.length,
    materials: materialsRes.count ?? 0,
    openAlerts,
    pendingRequests,
  };

  const lessons = all.map((m, idx) => ({
    id: idx,
    label: `${isCTF(idx) ? "CTF" : "M"}${String(isCTF(idx) ? ctfNumber(idx) : idx + 1).padStart(3, "0")} ${m.title}`,
  }));

  return Response.json({
    me: user.id,
    migrationReady,
    approvalMigrationReady,
    summary,
    users,
    logs: logsRes.data || [],
    sessions: sessionsRes.data || [],
    weakChapters,
    assignments: assignmentsRes.data || [],
    ssoProviders: ssoRes.data || [],
    alerts: alertsRes.data || [],
    registrationRequests,
    lessons,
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

  async function logAudit(subject: string, action: string) {
    await db
      .from("audit_logs")
      .insert({ actor: user.id, subject, action })
      .then(() => null, () => null);
  }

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
    await logAudit(body.targetId, `admin set_role:${body.role}`);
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
    await logAudit(newId, `admin create_user:${body.role}`);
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
    await logAudit(body.targetId, "admin delete_user");
    return Response.json({ ok: true });
  }

  if (body.action === "revoke_user_sessions") {
    const rpc = await db.rpc("admin_revoke_user_sessions", {
      target: body.targetId,
      actor: user.id,
    });
    if (rpc.error) {
      return jsonError(
        "セッション強制ログアウトに失敗しました。SQL 012 が適用されているか確認してください。",
        503,
      );
    }
    await logAudit(body.targetId, "admin revoke_all_sessions");
    return Response.json({ ok: true, removed: rpc.data ?? 0 });
  }

  if (body.action === "revoke_session") {
    const upd = await db
      .from("login_sessions")
      .update({
        revoked_at: new Date().toISOString(),
        revoked_by: user.id,
      })
      .eq("id", body.sessionId)
      .select("user_id")
      .single();
    if (upd.error) {
      return jsonError("セッションを無効化できませんでした（SQL 012 を確認）。", 503);
    }
    await logAudit(upd.data.user_id, `admin revoke_session:${body.sessionId}`);
    return Response.json({ ok: true });
  }

  if (body.action === "create_assignment") {
    const lesson = all[body.lessonId];
    if (!lesson) return jsonError("課題が見つかりません。", 400);
    let dueIso: string | null = null;
    if (body.dueAt) {
      const parsedDate = Date.parse(body.dueAt);
      if (Number.isNaN(parsedDate))
        return jsonError("期限日時の形式が不正です。", 400);
      dueIso = new Date(parsedDate).toISOString();
    }
    const inserted = await db
      .from("admin_assignments")
      .insert({
        target_user: body.targetUser || null,
        cohort: body.cohort,
        lesson_id: body.lessonId,
        title: lesson.title,
        due_at: dueIso,
        created_by: user.id,
      })
      .select("id")
      .single();
    if (inserted.error)
      return jsonError("課題をアサインできませんでした（SQL 012 を確認）。", 503);
    await logAudit(inserted.data.id, `admin assign:${body.lessonId}`);
    return Response.json({ ok: true, id: inserted.data.id });
  }

  if (body.action === "delete_assignment") {
    const del = await db
      .from("admin_assignments")
      .delete()
      .eq("id", body.id);
    if (del.error) return jsonError("アサインを削除できませんでした。", 503);
    await logAudit(body.id, "admin delete_assignment");
    return Response.json({ ok: true });
  }

  if (body.action === "save_sso_provider") {
    if (!isValidHttpsUrl(body.issuerUrl))
      return jsonError("Issuer URL は https:// で始まる有効なURLを指定してください。", 400);
    if (body.metadataUrl && !isValidHttpsUrl(body.metadataUrl))
      return jsonError("Metadata URL は https:// で始まる有効なURLを指定してください。", 400);

    const saved = await db
      .from("sso_providers")
      .upsert(
        {
          name: body.name,
          protocol: body.protocol,
          domain: body.domain.toLowerCase(),
          issuer_url: body.issuerUrl,
          client_id: body.clientId,
          metadata_url: body.metadataUrl,
          enabled: body.enabled,
          updated_by: user.id,
          updated_at: new Date().toISOString(),
        },
        { onConflict: "name" },
      )
      .select("id")
      .single();
    if (saved.error)
      return jsonError("SSO 設定を保存できませんでした（SQL 012 を確認）。", 503);
    await logAudit(saved.data.id, `admin save_sso:${body.protocol}:${body.name}`);
    return Response.json({ ok: true, id: saved.data.id });
  }

  if (body.action === "delete_sso_provider") {
    const del = await db.from("sso_providers").delete().eq("id", body.id);
    if (del.error) return jsonError("SSO 設定を削除できませんでした。", 503);
    await logAudit(body.id, "admin delete_sso");
    return Response.json({ ok: true });
  }

  if (body.action === "resolve_alert") {
    const upd = await db
      .from("security_alerts")
      .update({
        status: body.status,
        resolution_note: body.note,
        resolved_by: user.id,
        resolved_at: body.status === "open" ? null : new Date().toISOString(),
      })
      .eq("id", body.id)
      .select("id")
      .single();
    if (upd.error)
      return jsonError("アラートの更新に失敗しました（SQL 012 を確認）。", 503);
    await logAudit(body.id, `admin alert:${body.status}`);
    return Response.json({ ok: true });
  }

  if (body.action === "approve_registration") {
    const reqRes = await db
      .from("registration_requests")
      .select("id,user_id,email,display_name,status")
      .eq("id", body.requestId)
      .single();
    if (reqRes.error || !reqRes.data) {
      return jsonError(
        "登録申請が見つかりません（SQL 013 が適用されているか確認してください）。",
        404,
      );
    }
    const reqRow = reqRes.data;
    if (reqRow.status !== "pending") {
      return jsonError("この申請はすでに処理済みです。", 409);
    }
    if (!reqRow.user_id) {
      return jsonError("申請に紐づくアカウント情報が見つかりません。", 400);
    }

    const unbanned = await db.auth.admin.updateUserById(reqRow.user_id, {
      ban_duration: "none",
      email_confirm: true,
      user_metadata: {
        display_name: reqRow.display_name,
        approval_status: "approved",
      },
    });
    if (unbanned.error) {
      return jsonError("アカウントの承認処理（有効化）に失敗しました。", 500);
    }

    const prof = await db
      .from("profiles")
      .upsert(
        {
          id: reqRow.user_id,
          role: body.role,
          updated_at: new Date().toISOString(),
        },
        { onConflict: "id" },
      );
    if (prof.error) {
      return jsonError("ロールの設定に失敗しました。", 500);
    }

    const updated = await db
      .from("registration_requests")
      .update({
        status: "approved",
        reviewed_by: user.id,
        reviewed_at: new Date().toISOString(),
        review_note: body.note,
      })
      .eq("id", body.requestId)
      .eq("status", "pending");
    if (updated.error) {
      return jsonError("申請ステータスの更新に失敗しました。", 500);
    }

    await logAudit(
      reqRow.user_id,
      `admin approve_registration:${body.role}:${reqRow.email}`,
    );
    return Response.json({ ok: true });
  }

  if (body.action === "reject_registration") {
    const reqRes = await db
      .from("registration_requests")
      .select("id,user_id,email,status")
      .eq("id", body.requestId)
      .single();
    if (reqRes.error || !reqRes.data) {
      return jsonError(
        "登録申請が見つかりません（SQL 013 が適用されているか確認してください）。",
        404,
      );
    }
    const reqRow = reqRes.data;
    if (reqRow.status !== "pending") {
      return jsonError("この申請はすでに処理済みです。", 409);
    }

    if (reqRow.user_id) {
      await db.auth.admin.deleteUser(reqRow.user_id).catch(() => null);
    }

    const updated = await db
      .from("registration_requests")
      .update({
        status: "rejected",
        reviewed_by: user.id,
        reviewed_at: new Date().toISOString(),
        review_note: body.note,
      })
      .eq("id", body.requestId)
      .eq("status", "pending");
    if (updated.error) {
      return jsonError("申請ステータスの更新に失敗しました。", 500);
    }

    await logAudit(
      reqRow.id,
      `admin reject_registration:${reqRow.email}`,
    );
    return Response.json({ ok: true });
  }

  return jsonError("未対応の操作です。", 400);
}
