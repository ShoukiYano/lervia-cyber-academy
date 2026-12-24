"use client";
import { useEffect, useState } from "react";
import { del } from "idb-keyval";
import {
  type Room,
  type Task,
  definition,
  formats,
  templates,
} from "../../../lib/labs/model";
import { account, api } from "../../labs/client";
import { RoomView } from "../../labs/academy";
import "../../labs/labs.css";
function fields(
  data: Record<string, string>,
  change: (x: Record<string, string>) => void,
  label: string,
) {
  return (
    <details className="card">
      <summary>
        {label}（{Object.keys(data).length}）
      </summary>
      {Object.keys(data).map((key, i) => (
        <div key={i}>
          <div className="row">
            <input
              aria-label={label + "名"}
              defaultValue={key}
              key={key}
              onBlur={(e) => {
                const name = e.target.value.trim();
                if (!name || Object.hasOwn(data, name)) {
                  e.target.value = key;
                  return;
                }
                change(
                  Object.fromEntries(
                    Object.entries(data).map(([k, v]) => [
                      k === key ? name : k,
                      v,
                    ]),
                  ),
                );
              }}
            />
            <button
              onClick={() =>
                change(
                  Object.fromEntries(
                    Object.entries(data).filter(([k]) => k !== key),
                  ),
                )
              }
            >
              外す
            </button>
          </div>
          <textarea
            style={{ minHeight: 85 }}
            value={data[key]}
            onChange={(e) => change({ ...data, [key]: e.target.value })}
          />
        </div>
      ))}
      <button
        onClick={() => {
          const k = label === "仮想サイト" ? "newsite" : "new.txt";
          if (!Object.hasOwn(data, k)) change({ ...data, [k]: "新規教材" });
        }}
      >
        追加
      </button>
    </details>
  );
}
export default function Editor() {
  const [user, U] = useState(""),
    [list, L] = useState<Room[]>([]),
    [r, R] = useState<Room>(),
    [message, M] = useState(""),
    [preview, P] = useState(false);
  useEffect(() => {
    account()
      .then(async (u) => {
        U(u);
        const data = await api<Room[]>({ admin: "list" }, u);
        L(data);
        R({
          ...data[0],
          id: Math.max(99, ...data.map((a) => a.id)) + 1,
          published: false,
        });
      })
      .catch((e) => M(e.message));
  }, []);
  if (!r)
    return (
      <article>
        <a href="/labs" style={{ color: "#41dfff" }}>
          ラボへ戻る
        </a>
        <p>{message || "管理者権限を確認しています…"}</p>
      </article>
    );
  const room = r;
  function change(update: Partial<Room>) {
    R({ ...room, ...update });
    M("");
  }
  function task(i: number, update: Partial<Task>) {
    change({
      tasks: room.tasks.map((t, n) => (i === n ? { ...t, ...update } : t)),
    });
  }
  async function submit(test: boolean) {
    const parsed = definition.safeParse(room);
    if (!parsed.success)
      return M(
        "入力を確認してください。" +
          parsed.error.issues.map((e) => e.path.join(".")).join(" / "),
      );
    if (room.id < 100 || room.tasks[0].type !== "AUTO_CHECK")
      return M("100以上のIDと最初の接続確認が必要です。");
    try {
      if (test) {
        await del("vl:" + user + ":" + room.id + ":preview");
        P(true);
        return;
      }
      if (
        !confirm(
          "ID " + room.id + " の教材を保存します。既存IDは更新されます。",
        )
      )
        return;
      await api({ admin: "save", definition: room }, user);
      L(await api<Room[]>({ admin: "list" }, user));
      M("保存しました。");
    } catch (e) {
      M(String(e));
    }
  }
  if (preview)
    return (
      <div className="cyber">
        <button
          className="lime"
          style={{ position: "fixed", right: 12, bottom: 15, zIndex: 15000 }}
          onClick={() => P(false)}
        >
          プレビュー終了
        </button>
        <RoomView user={user} id={room.id} preview={room} />
      </div>
    );
  return (
    <div className="cyber">
      <div className="barline">
        <button onClick={() => location.assign("/labs")}>ラボ一覧</button>
        <b>教材管理</b>
        <button onClick={() => location.assign("/tools?edit=1")}>
          Tools Lab 教材管理
        </button>
        <button className="push" onClick={() => submit(true)}>
          プレビュー
        </button>
        <button className="lime" onClick={() => submit(false)}>
          保存
        </button>
      </div>
      <main style={{ maxWidth: 1050, margin: "auto" }}>
        <p role="status">{message}</p>
        <h2>仮想ラボの編集</h2>
        <p>
          通常教材は新規IDに複製して編集します。専用の採点処理を使う事件調査ルームは複製対象外です。全タスクを順番に達成するとクリアです。
        </p>
        <div className="row wrap">
          <select
            value=""
            onChange={(e) => {
              const source = list.find((a) => a.id === +e.target.value)!;
              R(
                source.id < 100
                  ? {
                      ...source,
                      id: Math.max(99, ...list.map((a) => a.id)) + 1,
                      published: false,
                    }
                  : source,
              );
            }}
          >
            <option disabled value="">
              教材を読み込む
            </option>
            {list
              .filter((a) => a.id < 11 || a.id > 23)
              .map((a) => (
                <option key={a.id} value={a.id}>
                  {a.id}　{a.title}
                </option>
              ))}
          </select>
          <a
            style={{ color: "#41dfff" }}
            href={
              "data:application/json;charset=utf-8," +
              encodeURIComponent(JSON.stringify(room, null, 2))
            }
            download={"room-" + room.id + ".json"}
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
                  R(definition.parse(JSON.parse(await f.text())));
                } catch {
                  M("不正な教材JSONです。");
                }
            }}
          />
        </div>
        <article>
          <div className="grid">
            {(["title", "description", "category", "level"] as const).map(
              (k, i) => (
                <label key={k}>
                  {["ルーム名", "概要", "分野", "難易度"][i]}
                  <br />
                  <input
                    value={room[k]}
                    onChange={(e) => change({ [k]: e.target.value })}
                  />
                </label>
              ),
            )}
            <label>
              ID{" "}
              <input
                type="number"
                min={100}
                value={room.id}
                onChange={(e) => change({ id: +e.target.value })}
              />
            </label>
            <label>
              1問のXP{" "}
              <input
                type="number"
                value={room.xp}
                onChange={(e) => change({ xp: +e.target.value })}
              />
            </label>
            <label>
              時間
              <select
                value={room.minutes}
                onChange={(e) => change({ minutes: +e.target.value })}
              >
                {[0, 30, 60, 90, 120].map((n) => (
                  <option value={n} key={n}>
                    {n ? n + " 分" : "無制限"}
                  </option>
                ))}
              </select>
            </label>
            <select
              value={room.template}
              onChange={(e) => change({ template: e.target.value })}
            >
              {templates.map((t) => (
                <option key={t}>{t}</option>
              ))}
            </select>
            <label>
              <input
                type="checkbox"
                checked={room.published}
                onChange={(e) => change({ published: e.target.checked })}
              />{" "}
              公開
            </label>
          </div>
        </article>
        <p>
          証拠ファイルの中で {"{{FLAG}}"} を使うと開始時に値が生成されます。
        </p>
        {fields(room.files, (files) => change({ files }), "教材ファイル・ログ")}
        {fields(room.pages, (pages) => change({ pages }), "仮想サイト")}
        <h3>タスク・採点条件</h3>
        <p>
          選択肢と複数の正解は | で区切ります。FILE_STATE は
          dir:archive、mode:lab/note.txt:600、copy:report.txt:source.txt
          など、NO_ANSWER は pwd または site:portal の形式です。
        </p>
        {room.tasks.map((t, i) => (
          <details key={i} className="card">
            <summary>
              Task {i + 1}　{t.title}
            </summary>
            <div className="row wrap">
              <select
                disabled={!i}
                value={t.type}
                onChange={(e) =>
                  task(i, { type: e.target.value as Task["type"] })
                }
              >
                {formats.map((f) => (
                  <option key={f}>{f}</option>
                ))}
              </select>
              {i > 0 && (
                <button
                  onClick={() =>
                    change({ tasks: room.tasks.filter((_, j) => i !== j) })
                  }
                >
                  タスクを外す
                </button>
              )}
            </div>
            {(["title", "question", "answer", "why"] as const).map((k, j) => (
              <label style={{ display: "block" }} key={k}>
                {["見出し", "設問", "正解・判定条件", "解説"][j]}
                <input
                  style={{ width: "100%" }}
                  value={t[k]}
                  onChange={(e) => task(i, { [k]: e.target.value })}
                />
              </label>
            ))}
            <label>
              選択肢
              <input
                style={{ width: "100%" }}
                value={t.options.join("|")}
                onChange={(e) =>
                  task(i, {
                    options: e.target.value ? e.target.value.split("|") : [],
                  })
                }
              />
            </label>
            {t.hints.map((h, k) => (
              <label key={k}>
                Hint {k + 1}
                <input
                  style={{ width: "100%" }}
                  value={h}
                  onChange={(e) =>
                    task(i, {
                      hints: t.hints.map((v, j) =>
                        j === k ? e.target.value : v,
                      ),
                    })
                  }
                />
              </label>
            ))}
          </details>
        ))}
        <button
          onClick={() =>
            change({
              tasks: [
                ...room.tasks,
                {
                  ...room.tasks[0],
                  type: "TEXT",
                  title: "新規タスク",
                  answer: "",
                  question: "",
                  why: "",
                  hints: Array(5).fill(""),
                },
              ],
            })
          }
        >
          タスクを追加
        </button>
      </main>
    </div>
  );
}
