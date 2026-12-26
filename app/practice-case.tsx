import { useState } from "react";
import { z } from "zod";
import type { SupabaseClient } from "@supabase/supabase-js";
import { ExerciseLab } from "./studio";
import { isCTF } from "../lib/course";
import type { InitialOptions } from "../lib/shell";
const config = z.object({
  id: z.number().int().refine((n) => isCTF(n)),
  story: z.string().max(500),
});
export function decodeCase(body: string) {
  try {
    return config.safeParse(JSON.parse(body)).data;
  } catch {
    return undefined;
  }
}
export function PracticeCase({
  db,
  config: x,
}: {
  db: SupabaseClient;
  config: z.infer<typeof config>;
}) {
  const [ticket, T] = useState(""),
    [files, F] = useState<{ name: string; body: string }[]>([]),
    [initOpts, O] = useState<InitialOptions | undefined>(undefined),
    [flag, V] = useState(""),
    [msg, M] = useState("");
  async function submit(start: boolean) {
    try {
      const token = (await db.auth.getSession()).data.session?.access_token;
      if (!token) throw Error("ログインし直してください");
      const res = await fetch("/api/grade", {
        method: "POST",
        headers: { Authorization: "Bearer " + token },
        body: JSON.stringify({
          i: x.id,
          practice: true,
          ...(start ? {} : { ticket, flag }),
        }),
      });
      if (!res.ok)
        throw Error("通信に失敗しました。時間をおいて再試行してください。");
      const data = await res.json();
      if (start) {
        T(data.ticket);
        V("");
        M("");
        F(
          Object.entries(data.files as Record<string, string | null>)
            .filter(([, body]) => typeof body === "string")
            .map(([name, body]) => ({ name, body: body as string })),
        );
        O({
          modes: data.modes,
          trash: data.trash,
          env: data.env,
        });
      } else M(data.ok ? "正解です" : "不正解または制限時間を超過しました");
    } catch (e) {
      M(String(e));
    }
  }
  return (
    <>
      <p>{x.story}</p>
      <button onClick={() => submit(true)}>
        {ticket ? "再挑戦" : "練習を開始"}（15分・XP対象外）
      </button>
      {ticket && (
        <>
          <ExerciseLab
            key={ticket}
            hideResult
            initOpts={initOpts}
            x={{
              files,
              story: x.story,
              rule: "read",
              target: files[0]?.name || "README_CTF.txt",
              hint: "ls -la や find . で環境全体を確認しましょう",
            }}
          />
          <input
            value={flag}
            placeholder="STUDY{...}"
            onChange={(e) => V(e.target.value)}
          />
          <button onClick={() => submit(false)}>FLAG 提出</button>
        </>
      )}
      <p>{msg}</p>
    </>
  );
}
