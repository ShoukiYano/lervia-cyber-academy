import { useState } from "react";
import { ArrowRight, BookOpen, CheckCircle, Terminal } from "lucide-react";
import { all } from "../lib/course";
import { guide } from "../lib/manual";
import { commands, execute, initial } from "../lib/shell";
import { computeVmDiff, type StateChange } from "../lib/state-diff";
import { trialIds } from "../lib/trial";
import { Brand } from "./home";
import { ChangeDiffCard, StudySlides } from "./lesson-slides";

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
  const [showSlides, setShowSlides] = useState(false);
  const [changes, setChanges] = useState<StateChange[] | null>(null);
  const lesson = all[trialIds[step]];
  const cmd = lesson.example.split(" ")[0];
  const info = guide(cmd);
  const finished = passed && step === trialIds.length - 1;
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (busy || passed || !line.trim()) return;
    wait(true);
    try {
      const normalized = line.trim().replace(/\s+/g, " ");
      const res = await fetch("/api/grade", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          i: lesson.id,
          lines: [normalized],
        }),
      });
      if (!res.ok) throw Error();
      const result = await res.json();
      const beforeVm = initial();
      const afterVm = execute(beforeVm, normalized).v;
      setChanges(computeVmDiff(beforeVm, afterVm));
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
          <div className="row wrap">
            <h2 style={{ margin: 0 }}>{lesson.title}</h2>
            <button
              type="button"
              className="ghost push"
              onClick={() => setShowSlides((v) => !v)}
            >
              <BookOpen size={15} />
              {showSlides ? "解説スライドを閉じる" : "事前解説スライド（3ステップ）"}
            </button>
          </div>
          {showSlides && (
            <div style={{ marginTop: 12 }}>
              <StudySlides
                compact
                onStart={() => setShowSlides(false)}
                slides={[
                  {
                    badge: "SLIDE 1 / 3 ・ 仕組み",
                    heading: `コマンド「${cmd}」の役割`,
                    body: (
                      <>
                        <p>
                          <strong>{cmd}</strong> — {commands[cmd]}
                        </p>
                        <p>{info.read}</p>
                      </>
                    ),
                  },
                  {
                    badge: "SLIDE 2 / 3 ・ 書き方例",
                    heading: "基本的な使い方",
                    body: <pre>{info.example}</pre>,
                  },
                  {
                    badge: "SLIDE 3 / 3 ・ この問題の目標",
                    heading: lesson.title,
                    body: <p>{lesson.story}</p>,
                  },
                ]}
              />
            </div>
          )}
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
          {changes !== null && <ChangeDiffCard changes={changes} />}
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
                    setChanges(null);
                    setShowSlides(false);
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
            ? "ゲスト体験はここまでです。利用登録を申請し管理者に承認されると、第6問以降や仮想ラボに挑戦できます。"
            : "ゲスト体験はLinux基礎の最初の5問までです。続きは利用登録申請（管理者承認制）で学べます。"}
        </p>
        <div className="row" style={{ flexWrap: "wrap" }}>
          <button className="primary" onClick={() => auth("新規登録")}>
            利用登録を申請 <ArrowRight />
          </button>
          <button onClick={() => auth("ログイン")}>ログイン</button>
        </div>
      </div>
    </>
  );
}
