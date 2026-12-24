import { getMany, setMany, set, update, del } from "idb-keyval";
import { createClient } from "@supabase/supabase-js";
import type { Recording } from "./engine/events";
const url = process.env.NEXT_PUBLIC_SUPABASE_URL,
  key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
const db = url && key ? createClient(url, key) : null;
export const defaults = {
  level: 1,
  speed: 1,
  step: false,
  light: false,
  size: 15,
  layout: "リスト",
  width: 45,
  height: 58,
};
export type Progress = {
  id: string;
  index: number;
  marks: number[];
  answered: string[];
  prefs: typeof defaults;
};
export const empty: Progress = {
  id: "",
  index: 0,
  marks: [],
  answered: [],
  prefs: defaults,
};
export async function restore(scope: string, user: string) {
  const [local, rec] = (await getMany([scope, scope + ":rec"])) as [
    Progress | undefined,
    Recording | undefined,
  ];
  if (!local && db && user !== "guest") {
    const { data } = await db
      .from("visualization_progress")
      .select("progress")
      .eq("owner", user)
      .eq("scope", scope)
      .maybeSingle();
    if (data?.progress?.prefs) return { state: data.progress as Progress, rec };
  }
  return { state: local ?? empty, rec };
}
export function keep(scope: string, r?: Recording, progress?: Progress) {
  if (!r) return del(scope + ":rec");
  return setMany([
    [scope + ":rec", r],
    [scope, progress],
  ]);
}
export async function save(
  scope: string,
  user: string,
  state: Progress,
  cloud = false,
) {
  if (!cloud) return set(scope, state);
  if (!db || user === "guest") return;
  const { error } = await db.from("visualization_progress").upsert({
    owner: user,
    scope,
    progress: state,
    updated_at: new Date().toISOString(),
  });
  if (error) throw error;
}
export function logAnswer(
  user: string,
  id: string,
  title: string,
  scope?: string,
  mission?: number,
) {
  return update<
    { id: number; title: string; time: number; seconds: number; key?: string }[]
  >("vl:history:" + user, (rows) =>
    [
      {
        id: 91,
        task: Number(scope?.match(/^tools-(\d+)/)?.[1] ?? 1),
        room: Number(scope?.match(/^room-(\d+)/)?.[1] ?? 0),
        mission,
        key: id,
        title: "可視化 ・ " + title,
        time: Date.now(),
        seconds: 0,
      },
      ...(rows ?? []).filter((row) => row.key !== id),
    ].slice(0, 1000),
  );
}
