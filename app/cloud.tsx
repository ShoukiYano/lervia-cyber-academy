import { useState } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";
export const settings = z.object({
  name: z.string().max(50),
  theme: z.string().regex(/^#[a-fA-F0-9]{6}$/),
  history: z
    .array(
      z.object({
        id: z.number().int().nonnegative(),
        time: z.number().nonnegative(),
        seconds: z.number().nonnegative(),
        count: z.number().nonnegative(),
        h: z.number().nonnegative(),
      }),
    )
    .max(500),
});
export function Archive({
  db,
  user,
  value,
  restore,
}: {
  db: SupabaseClient;
  user: string;
  value: z.infer<typeof settings>;
  restore: (s: z.infer<typeof settings>) => void;
}) {
  const [msg, M] = useState("");
  const bucket = db.storage.from("learning-backups"),
    path = user + "/settings.json";
  async function save() {
    const { error } = await bucket.upload(
      path,
      new Blob([JSON.stringify(value)], { type: "application/json" }),
      { upsert: true },
    );
    M(error?.message || "バックアップを保存しました");
  }
  async function read() {
    try {
      const { data, error } = await bucket.download(path);
      if (error) throw error;
      restore(settings.parse(JSON.parse(await data.text())));
      M("表示名とテーマを復元しました");
    } catch {
      M("復元できるバックアップがありません");
    }
  }
  return (
    <article>
      <h3>クラウドバックアップ</h3>
      <p>
        表示名、テーマと直近500件のクリア記録を保存します。復元対象は表示設定です。
      </p>
      <div className="row wrap">
        <button onClick={save}>バックアップを更新</button>
        <button onClick={read}>表示設定を復元</button>
      </div>
      <p>{msg}</p>
    </article>
  );
}
