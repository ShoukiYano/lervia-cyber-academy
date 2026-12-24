import { useState, useEffect, useRef } from "react";
import { Lightbulb, Check, RotateCcw } from "lucide-react";
import type { View } from "../../lib/labs/model";
import type { Send } from "./machines";
export function Question({
  s,
  i,
  send,
  busy,
}: {
  s: View;
  i: number;
  send: Send;
  busy: boolean;
}) {
  const [answer, A] = useState(""),
    [selected, S] = useState<string[]>([]),
    [tips, H] = useState(false);
  const t = s.roomData.tasks[i],
    done = i < s.done,
    locked = i > s.done,
    auto = ["NO_ANSWER", "AUTO_CHECK", "FILE_STATE"].includes(t.type),
    wrong = s.wrong && i === s.done,
    hints = s.hints[i] || [],
    multi = t.type === "MULTIPLE_SELECT",
    order = t.type === "ORDERING";
  const disabled = locked || done || busy || s.network !== "接続完了",
    value = multi || order ? selected.join("|") : answer;
  const tipBox = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (tips && hints.length)
      tipBox.current?.scrollIntoView({ block: "nearest" });
  }, [tips, hints.length]);
  function hint() {
    if ((!tips && !hints.length) || (tips && hints.length < 5))
      send({ kind: "hint", index: i });
    H(true);
  }
  return (
    <section className="answer-area">
      <h3>以下の質問に答えてください。</h3>
      <div>{t.question}</div>
      <form
        className={"answer-row " + (wrong ? "bad" : "")}
        onSubmit={(e) => {
          e.preventDefault();
          if (!disabled) send({ kind: "answer", index: i, value });
        }}
      >
        {done || auto ? (
          <input disabled value={auto ? "回答は不要です" : "回答済み"} />
        ) : t.options.length ? (
          <div className="answers">
            {order ? (
              <>
                <div className="row wrap">
                  {t.options.map((o) => (
                    <button
                      type="button"
                      key={o}
                      disabled={disabled || selected.includes(o)}
                      onClick={() => S([...selected, o])}
                    >
                      {o}
                    </button>
                  ))}
                  <button type="button" onClick={() => S([])}>
                    <RotateCcw />
                  </button>
                </div>
                <pre>{selected.join(" → ")}</pre>
              </>
            ) : (
              t.options.map((o) => (
                <label key={o}>
                  <input
                    type={multi ? "checkbox" : "radio"}
                    name="choice"
                    disabled={disabled}
                    checked={multi ? selected.includes(o) : answer === o}
                    onChange={() =>
                      multi
                        ? S(
                            selected.includes(o)
                              ? selected.filter((x) => x !== o)
                              : [...selected, o],
                          )
                        : A(o)
                    }
                  />
                  {o}
                </label>
              ))
            )}
          </div>
        ) : (
          <input
            disabled={disabled}
            required
            aria-label={"Task " + (i + 1) + " の回答"}
            value={answer}
            onChange={(e) => A(e.target.value)}
            placeholder={
              t.type === "FLAG"
                ? "LERVIA{…}"
                : t.type === "NUMBER"
                  ? "数値で回答"
                  : "回答を入力"
            }
            type={t.type === "NUMBER" ? "number" : "text"}
          />
        )}
        <button
          type="submit"
          className="lime"
          disabled={disabled || (!auto && !value)}
          style={{ opacity: done ? 1 : undefined }}
        >
          {done ? (
            <>
              <Check />
              正解
            </>
          ) : auto ? (
            "状態を確認"
          ) : (
            "回答する"
          )}
        </button>
        <button
          aria-label="ヒント"
          type="button"
          disabled={
            locked ||
            busy ||
            (!hints.length && (done || s.network !== "接続完了"))
          }
          className="hint"
          onClick={() => (tips ? H(false) : hint())}
        >
          <Lightbulb />
        </button>
      </form>
      {locked && <small>前のタスクを完了すると解放されます。</small>}
      {wrong && (
        <p role="alert" className="badtext">
          {s.feedback}　試行 {s.attempts[i]} 回
        </p>
      )}
      {tips && (
        <div ref={tipBox} className="tips">
          {hints.map((h, j) => (
            <p key={j}>
              <b>Hint {j + 1}</b>　{h}
            </p>
          ))}
          {hints.length < 5 && !done && (
            <button disabled={busy} onClick={hint}>
              次のヒント
            </button>
          )}
        </div>
      )}
      {done && (
        <div className="solved-text">
          <b className="ok">達成　{s.roomData.xp} XP</b>　{s.explanations[i]}
        </div>
      )}
    </section>
  );
}
