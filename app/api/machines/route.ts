import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";
import { findMachine, MACHINE_CATALOG } from "../../../lib/machines/catalog";
import {
  deriveMachineFlag,
  emptyMachinesState,
  runMachineCommandWithState,
  type MachinesState,
} from "../../../lib/machines/engine";
import { getRuntimeProvider } from "../../../lib/runtime-provider";
import {
  checkRateLimit,
  clientIp,
  extractBearerToken,
  isAllowedOrigin,
  readJsonBody,
  safeEqual,
} from "../../../lib/server-security";

const ROOM_ID = 95;

const postSchema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("spawn"), slug: z.string().min(1).max(40) }),
  z.object({ action: z.literal("extend") }),
  z.object({ action: z.literal("terminate") }),
  z.object({ action: z.literal("ws_ticket") }),
  z.object({
    action: z.literal("exec"),
    slug: z.string().min(1).max(40),
    command: z.string().max(300),
    cwd: z.string().max(200).optional(),
  }),
  z.object({
    action: z.literal("submit"),
    slug: z.string().min(1).max(40),
    stage: z.enum(["user", "root"]),
    flag: z.string().trim().min(1).max(128),
  }),
]);

const jsonError = (message: string, status = 400) =>
  Response.json({ message }, { status });

async function requireMember(req: Request) {
  const token = extractBearerToken(req);
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const secret = process.env.SUPABASE_SECRET_KEY;
  if (!token || !url || !secret) {
    return { error: jsonError("ログインが必要です。", 401) };
  }
  const db = createClient(url, secret, { auth: { persistSession: false } });
  const { data, error } = await db.auth.getUser(token);
  if (error || !data.user || data.user.is_anonymous) {
    return { error: jsonError("再ログインしてください。", 401) };
  }
  return { db, user: data.user };
}

async function loadState(
  db: SupabaseClient,
  owner: string,
): Promise<{ state: MachinesState; version: number }> {
  const row = await db
    .from("lab_sessions")
    .select("version,state")
    .eq("owner", owner)
    .eq("room_id", ROOM_ID)
    .maybeSingle();
  if (row.error || !row.data) {
    return { state: emptyMachinesState(), version: 0 };
  }
  const raw = row.data.state as Partial<MachinesState> | null;
  return {
    state: {
      progress: raw?.progress || {},
      active: raw?.active,
      xp: typeof raw?.xp === "number" ? raw.xp : 0,
    },
    version: row.data.version ?? 0,
  };
}

async function saveState(
  db: SupabaseClient,
  owner: string,
  state: MachinesState,
  version: number,
) {
  const completedMachines = Object.values(state.progress).filter(
    (p) => Boolean(p.userSolvedAt && p.rootSolvedAt),
  ).length;
  const record = {
    owner,
    room_id: ROOM_ID,
    state,
    done: Math.min(30, completedMachines),
    earned: Math.min(15000, state.xp),
    version: version + 1,
    updated_at: new Date().toISOString(),
  };
  if (version > 0) {
    return db
      .from("lab_sessions")
      .update(record as never)
      .eq("owner", owner)
      .eq("room_id", ROOM_ID)
      .eq("version", version);
  }
  return db.from("lab_sessions").insert(record as never);
}

function presentCatalog(state: MachinesState) {
  return MACHINE_CATALOG.map((m) => {
    const p = state.progress[m.slug] || {};
    const userSolved = Boolean(p.userSolvedAt);
    const rootSolved = Boolean(p.rootSolvedAt);
    return {
      id: m.id,
      slug: m.slug,
      name: m.name,
      difficulty: m.difficulty,
      os: m.os,
      category: m.category,
      userXp: m.userXp,
      rootXp: m.rootXp,
      summary: m.summary,
      userObjective: m.userObjective,
      userHint: m.userHint,
      rootObjective: m.rootObjective,
      rootHint: m.rootHint,
      services: m.services,
      userSolved,
      rootSolved,
      remediation: userSolved && rootSolved ? m.remediation : null,
    };
  });
}

export async function GET(req: Request) {
  if (!isAllowedOrigin(req)) return jsonError("不正な送信元です。", 403);
  if (checkRateLimit("machines:get:ip:" + clientIp(req), 180))
    return jsonError("リクエストが多すぎます。", 429);

  const auth = await requireMember(req);
  if ("error" in auth) return auth.error;
  const { db, user } = auth;

  const provider = getRuntimeProvider();
  const [{ state }, runtimeHealth] = await Promise.all([
    loadState(db, user.id),
    provider.healthCheck(),
  ]);

  // Clear expired active instance automatically
  if (state.active && state.active.expiresAt <= Date.now()) {
    state.active = undefined;
  }

  return Response.json({
    runtime: runtimeHealth,
    active: state.active ?? null,
    xp: state.xp,
    machines: presentCatalog(state),
  });
}

