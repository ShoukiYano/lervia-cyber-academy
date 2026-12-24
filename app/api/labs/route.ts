import { z } from "zod";
import { createClient } from "@supabase/supabase-js";
import {
  definition,
  publicRoom,
  type Session,
  type Room,
} from "../../../lib/labs/model";
import { updateLabBrand } from "../../../lib/branding";
import { advance, createSession, present } from "../../../lib/labs/session";
import { rooms } from "../../../lib/labs/rooms";
import { seal, read } from "../../../lib/labs/proof";
import { handover } from "../../../lib/labs/voyage";
import {
  checkRateLimit,
  clientIp,
  extractBearerToken,
  isAllowedOrigin,
  readJsonBody,
} from "../../../lib/server-security";
const request = z.object({
  guest: z.string().uuid(),
  id: z.number().int().positive().optional(),
  parentProof: z.string().max(900000).optional(),
  proof: z.string().max(900000).optional(),
  version: z.number().int().optional(),
  admin: z.enum(["list", "save", "preview"]).optional(),
  definition: definition.optional(),
  action: z
    .object({
      kind: z.enum([
        "sync",
        "start",
        "pause",
        "stop",
        "restart",
        "reset",
        "resume",
        "extend",
        "answer",
        "hint",
        "command",
        "visit",
        "ops",
        "node",
        "apply",
        "dispatch",
        "select",
        "note",
        "retry",
      ]),
      machine: z.enum(["lab", "box"]).optional(),
      value: z.string().max(1024).optional(),
      index: z.number().int().min(0).max(30).optional(),
    })
    .optional(),
});
const error = (message: string, status = 400) =>
  Response.json({ message }, { status });
export async function POST(req: Request) {
  if (!isAllowedOrigin(req)) return error("不正な送信元です。", 403);
  if (checkRateLimit("labs:ip:" + clientIp(req), 240))
    return error("リクエストが多すぎます。しばらく待ってください。", 429);
  const raw = await readJsonBody(req, 1900000);
  if (!raw.ok)
    return error(
      raw.status === 413 ? "入力上限" : "教材または入力の形式を確認してください。",
      raw.status,
    );
  const parsed = request.safeParse(raw.data);
  if (!parsed.success) return error("教材または入力の形式を確認してください。");
  const body = parsed.data,
    now = Date.now();
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL,
    secret = process.env.SUPABASE_SECRET_KEY,
    token = extractBearerToken(req);
  const db =
    token && url && secret
      ? createClient(url, secret, { auth: { persistSession: false } })
      : null;
  const user = db && token ? (await db.auth.getUser(token)).data.user : null;
  if (!user || user.is_anonymous) return error("認証を確認してください。", 401);
  if (checkRateLimit("labs:user:" + user.id, 180))
    return error("操作が集中しています。少し待ってから再試行してください。", 429);
  const owner = user.id;
  let admin = false,
    catalog: Room[] = rooms;
  if (db && user) {
    const profile = await db
      .from("profiles")
      .select("role")
      .eq("id", user.id)
      .single();
    admin = profile.data?.role === "admin";
    const stored = await db.from("lab_rooms").select("definition");
    if (stored.error)
      return error("仮想ラボ用のSQL 003を適用してください。", 503);
    catalog = [
      ...rooms,
      ...stored.data.map((x) => definition.parse(x.definition)),
    ];
  }
  if (body.admin) {
    if (!admin || !db || !user) return error("管理者権限が必要です。", 403);
    if (body.admin === "list") return Response.json(catalog);
    const data = body.definition;
    if (
      !data ||
      data.id < 100 ||
      data.tasks[0].type !== "AUTO_CHECK" ||
      JSON.stringify(data).length > 80000
    )
      return error("追加教材には100以上のIDと先頭の接続確認タスクが必要です。");
    if (body.admin === "save") {
      const saved = await db.from("lab_rooms").upsert({
        id: data.id,
        definition: data,
        updated_at: new Date().toISOString(),
      });
      if (saved.error) return error("教材を保存できません。", 500);
      return Response.json({ ok: true });
    }
    catalog = [data];
  }
  const visible = catalog.filter(
    (r) => r.published || body.admin === "preview",
  );
  if (!body.id) {
    const scores: Record<number, { done: number; earned: number }> = {};
    if (db && user) {
      const { data, error: e } = await db
        .from("lab_sessions")
        .select("room_id,done,earned")
        .eq("owner", owner);
      if (e) return error("進捗を取得できません。", 503);
      for (const row of data)
        scores[row.room_id] = { done: row.done, earned: row.earned };
    }
    return Response.json({ rooms: visible.map(publicRoom), scores, admin });
  }
  const room = visible.find((x) => x.id === body.id);
  if (!room) return error("ルームが見つかりません。", 404);
  const local = !db || body.admin === "preview";
  let s: Session | undefined;
  if (local && body.proof) {
    try {
      s = read(body.proof);
    } catch {
      return error(
        "セッションを検証できません。保存データの署名キーを確認してください。",
        409,
      );
    }
  }
  if (!local && db) {
    const row = await db
      .from("lab_sessions")
      .select("state")
      .eq("owner", owner)
      .eq("room_id", room.id)
      .maybeSingle();
    if (row.error) return error("セッション取得に失敗しました。", 503);
    s = row.data?.state;
  }
  if (s && (s.owner !== owner || s.room !== room.id))
    return error("このセッションは利用できません。", 403);
  const fresh = !s;
  if (!s) s = createSession(room, owner, now);
  else updateLabBrand(s);
  const rev = s.version,
    action = body.action || { kind: "sync" };
  const stale =
    body.version !== undefined &&
    rev !== body.version &&
    action.kind !== "sync";
  if (
    room.id >= 21 &&
    room.id <= 23 &&
    (fresh ||
      (!stale && action.kind === "retry" && s.done === room.tasks.length))
  ) {
    let parent: Session | undefined;
    if (local && body.parentProof) {
      try {
        parent = read(body.parentProof);
      } catch {
        return error("前章の引き継ぎ記録を確認できません。", 409);
      }
    } else if (db && !local) {
      const row = await db
        .from("lab_sessions")
        .select("state")
        .eq("owner", owner)
        .eq("room_id", room.id - 1)
        .maybeSingle();
      if (row.error) return error("前章の記録を取得できません。", 503);
      parent = row.data?.state;
    }
    const trail = handover(parent, owner, room.id);
    if (!trail)
      return error("前章の報告を完了してから、この章を開始してください。", 409);
    s.trail = trail;
  }
  const result = advance(s, room, stale ? { kind: "sync" } : action, now);
  if (stale)
    result.feedback = "別タブで更新されました。もう一度操作してください。";
  if (db && !local) {
    const data = {
      owner,
      room_id: room.id,
      state: s,
      version: s.version,
      done: s.done,
      earned: s.earned,
      updated_at: new Date(now).toISOString(),
    };
    const saved = rev
      ? await db
          .from("lab_sessions")
          .update(data)
          .eq("owner", owner)
          .eq("room_id", room.id)
          .eq("version", rev)
          .select("version")
          .single()
      : await db.from("lab_sessions").insert(data);
    if (saved.error)
      return error("保存が競合しました。再読み込みしてください。", 409);
  }
  return Response.json({
    ...present(s, room, now, result),
    proof: local ? seal(s) : undefined,
  });
}
