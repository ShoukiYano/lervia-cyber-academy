import { useState } from "react";
import { api } from "../labs/client";
import type { Lesson } from "../../lib/tool-missions";
import type { Tool } from "../../lib/toolkit";
export function Editor({
  user,
  initial,
  profiles,
}: {
  user: string;
  initial: Lesson[];
  profiles: Tool[];
}) {
  const [list, L] = useState(profiles),
    [tool, T] = useState(profiles[0]);
  async function saveTool() {
    try {
      const data = await api<{ profiles: Tool[] }>(
        { profile: tool },
        user,
        "/api/tools",
      );
      L(data.profiles);
      B("図鑑を保存しました");
    } catch (e) {
      B((e as Error).message);
    }
  }
  const [rows, R] = useState(initial),
    [m, M] = useState(initial[0]),
    [msg, B] = useState("");
  async function save() {
    try {
      const result = await api<{ drafts: Lesson[] }>(
        { save: m },
        user,
        "/api/tools",
      );
      R(result.drafts);
      B("保存しました");
    } catch (e) {
      B((e as Error).message);
    }
  }
  return (
    <div style={{ maxWidth: 850, margin: "auto", padding: 24 }}>
      <h1>Tools Lab 教材管理</h1>
      <a href="/tools">学習画面へ</a>
      <p role="status">{msg}</p>
      <details>
        <summary>ツール図鑑を編集</summary>
        <select
          value={tool.id}
          onChange={(e) => {
            T(list.find((t) => t.id === e.target.value)!);
            B("");
          }}
        >
          {list.map((t) => (
            <option value={t.id} key={t.id}>
              {t.name}
            </option>
          ))}
        </select>
        {(
          [
            ["about", "概要"],
            ["goal", "学習目的"],
            ["scene", "使用場面"],
            ["term", "用語"],
            ["read", "読み方"],
            ["caution", "注意点"],
            ["defense", "防御方法"],
          ] as const
        ).map(([k, label]) => (
          <label key={k}>
            {label}
            <textarea
              value={tool[k]}
              onChange={(e) => T({ ...tool, [k]: e.target.value })}
            />
          </label>
        ))}
        <button onClick={saveTool}>図鑑を保存</button>
      </details>
      <h2>課題と復習</h2>
      <select
        value={m.id}
        onChange={(e) => {
          M(rows.find((x) => x.id === +e.target.value)!);
          B("");
        }}
      >
        {rows.map((x) => (
          <option value={x.id} key={x.id}>
            {x.id} {x.title}
          </option>
        ))}
        {!rows.some((x) => x.id === m.id) && <option value={m.id}>新規</option>}
      </select>
      <button
        disabled={rows.length >= 30}
        onClick={() => {
          M({
            ...m,
            id: Math.max(...rows.map((x) => x.id)) + 1,
            title: "新しい教材",
          });
          B("");
        }}
      >
        複製して追加
      </button>
      <label>
        関連ツール（教材IDを半角スペースで区切る）
        <input
          value={m.tools.join(" ")}
          onChange={(e) => M({ ...m, tools: e.target.value.split(" ") })}
        />
      </label>
      {(
        [
          ["title", "課題名"],
          ["story", "ストーリー"],
          ["data", "資料"],
          ["question", "設問"],
          ["answer", "正解"],
          ["hint", "ヒント"],
          ["why", "解説"],
          ["review", "復習"],
          ["check", "復習の正解"],
        ] as const
      ).map(([key, label]) => (
        <label key={key}>
          {label}
          <textarea
            value={m[key]}
            onChange={(e) => M({ ...m, [key]: e.target.value })}
          />
        </label>
      ))}
      <label>
        XP
        <input
          type="number"
          min={1}
          max={500}
          value={m.xp}
          onChange={(e) => M({ ...m, xp: +e.target.value })}
        />
      </label>
      <button onClick={save}>保存</button>
      <p>{msg}</p>
    </div>
  );
}
