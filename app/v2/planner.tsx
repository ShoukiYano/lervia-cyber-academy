import { useState } from "react";
import type { Item } from "../../lib/v2/engine";
import type { Catalog } from "../labs/client";
type Module = { chapter: string; label: string; id: string };
export default function Planner({
  user,
  items,
  rooms,
  complete,
  launch,
}: {
  user: string;
  items: Item[];
  rooms?: Catalog;
  complete: (id: string) => boolean;
  launch: (id: string) => void;
}) {
  const key = "v2:plan:" + user;
  const [plan, P] = useState<Module[]>(() => {
    try {
      return JSON.parse(localStorage.getItem(key) || "[]");
    } catch {
      return [];
    }
  });
  const choices = [
    ...(rooms?.rooms ?? []),
    ...items.filter((x) => x.kind !== "Certification"),
  ];
  function save(next: Module[]) {
    localStorage.setItem(key, JSON.stringify(next));
    P(next);
  }
  return (
    <details className="panel">
      <summary>
        マイ学習計画　{plan.filter((m) => complete(m.id)).length} /{" "}
        {plan.length}
      </summary>
      <p>このブラウザ専用の順序です。修了試験の前提は変更されません。</p>
      {plan.map((m, i) => (
        <div key={m.id} className="vb">
          <input
            aria-label="章名を編集"
            value={m.chapter}
            maxLength={40}
            onChange={(e) =>
              save(
                plan.map((v, j) =>
                  i === j ? { ...v, chapter: e.target.value } : v,
                ),
              )
            }
          />
          <input
            aria-label="モジュール名を編集"
            value={m.label}
            maxLength={60}
            onChange={(e) =>
              save(
                plan.map((v, j) =>
                  i === j ? { ...v, label: e.target.value } : v,
                ),
              )
            }
          />
          <button
            disabled={!plan.slice(0, i).every((v) => complete(v.id))}
            onClick={() => launch(m.id)}
          >
            {complete(m.id) ? "✓ " : ""}
            {choices.find((x) => String(x.id) === m.id)?.title || "読込中"}
          </button>
          <button
            disabled={!i}
            onClick={() => {
              const next = [...plan];
              next.splice(i, 1);
              next.splice(i - 1, 0, m);
              save(next);
            }}
          >
            上へ
          </button>
          <button onClick={() => save(plan.filter((v) => v !== m))}>
            計画から外す
          </button>
        </div>
      ))}
      <form
        className="vb"
        action={(data) => {
          const id = String(data.get("id"));
          if (
            choices.some((x) => String(x.id) === id) &&
            !plan.some((x) => x.id === id)
          )
            save([
              ...plan,
              {
                id,
                chapter: String(data.get("chapter")),
                label: String(data.get("label")),
              },
            ]);
        }}
      >
        <input name="chapter" maxLength={40} placeholder="章名" required />
        <input
          name="label"
          maxLength={60}
          placeholder="モジュール名"
          required
        />
        <select name="id" aria-label="教材を選択" required>
          {choices
            .filter((x) => !plan.some((m) => String(x.id) === m.id))
            .map((x) => (
              <option key={x.id} value={x.id}>
                {x.title}
              </option>
            ))}
        </select>
        <button>モジュール追加</button>
      </form>
    </details>
  );
}
