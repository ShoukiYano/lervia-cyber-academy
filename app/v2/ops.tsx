import { useState, useEffect } from "react";
import type { Item, Run } from "../../lib/v2/engine";
type Props = {
  items: Item[];
  runs: Record<string, Run>;
  launch: (id: string) => void;
};
export function Operations({
  items,
  runs,
  launch,
  now,
}: { now: number } & Props) {
  const [time, T] = useState(now);
  useEffect(() => {
    const origin = Date.now();
    const t = setInterval(() => {
      if (!document.hidden) T(now + Date.now() - origin);
    }, 1000);
    return () => clearInterval(t);
  }, [now]);
  const queue = items
    .filter((x) => x.kind === "SOC" && runs[x.id])
    .map((x) => ({ ...x, run: runs[x.id] }));
  const closed = queue.filter((x) => x.run.step === x.count);
  return (
    <div className="panel">
      <small>監視当番　/　複数の課題を起動して切り替えられます</small>
      <h2>
        未対応 {queue.length - closed.length}　対応済み {closed.length}
      </h2>
      <div className="vstats">
        {["未判定", "INFO", "LOW", "MEDIUM", "HIGH", "CRITICAL"].map(
          (level, i) => {
            const n = queue.filter(
              (x) => (x.run.severity || "未判定") === level,
            ).length;
            return (
              <div key={level} style={{ padding: 10 }}>
                {level} {n}
                <div
                  style={{
                    height: 6,
                    background: [
                      "#93a7c4",
                      "#268bff",
                      "#00d9ff",
                      "#9fef00",
                      "#ffb020",
                      "#ff4d6d",
                    ][i],
                    width: (n * 100) / Math.max(queue.length, 1) + "%",
                  }}
                />
              </div>
            );
          },
        )}
      </div>
      {queue
        .toSorted((a, b) => (a.run.end || Infinity) - (b.run.end || Infinity))
        .map(({ id, title, run: r, count }) => (
          <button key={id} className="evidence" onClick={() => launch(id)}>
            {title}　{r.severity || "未判定"}　
            {r.step === count
              ? "終了"
              : r.end > time
                ? "残り " + Math.ceil((r.end - time) / 1000) + " 秒"
                : "停止中"}
            　
            {r.triageMs ? "初動 " + (r.triageMs / 1000).toFixed(1) + "秒" : ""}
          </button>
        ))}
    </div>
  );
}
type Link = { a: number; b: number; memo: string };
export function Board({ data, storage }: { data: string[]; storage: string }) {
  const [links, L] = useState<Link[]>(() => {
    try {
      return JSON.parse(localStorage.getItem(storage) || "[]");
    } catch {
      return [];
    }
  });
  function save(next: Link[]) {
    localStorage.setItem(storage, JSON.stringify(next));
    L(next);
  }
  return (
    <details className="panel">
      <summary>証拠の関連図　{links.length} 本</summary>
      <svg width="100%" viewBox="0 0 400 165">
        {links.map(({ a, b }, i) => (
          <line
            key={i}
            x1={a * 150 + 50}
            y1={a === 1 ? 30 : 130}
            x2={b * 150 + 50}
            y2={b === 1 ? 30 : 130}
            stroke="#00d9ff"
            strokeWidth={3}
          />
        ))}
        {data.map((v, i) => (
          <g
            key={v}
            transform={
              "translate(" + (50 + i * 150) + " " + (i === 1 ? 30 : 130) + ")"
            }
          >
            <circle r={26} fill="#152036" stroke="#268bff" />
            <text y={5} textAnchor="middle" fill="white">
              {"ABC"[i]}
            </text>
          </g>
        ))}
      </svg>
      <form
        action={(f) => {
          const a = Number(f.get("a")),
            b = Number(f.get("b")),
            memo = String(f.get("memo")).trim();
          if (a !== b && memo)
            save([
              ...links.filter((l) => !(l.a === a && l.b === b)),
              { a, b, memo },
            ]);
        }}
      >
        <div className="vb">
          {["a", "b"].map((key, i) => (
            <select
              key={key}
              name={key}
              aria-label={i ? "関連先" : "関連元"}
              defaultValue={i}
            >
              {data.map((v, j) => (
                <option key={v} value={j}>
                  {"ABC"[j]}　{v}
                </option>
              ))}
            </select>
          ))}
        </div>
        <input
          name="memo"
          placeholder="関連付けの根拠"
          maxLength={180}
          required
        />
        <button>関連を記録</button>
      </form>
      {links.map((l, i) => (
        <button
          className="evidence"
          key={i}
          onClick={() => save(links.filter((x) => x !== l))}
        >
          {"ABC"[l.a]} → {"ABC"[l.b]}　{l.memo}　×
        </button>
      ))}
    </details>
  );
}
export function Career({
  items,
  runs,
  launch,
  user,
}: Props & { user: string }) {
  const roles = [
    ["IT Support", "Genesis", "ctf1", "case9"],
    ["Linux Administrator", "Phantom", "Shadow", "Archive"],
    ["Network Engineer", "ctf6", "ctf8", "case6"],
    ["Web Developer", "ctf13", "Mirage", "case4"],
    ["Security Analyst", "Echo", "case2", "Oracle"],
    ["SOC Analyst", "soc1", "soc3", "soc5"],
    ["Incident Responder", "case5", "Blackout", "Nightmare"],
  ];
  const key = "job:" + user,
    [i, I] = useState(() => Number(localStorage.getItem(key) || 0)),
    tasks = roles[i].slice(1),
    next = tasks.find((id) => !runs[id]?.done),
    rank = tasks.filter((id) => runs[id]?.done).length;
  return (
    <div className="panel">
      <select
        aria-label="配属職種"
        value={i}
        onChange={(e) => {
          localStorage.setItem(key, e.target.value);
          I(+e.target.value);
        }}
      >
        {roles.map(([label], j) => (
          <option key={label} value={j}>
            {label}
          </option>
        ))}
      </select>
      <h2>
        {["研修生", "担当者", "主任", "リーダー"][rank]}　{rank} / 3
      </h2>
      <p>
        受信箱　/　
        {next
          ? "次の依頼　" + items.find((x) => x.id === next)?.story
          : "全依頼が完了しました。チームの引き継ぎを担当してください。"}
      </p>
      <div className="vb">
        {tasks.map((id, j) => (
          <button
            key={id}
            disabled={j > tasks.indexOf(next!) && !!next && !runs[id]?.done}
            onClick={() => launch(id)}
          >
            {runs[id]?.done ? "✓ " : ""}
            {items.find((x) => x.id === id)?.title}
          </button>
        ))}
      </div>
    </div>
  );
}
export function Charts({
  items,
  runs,
}: {
  items: Item[];
  runs: Props["runs"];
}) {
  const groups = ["Machines", "SOC", "Cases", "CTF Arena", "Certification"];
  const scores = groups.map((kind) => {
    const all = items.filter((i) => i.kind === kind);
    return all.filter((i) => runs[i.id]?.done).length / all.length;
  });
  const coords = (amount: number, i: number) => [
    200 + amount * Math.sin((i * 2 * Math.PI) / 5),
    145 - amount * Math.cos((i * 2 * Math.PI) / 5),
  ];
  const points = (ns: number[]) =>
    ns.map((x, i) => coords(x * 96, i).join(",")).join(" ");
  const done = items
    .filter((v) => runs[v.id]?.done)
    .sort((a, b) => runs[a.id].done! - runs[b.id].done!);
  let sum = 0;
  const xp = [0, ...done.map((v) => (sum += v.xp))];
  return (
    <div className="vcards">
      <svg viewBox="0 0 400 280" aria-label="分野別の達成率">
        {[1, 0.75, 0.5, 0.25].map((v) => (
          <polygon
            key={v}
            points={points(groups.map(() => v))}
            fill="none"
            stroke="#263951"
          />
        ))}
        <polygon points={points(scores)} fill="#268bff66" stroke="#00d9ff" />
        {groups.map((k, i) => {
          const [x, y] = coords(130, i);
          return (
            <text
              key={k}
              x={x}
              y={y}
              textAnchor="middle"
              fill="white"
              fontSize="12"
            >
              {k} {Math.round(scores[i] * 100)}%
            </text>
          );
        })}
      </svg>
      <div>
        <p>初回クリアごとの累積XP　{sum} XP</p>
        <svg viewBox="0 0 400 210">
          <polyline
            points={xp
              .map((x, i) =>
                [
                  8 + (i * 384) / Math.max(1, done.length),
                  200 - (190 * x) / Math.max(1, sum),
                ].join(","),
              )
              .join(" ")}
            strokeWidth={3}
            stroke="#9fef00"
            fill="none"
          />
        </svg>
      </div>
    </div>
  );
}
