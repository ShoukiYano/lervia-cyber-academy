import { useState } from "react";
import { NetworkMap, PacketViewer, type ViewProps } from "./NetworkMap";
import { codes } from "../engine/explain";
export function Mission(
  p: ViewProps & {
    solved: string[];
    pass: (key: string, title: string) => void;
  },
) {
  const { r, seek, pass, solved } = p;
  const packet = r.events.find((e) => e.packet),
    bad = r.events.find((e) => e.category === "ERROR"),
    added = r.changes.find((x) => x.before === undefined),
    mode = r.changes.find(
      (x) =>
        x.before && x.after && x.before.slice(0, 3) !== x.after.slice(0, 3),
    ),
    grep = r.events.find((e) => e.stage?.command === "grep"),
    time = r.output.match(/(\d\d:\d\d).*失敗/)?.[1];
  const questions = [
    ["通信元の機器を選ぶ", packet?.source, "node"],
    ["通信先の機器を選ぶ", packet?.destination, "node"],
    [
      "最初の通信と同じプロトコルの行を選ぶ",
      packet?.packet?.protocol,
      "packet",
    ],
    ["HTTP 403 の意味は？", codes["403"], "choice", codes["200"], codes["404"]],
    ["エラー発生地点を選ぶ", bad?.sequence.toString(), "timeline"],
    ["追加された項目の絶対パスは？", added?.key, "text"],
    ["権限が変わった絶対パスは？", mode?.key, "text"],
    ["grep の出力は何行？", grep?.stage?.outputLines.toString(), "number"],
    ["最初の失敗記録の時刻は？", time, "text"],
    [
      "認証の連続失敗に備える設定は？",
      "レート制限と多要素認証",
      "choice",
      "記録を消去",
      "確認を停止",
    ],
    ["TCP の接続準備を並べる", "SYN SYN-ACK ACK", "order"],
  ].filter((q) => q[1]);
  const [j, J] = useState(0),
    [value, V] = useState(""),
    [message, M] = useState(""),
    [order, O] = useState(["ACK", "SYN", "SYN-ACK"]);
  const [title, key, type, ...opts] = questions[j] as string[];
  function check(answer: string) {
    if (answer.trim() === key) {
      M("正解 ・ 学習履歴に記録しました");
      if (!solved.includes(title)) pass(title, title);
    } else M("もう一度、記録と処理順を確認しましょう。");
  }
  function move(from: number, to: number) {
    if (from < 0 || from > 2) return;
    const a = [...order];
    a.splice(to, 0, a.splice(from, 1)[0]);
    O(a);
  }
  return (
    <>
      <select
        aria-label="確認問題"
        value={j}
        onChange={(e) => {
          J(+e.target.value);
          M("");
          V("");
        }}
      >
        {questions.map(([t], n) => (
          <option key={t} value={n}>
            {solved.includes(t!) ? "✓ " : ""}
            {t}
          </option>
        ))}
      </select>
      <p role="status">{message}</p>
      {type === "node" ? (
        <NetworkMap {...p} answer={check} />
      ) : type === "packet" ? (
        <PacketViewer {...p} i={r.events.length - 1} answer={check} />
      ) : type === "timeline" ? (
        r.events.map((e) => (
          <button
            key={e.id}
            onClick={() => {
              seek(e.sequence);
              check(String(e.sequence));
            }}
          >
            {e.sequence + 1} {e.title}
          </button>
        ))
      ) : type === "choice" ? (
        [...opts, key].sort().map((x) => (
          <button key={x} onClick={() => check(x)}>
            {x}
          </button>
        ))
      ) : type === "order" ? (
        <>
          {order.map((x, n) => (
            <button
              key={x}
              draggable
              onDragStart={(e) =>
                e.dataTransfer.setData("text/plain", String(n))
              }
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) =>
                move(Number(e.dataTransfer.getData("text/plain")), n)
              }
              onClick={() => move(n, (n + 1) % 3)}
            >
              {x}
            </button>
          ))}
          <button onClick={() => check(order.join(" "))}>順序を判定</button>
        </>
      ) : (
        <>
          <input
            type={type}
            value={value}
            onChange={(e) => V(e.target.value)}
          />
          <button onClick={() => check(value)}>回答</button>
        </>
      )}
      <p>
        記録に応じて出題します。通信、ファイル変更、ログの絞り込みなども試しましょう。復習は
        XP 対象外です。
      </p>
    </>
  );
}
