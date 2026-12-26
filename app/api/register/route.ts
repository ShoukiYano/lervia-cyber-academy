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
  isAllowedOrigin,
  readJsonBody,
} from "../../../lib/server-security";

const registerSchema = z.object({
  displayName: z.string().max(50),
  email: z.string().max(254),
  password: z.string().max(128),
  passwordConfirm: z.string().max(128).optional(),
  note: z.string().max(300).optional().default(""),
  terms: z.literal(true),
});

const jsonError = (message: string, status = 400) =>
  Response.json({ ok: false, message }, { status });

export async function POST(req: Request) {
  if (!isAllowedOrigin(req)) return jsonError("不正な送信元です。", 403);

  const ip = clientIp(req);
  if (checkRateLimit("register:ip:" + ip, 10)) {
    return jsonError(
      "申請リクエストが集中しています。しばらく待ってから再度お試しください。",
      429,
    );
  }

  const raw = await readJsonBody(req, 8192);
  if (!raw.ok) return jsonError("入力形式を確認してください。", raw.status);

  const parsed = registerSchema.safeParse(raw.data);
  if (!parsed.success) {
    return jsonError(
      "必須項目を入力し、利用規約とプライバシーポリシーに同意してください。",
      400,
    );
  }

  const body = parsed.data;
  const displayName = sanitizeDisplayName(body.displayName);
  if (!displayName) {
    return jsonError(
      "表示名を1〜50文字で入力してください。空白だけの名前は使えません。",
      400,
    );
  }

  const email = body.email.trim().toLowerCase();
  const emailErr = validateEmail(email);
  if (emailErr) return jsonError(emailErr, 400);

  const pwErr = validatePassword(body.password, body.passwordConfirm);
  if (pwErr) return jsonError(pwErr, 400);

  const note = body.note.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "").trim().slice(0, 300);

  if (checkRateLimit("register:email:" + email, 5)) {
    return jsonError(
      "同じメールアドレスでの申請が続いています。しばらく待ってから再度お試しください。",
      429,
    );
  }

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const secret = process.env.SUPABASE_SECRET_KEY;
  if (!url || !secret) {
    return jsonError(
      "サーバーの認証設定が未完了です。管理者へお問い合わせください。",
      503,
    );
  }

  const db = createClient(url, secret, { auth: { persistSession: false } });

  // Check if a pending request already exists for this email
  const existingReq = await db
    .from("registration_requests")
    .select("id")
    .ilike("email", email)
    .eq("status", "pending")
    .maybeSingle();

  if (existingReq.error) {
    return jsonError(
      "登録申請機能の初期化（SQL 013 の適用）が完了していません。管理者へお問い合わせください。",
      503,
    );
  }

  if (existingReq.data) {
    return jsonError(
      "このメールアドレスはすでに新規登録申請を受け付けています。管理者の承認をお待ちください。",
      409,
    );
  }

  // Create a suspended (banned) auth user so passwords are never stored in plaintext
  // and login is strictly blocked by Supabase Auth until an admin approves the request.
  const created = await db.auth.admin.createUser({
    email,
    password: body.password,
    email_confirm: true,
    ban_duration: "876000h",
    user_metadata: {
      display_name: displayName,
      approval_status: "pending",
    },
  });

  if (created.error || !created.data.user) {
    const msg = (created.error?.message || "").toLowerCase();
    if (msg.includes("already") || msg.includes("exists")) {
      return jsonError(
        "このメールアドレスはすでに登録されているか、承認待ちです。ログインをお試しください。",
        409,
      );
    }
    return jsonError(
      "申請を処理できませんでした。入力内容を確認して再度お試しください。",
      400,
    );
  }

  const userId = created.data.user.id;

  const inserted = await db
    .from("registration_requests")
    .insert({
      user_id: userId,
      email,
      display_name: displayName,
      note,
      status: "pending",
      requested_ip: ip,
    })
    .select("id")
    .single();

  if (inserted.error) {
    // Roll back the temporary banned auth user to keep DB consistent
    await db.auth.admin.deleteUser(userId).catch(() => null);
    return jsonError(
      "申請データの保存に失敗しました。しばらく待ってから再度お試しください。",
      500,
    );
  }

  await db
    .from("audit_logs")
    .insert({
      actor: null,
      subject: inserted.data.id,
      action: `registration_request:${email}`,
    })
    .then(() => null, () => null);

  return Response.json(
    {
      ok: true,
      requestId: inserted.data.id,
      message:
        "新規登録の申請を受け付けました。管理者が承認すると、設定したメールアドレスとパスワードでログインできるようになります。",
    },
    { status: 201 },
  );
}
