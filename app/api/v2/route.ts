import { rooms } from "../../../lib/labs/rooms";
import { courseFor } from "../../../lib/v2/courses";
import { createClient } from "@supabase/supabase-js";
import { request, empty, play, type State } from "../../../lib/v2/engine";
import {
  checkRateLimit,
  clientIp,
  extractBearerToken,
  isAllowedOrigin,
  readJsonBody,
} from "../../../lib/server-security";
const error = (message: string, status = 400) =>
  Response.json({ message }, { status });
export async function POST(req: Request) {
  try {
    if (!isAllowedOrigin(req)) return error("不正な送信元です", 403);
    if (checkRateLimit("v2:ip:" + clientIp(req), 240))
      return error("リクエストが多すぎます。しばらく待ってください。", 429);
    const raw = await readJsonBody(req, 524288);
    if (!raw.ok)
      return error(
        raw.status === 413
          ? "入力サイズが上限を超えています。"
          : "セッションと入力を確認してください。",
        raw.status,
      );
    const body = request.parse(raw.data);
    const course = body.action === "start" ? courseFor(body.id) : null;
    const room = rooms.find((r) => r.id === course?.room);
    const token = extractBearerToken(req);
    if (
      !token ||
      !process.env.NEXT_PUBLIC_SUPABASE_URL ||
      !process.env.SUPABASE_SECRET_KEY
    )
      return error("ログインが必要です", 401);
    const db = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.SUPABASE_SECRET_KEY!,
      { auth: { persistSession: false } },
    );
    const user = (await db.auth.getUser(token)).data.user;
    if (!user || user.is_anonymous) return error("再ログインしてください", 401);
    if (checkRateLimit("v2:user:" + user.id, 180))
      return error("操作が集中しています。少し待ってから再試行してください。", 429);
    const table = "academy_v2";
    const { data, error: failure } = await db
      .from(table)
      .select("state")
      .eq("owner", user.id)
      .maybeSingle();
    if (failure) return error("教材の保存先を確認してください（SQL 006）", 503);
    const s: State = data?.state ?? empty();
    if (body.action !== "sync" && s.version !== body.version)
      return error("進捗が更新されました。再読み込みしてください。", 409);
    const passed =
      !!room &&
      (
        await db
          .from("lab_sessions")
          .select("done")
          .eq("room_id", room.id)
          .eq("owner", user.id)
          .maybeSingle()
      ).data?.done === room.tasks.length;
    const view = play(s, body, Date.now(), passed, user.id);
    if (body.action !== "sync") {
      const row = { owner: user.id, state: s, version: s.version };
      const saved = await (
        data
          ? db
              .from(table)
              .update(row)
              .eq("owner", user.id)
              .eq("version", body.version)
          : db.from(table).insert(row)
      )
        .select("version")
        .single();
      if (saved.error) return error("保存競合。再読み込みしてください。", 409);
    }
    return Response.json(view);
  } catch (cause) {
    if (cause instanceof Error && cause.message === "前提課題が未完了です")
      return error(cause.message, 403);
    return error(
      "セッションと入力を確認してください。期限切れの場合は再起動してください。",
    );
  }
}
