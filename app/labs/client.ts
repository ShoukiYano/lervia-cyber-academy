import { record } from "../activity";
import { createClient } from "@supabase/supabase-js";
import { del, get, set, update } from "idb-keyval";
import type { Action, View, Room, PublicRoom } from "../../lib/labs/model";
const url = process.env.NEXT_PUBLIC_SUPABASE_URL,
  key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
export const db = url && key ? createClient(url, key) : null;
export type LabEntry = {
  room?: number;
  mission?: number;
  time: number;
  id: number;
  task: number;
  title: string;
  seconds: number;
};
export type Scores = Record<number, { done: number; earned: number }>;
export type Catalog = { rooms: PublicRoom[]; scores: Scores; admin: boolean };
export function observeAcademy(
  user: string,
  scope: string,
  onRefresh: (version: number, marker?: string) => void,
) {
  const client = db;
  if (!client || user === "guest") return () => {};
  const channel = client
    .channel("academy-" + scope + "-" + user)
    .on(
      "postgres_changes",
      {
        event: "*",
        schema: "public",
        table: "academy_signals",
        filter: "owner=eq." + user,
      },
      (event) => {
        const row = event.new as {
          owner?: string;
          version: number;
          workspace_marker?: string;
        };
        if (row.owner === user) onRefresh(row.version, row.workspace_marker);
      },
    )
    .subscribe();
  return () => {
    void client.removeChannel(channel);
  };
}
export async function teamRanks(sid: string, period_days: number) {
  if (!db) throw Error();
  const result = await db.rpc("academy_league", { sid, period_days });
  if (result.error) throw Error();
  return result.data as {
    player: string;
    points: number;
    solved: number;
    elapsed_ms: number;
  }[];
}
export async function workspace(params: object) {
  if (!db) throw Error("Supabase の設定が必要です");
  const { data, error } = await db.rpc("academy_workspace", params);
  if (error)
    throw Error("所属・権限・招待コードと SQL 007 の適用を確認してください");
  return data;
}
export async function account() {
  const session = (await db?.auth.getSession())?.data.session;
  const user = session?.user.id || "guest";
  sessionStorage.setItem("vl:user", user);
  return user;
}
export async function api<T>(
  body: object,
  user: string,
  endpoint: "/api/labs" | "/api/tools" | "/api/v2" = "/api/labs",
): Promise<T> {
  const guest = localStorage.getItem("vl:browser") || crypto.randomUUID();
  localStorage.setItem("vl:browser", guest);
  const session = (await db?.auth.getSession())?.data.session;
  if (user !== (session?.user.id || "guest"))
    throw Error("利用者が変わりました。ページを開き直してください。");
  const response = await fetch(endpoint, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...(session ? { Authorization: "Bearer " + session.access_token } : {}),
    },
    body: JSON.stringify({ ...body, guest }),
  });
  const data = await response.json();
  if (!response.ok) throw Error(data.message || "保存できません。");
  return data;
}
export async function lessonXP(user: string) {
  const { xp, all } = await import("../../lib/course");
  const ids: number[] =
    db && user !== "guest"
      ? (
          (await db.from("awards").select("lesson").eq("owner", user)).data ??
          []
        ).map((v) => v.lesson)
      : ((await get<{ id: number }[]>(user + "history")) || []).map(
          (v) => v.id,
        );
  return Array.from(new Set(ids))
    .filter((id) => all[id])
    .reduce((n, id) => n + xp(id), 0);
}
export async function catalog(user: string) {
  const c = await api<Catalog>({}, user),
    key = "vl:scores:" + user;
  if (user === "guest") c.scores = (await get(key)) || {};
  else await set(key, c.scores);
  return c;
}
export async function run(
  user: string,
  id: number,
  action: Action,
  preview?: Room,
) {
  const key = "vl:" + user + ":" + id + (preview ? ":preview" : "");
  async function send() {
    const previous = await get<View>(key);
    const view = await api<View>(
      {
        id,
        action,
        proof: previous?.proof,
        parentProof:
          user === "guest" &&
          id >= 21 &&
          id <= 23 &&
          (!previous?.proof || action.kind === "retry")
            ? (await get<View>("vl:" + user + ":" + (id - 1)))?.proof
            : undefined,
        version: previous?.version,
        ...(preview ? { admin: "preview", definition: preview } : {}),
      },
      user,
    );
    await set(key, view);
    if (
      !preview &&
      action.kind === "reset" &&
      view[action.machine ?? "box"].status === "OFF"
    ) {
      await del(
        "visual:" + user + ":room-" + id + "-" + view.sessionId + ":rec",
      );
    }
    if (!preview && action.kind === "command")
      await record(user, -1, view.r.error ? "error" : "command");
    if (!preview && view.done > (previous?.done || 0)) {
      const item: LabEntry = {
        id,
        time: view.now,
        task: view.done,
        title:
          view.roomData.title +
          (view.dispatch?.ending ? " ・ " + view.dispatch.ending : ""),
        seconds: 0,
      };
      await update<LabEntry[]>("vl:history:" + user, (rows) =>
        [item, ...(rows || [])].slice(0, 1000),
      );
    }
    if (!preview)
      await update<Scores>("vl:scores:" + user, (scores) => ({
        ...scores,
        [id]: { earned: view.earned, done: view.done },
      }));
    return view;
  }
  return navigator.locks ? navigator.locks.request(key, send) : send();
}
