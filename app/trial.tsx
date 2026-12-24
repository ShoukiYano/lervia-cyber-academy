import { useState } from "react";
import { ArrowRight, CheckCircle, Terminal } from "lucide-react";
import { all } from "../lib/course";
import { trialIds } from "../lib/trial";
import { Brand } from "./home";

export function Trial({
  home,
  auth,
}: {
  home: () => void;
  auth: (mode: string) => void;
}) {
  const [step, setStep] = useState(0);
  const [line, setLine] = useState("");
  const [output, show] = useState("");
  const [passed, pass] = useState(false);
  const [busy, wait] = useState(false);
  const lesson = all[trialIds[step]];
  const finished = passed && step === trialIds.length - 1;
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (busy || passed || !line.trim()) return;
    wait(true);
    try {
      const res = await fetch("/api/grade", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          i: lesson.id,
          lines: [line.trim().replace(/\s+/g, " ")],
        }),
      });
      if (!res.ok) throw Error();
      const result = await res.json();
      show(
        result.out ||
          (result.ok
            ? "移動しました。"
            : "この問題のコマンドを確認して、もう一度試しましょう。"),
      );
      pass(result.ok);
    } catch {
      show("採点できませんでした。少し待って再実行してください。");
    } finally {
      wait(false);
    }
  }
  return (
    <>
      <header>
        <Brand click={home} />
        <button className="push" onClick={home}>
          体験を終了
        </button>
      </header>
      <div
        style={{
          width: "min(92%, 720px)",
          margin: "clamp(24px,7vh,84px) auto",
        }}
      >
        <div className="row tag">
          <Terminal size={18} /> Linux基礎 ・ ゲスト体験{" "}
          <span className="push">
            {step + 1} / {trialIds.length} 問
          </span>
        </div>
        <div className="row" style={{ margin: "16px 0 28px" }}>
          {trialIds.map((id, n) => (
            <div
              key={id}
              style={{
                flex: 1,
                height: 4,
                borderRadius: 4,
                background:
                  n < step + Number(passed)
                    ? "#39e5ac"
                    : n === step
                      ? "var(--blue)"
                      : "var(--line)",
              }}
            />
          ))}
        </div>
        <article className="card" key={step}>
          <h2>{lesson.title}</h2>
          <p>{lesson.story}</p>
          <form
            onSubmit={submit}
            style={{
              background: "#060c16",
              padding: 16,
              borderRadius: 8,
              margin: "20px 0",
            }}
          >
            <code>student@study:~</code>
            <div className="row">
              <code>$</code>
              <input
                style={{ minWidth: 0, flex: 1, fontFamily: "monospace" }}
                aria-label="コマンド"
                autoFocus
                autoComplete="off"
                autoCapitalize="off"
                spellCheck={false}
                placeholder="コマンドを入力"
                maxLength={80}
                value={line}
                onChange={(e) => setLine(e.target.value)}
                readOnly={busy || passed}
              />
              {!passed && (
                <button className="primary" disabled={busy || !line.trim()}>
                  実行
                </button>
              )}
            </div>
            <pre role="status" style={{ marginBottom: 0 }}>
              {output}
            </pre>
          </form>
          {!passed ? (
            <details>
              <summary style={{ cursor: "pointer" }}>ヒントを表示</summary>
              <p>
                ホームディレクトリで <code>{lesson.example}</code>{" "}
                を入力し、Enter で実行します。
              </p>
            </details>
          ) : (
            <div role="status">
              <h3 className="row">
                <CheckCircle color="#39e5ac" />
                {finished ? "Linux基礎の全5問をクリアしました！" : "正解です"}
              </h3>
              {!finished && (
                <button
                  className="primary"
                  autoFocus
                  onClick={() => {
                    setStep(step + 1);
                    setLine("");
                    pass(false);
                    show("");
                  }}
                >
                  次の問題へ <ArrowRight />
                </button>
              )}
            </div>
          )}
        </article>
        <p>
          {finished
            ? "ゲスト体験はここまでです。無料登録すると第6問以降や仮想ラボに挑戦できます。"
            : "ゲスト体験はLinux基礎の最初の5問までです。続きは無料登録で学べます。"}
        </p>
        <div className="row" style={{ flexWrap: "wrap" }}>
          <button className="primary" onClick={() => auth("新規登録")}>
            無料登録して続ける <ArrowRight />
          </button>
          <button onClick={() => auth("ログイン")}>ログイン</button>
        </div>
      </div>
    </>
  );
}
