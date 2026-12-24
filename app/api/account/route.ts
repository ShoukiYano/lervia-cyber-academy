import { createClient } from "@supabase/supabase-js";
import { z } from "zod";
import {
  checkRateLimit,
  clientIp,
  extractBearerToken,
  isAllowedOrigin,
  readJsonBody,
} from "../../../lib/server-security";

const schema = z.object({
  confirm: z.literal("DELETE"),
});

const error = (message: string, status = 400) =>
  Response.json({ message }, { status });

export async function DELETE(req: Request) {
  if (!isAllowedOrigin(req)) return error("不正な送信元です。", 403);
  if (checkRateLimit("account:delete:ip:" + clientIp(req), 20))
    return error("リクエストが多すぎます。しばらく待ってください。", 429);

  const raw = await readJsonBody(req, 4096);
  if (!raw.ok)
    return error("確認パラメータが不正です。", raw.status);

  const parsed = schema.safeParse(raw.data);
  if (!parsed.success)
    return error("アカウント削除には確認文字列 DELETE が必要です。", 400);

  const token = extractBearerToken(req);
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const secret = process.env.SUPABASE_SECRET_KEY;
  if (!token || !url || !secret)
    return error("認証情報を確認できません。", 401);

  const db = createClient(url, secret, { auth: { persistSession: false } });
  const { data: userData, error: authError } = await db.auth.getUser(token);
  const user = userData.user;
  if (authError || !user || user.is_anonymous)
    return error("再ログインしてから実行してください。", 401);

  if (checkRateLimit("account:delete:user:" + user.id, 5))
    return error("しばらく待ってから再度お試しください。", 429);

  // Best-effort cleanup of cloud backup object before deleting auth user.
  await db.storage
    .from("learning-backups")
    .remove([`${user.id}/settings.json`])
    .catch(() => null);

  const deleted = await db.auth.admin.deleteUser(user.id);
  if (deleted.error)
    return error("アカウント削除を完了できませんでした。管理者へお問い合わせください。", 500);

  return Response.json({ ok: true });
}