export async function POST(req: Request) {
  if (!isAllowedOrigin(req)) return jsonError("不正な送信元です。", 403);
  if (checkRateLimit("machines:post:ip:" + clientIp(req), 180))
    return jsonError("リクエストが多すぎます。", 429);

  const auth = await requireMember(req);
  if ("error" in auth) return auth.error;
  const { db, user } = auth;
  if (checkRateLimit("machines:post:user:" + user.id, 120))
    return jsonError("操作が集中しています。少し待ってください。", 429);

  const raw = await readJsonBody(req, 16384);
  if (!raw.ok) return jsonError("入力形式を確認してください。", raw.status);
  const parsed = postSchema.safeParse(raw.data);
  if (!parsed.success) return jsonError("入力項目を確認してください。", 400);

  const provider = getRuntimeProvider();
  const { state, version } = await loadState(db, user.id);
  const body = parsed.data;

  if (body.action === "spawn") {
    const spec = findMachine(body.slug);
    if (!spec) return jsonError("マシンが見つかりません。", 404);
    if (state.active) {
      await provider.terminate(state.active).catch(() => null);
    }
    const userFlag = deriveMachineFlag(user.id, spec.slug, "user");
    const rootFlag = deriveMachineFlag(user.id, spec.slug, "root");
    const instance = await provider.spawn({
      ownerId: user.id,
      machineSlug: spec.slug,
      provision: {
        machineName: spec.name,
        userCluePath: spec.userCluePath,
        userArtifact: spec.userArtifact.replaceAll("{{USER_FLAG}}", userFlag),
        rootCluePath: spec.rootCluePath,
        rootArtifact: spec.rootArtifact.replaceAll("{{ROOT_FLAG}}", rootFlag),
      },
    });
    state.active = instance;
    await saveState(db, user.id, state, version);
    const wsTerminalUrl = await provider
      .issueWsTerminalUrl(instance)
      .catch(() => null);
    return Response.json({
      ok: true,
      active: state.active,
      wsTerminalUrl,
      message: `${spec.name} を起動しました（${instance.connection.targetIp}）。`,
    });
  }

  if (body.action === "ws_ticket") {
    if (!state.active || state.active.expiresAt <= Date.now()) {
      return jsonError("起動中のマシンがありません。", 409);
    }
    const wsTerminalUrl = await provider
      .issueWsTerminalUrl(state.active)
      .catch(() => null);
    return Response.json({ ok: true, wsTerminalUrl });
  }

  if (body.action === "extend") {
    if (!state.active)
      return jsonError("起動中のマシンがありません。", 400);
    state.active = await provider.extend(state.active, 30 * 60 * 1000);
    await saveState(db, user.id, state, version);
    return Response.json({
      ok: true,
      active: state.active,
      message: "稼働時間を30分延長しました。",
    });
  }

  if (body.action === "terminate") {
    if (state.active) {
      await provider.terminate(state.active).catch(() => null);
      state.active = undefined;
      await saveState(db, user.id, state, version);
    }
    return Response.json({ ok: true, active: null, message: "マシンを停止しました。" });
  }

  if (body.action === "exec") {
    const spec = findMachine(body.slug);
    if (!spec) return jsonError("マシンが見つかりません。", 404);
    if (
      !state.active ||
      state.active.machineSlug !== spec.slug ||
      state.active.expiresAt <= Date.now()
    ) {
      return jsonError("先にこのマシンを起動してください。", 409);
    }
    const rootUnlocked = Boolean(state.progress[spec.slug]?.userSolvedAt);
    const execResult = runMachineCommandWithState(
      spec,
      user.id,
      rootUnlocked,
      body.command,
      body.cwd || "/home/student",
      state.active.connection.targetIp,
    );
    return Response.json({
      ok: true,
      output: execResult.output,
      cwd: execResult.cwd,
      paths: execResult.paths,
    });
  }

  if (body.action === "submit") {
    const spec = findMachine(body.slug);
    if (!spec) return jsonError("マシンが見つかりません。", 404);
    const entry = state.progress[spec.slug] || {};

    if (body.stage === "root" && !entry.userSolvedAt) {
      return jsonError(
        "先に Stage 1（User Flag）を提出してから Stage 2（Root Flag）へ進んでください。",
        409,
      );
    }

    const expected = deriveMachineFlag(user.id, spec.slug, body.stage);
    if (!safeEqual(body.flag.trim(), expected)) {
      return Response.json({
        ok: false,
        message: "FLAG が一致しません。端末で取得した値を再確認してください。",
      });
    }

    let gained = 0;
    const now = Date.now();
    if (body.stage === "user" && !entry.userSolvedAt) {
      entry.userSolvedAt = now;
      gained = spec.userXp;
    } else if (body.stage === "root" && !entry.rootSolvedAt) {
      entry.rootSolvedAt = now;
      gained = spec.rootXp;
    }
    state.progress[spec.slug] = entry;
    state.xp += gained;
    await saveState(db, user.id, state, version);

    return Response.json({
      ok: true,
      gained,
      xp: state.xp,
      machines: presentCatalog(state),
      message:
        body.stage === "user"
          ? `User Flag 正解！（+${gained} XP）Stage 2（Root Flag）の監査資料が解放されました。`
          : `Root Flag 正解！（+${gained} XP）${spec.name} を完全攻略し、防御・対策ガイドが解放されました！`,
    });
  }

  return jsonError("未対応の操作です。", 400);
}
