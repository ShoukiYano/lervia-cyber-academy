import { cases } from "../lib/course";
import { PracticeCase, decodeCase } from "./practice-case";
import { useState, useEffect } from "react";
import { decode } from "../lib/exercise";
import { Studio, ExerciseLab } from "./studio";
import { z } from "zod";
import type { SupabaseClient } from "@supabase/supabase-js";
const kinds = [
  "用語",
  "コマンド",
  "ミッション",
  "CTF",
  "チャプター",
  "コース",
] as const;
const schema = z.object({
  title: z.string().min(1).max(100),
  body: z.string().min(1).max(12000),
  published: z.boolean(),
  kind: z.enum(kinds),
});
type Item = z.infer<typeof schema>;
const blank: Item = { title: "", body: "", kind: "用語", published: false };
export function Library({ db, admin }: { db: SupabaseClient; admin: boolean }) {
  const [audit, log] = useState<string[]>([]);
  const [items, A] = useState<Item[]>([]),
    [item, I] = useState(blank),
    [error, E] = useState(""),
    [users, U] = useState<string[]>([]);
  async function load() {
    const { data, error } = await db
      .from("materials")
      .select("*")
      .order("title");
    if (error) E(error.message);
    else A(data || []);
    if (admin) {
      const logs = await db
        .from("audit_logs")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(30);
      if (logs.error) E(logs.error.message);
      log(
        (logs.data || []).map(
          (a) =>
            a.created_at + " " + a.actor + " " + a.action + " " + a.subject,
        ),
      );
      const users = await db.from("profiles").select("*"),
        scores = await db.from("awards").select("*");
      U(
        (users.data || []).map(
          (u) =>
            u.id +
            " / " +
            u.role +
            " / " +
            scores.data?.filter((s) => s.owner === u.id).length +
            " 件クリア",
        ),
      );
    }
  }
  useEffect(() => {
    load();
  }, [admin]);
  async function save(rows: unknown) {
    const parsed = schema.array().safeParse(rows);
    if (!parsed.success)
      return E("タイトル・種別・本文・公開設定を確認してください");
    const { error } = await db.from("materials").upsert(
      parsed.data.map((a) => ({ ...a, updated_at: new Date().toISOString() })),
      { onConflict: "title" },
    );
    E(error?.message || "保存しました");
    if (!error) load();
  }
  return (
    <>
      {admin && (
        <article>
          <h3>管理者 • 補足教材の編集</h3>
          <p>
            同名の教材は上書きします。採点対象の解答は記載しないでください。
          </p>
          <input
            placeholder="タイトル"
            value={item.title}
            onChange={(e) => I({ ...item, title: e.target.value })}
          />
          <select
            value={item.kind}
            onChange={(e) =>
              I({ ...item, kind: e.target.value as Item["kind"] })
            }
          >
            {kinds.map((k) => (
              <option key={k}>{k}</option>
            ))}
          </select>
          {item.kind === "CTF" && (
            <section>
              <p>
                練習用の教材テンプレートを選び、独自の課題文を設定してください。FLAG
                は開始時に生成されます。
              </p>
              <select
                value={decodeCase(item.body)?.id ?? ""}
                onChange={(e) =>
                  I({
                    ...item,
                    body: JSON.stringify({
                      id: +e.target.value,
                      story: cases.find((a) => a.id === +e.target.value)?.story,
                    }),
                  })
                }
              >
                <option disabled value="">
                  教材を選択
                </option>
                {cases.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.title}
                  </option>
                ))}
              </select>
              {decodeCase(item.body) && (
                <textarea
                  aria-label="CTF課題文"
                  value={decodeCase(item.body)?.story}
                  onChange={(e) =>
                    I({
                      ...item,
                      body: JSON.stringify({
                        ...decodeCase(item.body),
                        story: e.target.value,
                      }),
                    })
                  }
                />
              )}
            </section>
          )}
          {item.kind === "ミッション" && (
            <Studio
              key={item.title + item.body}
              value={decode(item.body)}
              save={(x) => I({ ...item, body: JSON.stringify(x) })}
            />
          )}
          <textarea
            value={item.body}
            onChange={(e) => I({ ...item, body: e.target.value })}
          />
          <label>
            <input
              type="checkbox"
              checked={item.published}
              onChange={(e) => I({ ...item, published: e.target.checked })}
            />
            公開
          </label>
          <pre>{item.body}</pre>
          <div className="row wrap">
            <button onClick={() => save([item])}>保存</button>
            <a
              style={{ color: "cyan" }}
              download="materials.json"
              href={
                "data:application/json;charset=utf-8," +
                encodeURIComponent(JSON.stringify(items))
              }
            >
              JSON出力
            </a>
            <input
              type="file"
              accept=".json"
              onChange={async (e) => {
                const f = e.target.files?.[0];
                if (f)
                  try {
                    await save(JSON.parse(await f.text()));
                  } catch {
                    E("不正なJSONです");
                  }
              }}
            />
          </div>
          <details>
            <summary>ユーザーと進捗</summary>
            {users.map((u) => (
              <div key={u}>
                <p>{u}</p>
                {!u.includes("admin") && (
                  <button
                    onClick={async () => {
                      const { error } = await db.rpc("set_student_role", {
                        target: u.split(" ")[0],
                        new_role: u.includes("student")
                          ? "instructor"
                          : "student",
                      });
                      if (error) E(error.message);
                      else load();
                    }}
                  >
                    {u.includes("student") ? "講師に変更" : "受講者に変更"}
                  </button>
                )}
              </div>
            ))}
          </details>
          <details>
            <summary>変更履歴</summary>
            {audit.map((a) => (
              <pre key={a}>{a}</pre>
            ))}
          </details>
        </article>
      )}
      <p>{error}</p>
      {items.map((a) => (
        <article key={a.title}>
          <small>
            {a.kind} {a.published ? "" : "非公開"}
          </small>
          <h3>{a.title}</h3>
          {a.kind === "CTF" && decodeCase(a.body) ? (
            <PracticeCase key={a.body} db={db} config={decodeCase(a.body)!} />
          ) : a.kind === "ミッション" && decode(a.body) ? (
            <ExerciseLab key={a.body} x={decode(a.body)!} />
          ) : (
            <pre>{a.body}</pre>
          )}
          {admin && <button onClick={() => I(a)}>編集</button>}
        </article>
      ))}
    </>
  );
}
