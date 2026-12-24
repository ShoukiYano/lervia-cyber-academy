import { createClient } from "@supabase/supabase-js";
import { studyFlag } from "../../../lib/branding";
import { z } from "zod";
import {
  builtins,
  publicLesson,
  matchesAnswer,
  lessonSchema,
} from "../../../lib/tool-missions";
import { emptyProgress, grade, type Progress } from "../../../lib/tool-state";
import { toolkit, lookup } from "../../../lib/toolkit";
import {
  checkRateLimit,
  clientIp,
  extractBearerToken,
  isAllowedOrigin,
  readJsonBody,
} from "../../../lib/server-security";
const prose = z.string().trim().min(1).max(1200);
const profileSchema = z.object({
  id: z.string().refine((id) => !!lookup(id)),
  about: prose,
  goal: prose,
  scene: prose,
  term: prose,
  read: prose,
  caution: prose,
  defense: prose,
});
const schema = z.object({
  id: z.number().int().optional(),
  answer: z.string().max(2000).optional(),
  review: z.boolean().default(false),
  save: lessonSchema.optional(),
  edit: z.boolean().optional(),
  profile: profileSchema.optional(),
});
const error = (message: string, status = 400) =>
  Response.json({ message }, { status });
export async function POST(req: Request) {
  if (!isAllowedOrigin(req)) return error("不正な送信元です", 403);
  if (checkRateLimit("tools:ip:" + clientIp(req), 180))
    return error("リクエストが多すぎます。しばらく待ってください", 429);
  const raw = await readJsonBody(req, 131072);
  if (!raw.ok)
    return error(
      raw.status === 413 ? "入力サイズが上限を超えています" : "入力項目を確認してください",
      raw.status,
    );
  const parsed = schema.safeParse(raw.data);
  if (!parsed.success) return error("入力項目を確認してください");
  const { id, answer, review, save, edit, profile } = parsed.data;
  const token = extractBearerToken(req),
    url = process.env.NEXT_PUBLIC_SUPABASE_URL,
    key = process.env.SUPABASE_SECRET_KEY;
  const db =
    url && key && token
      ? createClient(url, key, { auth: { persistSession: false } })
      : null;
  const user = db && token ? (await db.auth.getUser(token)).data.user : null;
  const owner = user?.id;
  if (!owner || user?.is_anonymous) return error("再ログインしてください", 401);
  if (checkRateLimit("tools:user:" + owner, 120))
    return error("操作が集中しています。少し待ってから再試行してください", 429);
  const admin = !!(
    db &&
    owner &&
    (await db.from("profiles").select("role").eq("id", owner).single()).data
      ?.role === "admin"
  );
  if ((edit || save || profile) && !admin)
    return error("管理者のみ操作できます", 403);
  const lessons = new Map(builtins.map((m) => [m.id, m]));
  let profiles = toolkit;
  if (db && owner) {
    if (profile) {
      const saved = await db
        .from("security_tools")
        .update({ profile: { ...lookup(profile.id), ...profile } })
        .eq("id", profile.id)
        .select("id")
        .single();
      if (saved.error)
        return error("図鑑を保存できません。SQL 004 を確認してください", 503);
    }
    if (answer === undefined) {
      const stored = await db.from("security_tools").select("profile");
      if (stored.error) return error("SQL 004 を確認してください", 503);
      profiles = toolkit.map((t) => ({
        ...t,
        ...stored.data.find((row) => row.profile.id === t.id)?.profile,
      }));
    }
    if (save) {
      const saved = await db
        .from("tool_learning_contents")
        .upsert({ id: save.id, definition: save });
      if (saved.error)
        return error("教材を保存できません。SQL 004 を確認してください", 503);
    }
    const custom = await db.from("tool_learning_contents").select("definition");
    if (custom.error) return error("SQL 004 を確認してください", 503);
    for (const row of custom.data) {
      const lesson = lessonSchema.parse(row.definition);
      if (lesson.id === 20) {
        lesson.question = studyFlag(lesson.question);
        lesson.answer = studyFlag(lesson.answer);
      }
      lessons.set(lesson.id, lesson);
    }
  }
  const list = Array.from(lessons.values()).sort((a, b) => a.id - b.id);
  if (edit || save || profile) return Response.json({ drafts: list, profiles });
  const lesson = id ? lessons.get(id) : undefined;
  if (answer !== undefined && !lesson) return error("教材がありません");
  const ok =
    lesson && answer !== undefined
      ? matchesAnswer(lesson, answer, review)
      : undefined;
  let progress: Progress | undefined;
  if (db && owner) {
    const old = await db
      .from("lab_sessions")
      .select("version,state")
      .eq("room_id", 90)
      .eq("owner", owner)
      .maybeSingle();
    if (old.error) return error("進捗を取得できません", 503);
    progress = old.data?.state ?? emptyProgress();
    if (lesson && ok !== undefined && progress) {
      if (review && !progress.done.includes(lesson.id))
        return error("先に本問を完了してください");
      progress = grade(progress, lesson, ok, review, Date.now());
      const version = old.data?.version ?? 0;
      const record = {
        owner,
        room_id: 90,
        state: progress,
        done: progress.done.length,
        earned: progress.xp,
        version: version + 1,
        updated_at: new Date().toISOString(),
      };
      const saved = version
        ? await db
            .from("lab_sessions")
            .update(record)
            .eq("room_id", 90)
            .eq("owner", owner)
            .eq("version", version)
            .select("version")
            .single()
        : await db.from("lab_sessions").insert(record);
      if (saved.error)
        return error("進捗を保存できません。再読み込みしてください", 409);
    }
  }
  return Response.json({
    missions: list.map(publicLesson),
    profiles: answer === undefined ? profiles : undefined,
    admin,
    progress,
    ok,
    why: ok ? lesson?.why : undefined,
  });
}
