"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  ArrowRight,
  Award,
  BookOpen,
  CheckCircle,
  Compass,
  Printer,
  Sparkles,
} from "lucide-react";
import { account } from "../labs/client";
import {
  DIAGNOSTIC_QUESTIONS,
  ONBOARDING_STEPS,
  POST_TEST_QUESTIONS,
  recommendTrackMessage,
  scoreDiagnostic,
  scorePostTest,
  type DiagnosticResult,
} from "../../lib/onboarding";
import {
  readStorageJson,
  readStorageString,
  writeStorageJson,
} from "../../lib/safe-storage";
import { StepDiagram } from "./diagrams";

export default function StartOnboardingPage() {
  const [user, setUser] = useState("guest");
  const [learnerName, setLearnerName] = useState("受講生");
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [result, setResult] = useState<DiagnosticResult | null>(null);
  const [postAnswers, setPostAnswers] = useState<Record<string, number>>({});
  const [postResult, setPostResult] = useState<DiagnosticResult | null>(null);
  const [doneSteps, setDoneSteps] = useState<number[]>([]);

  useEffect(() => {
    account().then((u) => {
      setUser(u);
      const savedName = readStorageString(`${u}name`, "").trim();
      if (savedName) setLearnerName(savedName);
      const savedDiag = readStorageJson<DiagnosticResult | null>(
        `onboard:diag:${u}`,
        null,
      );
      if (savedDiag) {
        setResult(savedDiag);
        setAnswers(savedDiag.answers || {});
      }
      const savedPost = readStorageJson<DiagnosticResult | null>(
        `onboard:post:${u}`,
        null,
      );
      if (savedPost) {
        setPostResult(savedPost);
        setPostAnswers(savedPost.answers || {});
      }
      const savedSteps = readStorageJson<number[]>(`onboard:steps:${u}`, []);
      setDoneSteps(savedSteps);
    });
  }, []);

  function markStepDone(stepId: number) {
    setDoneSteps((prev) => {
      const next = prev.includes(stepId) ? prev : [...prev, stepId];
      writeStorageJson(`onboard:steps:${user}`, next);
      return next;
    });
  }

  function handleSubmitDiagnostic(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const scored = scoreDiagnostic(answers);
    setResult(scored);
    writeStorageJson(`onboard:diag:${user}`, scored);
    markStepDone(1);
  }

  function handleSubmitPostTest(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const scored = scorePostTest(postAnswers);
    setPostResult(scored);
    writeStorageJson(`onboard:post:${user}`, scored);
  }

  const completedCount = doneSteps.length;
  const percent = Math.round((completedCount * 100) / ONBOARDING_STEPS.length);
  const nextStep =
    ONBOARDING_STEPS.find((s) => !doneSteps.includes(s.id)) ||
    ONBOARDING_STEPS[ONBOARDING_STEPS.length - 1];

  const certPassed = Boolean(postResult && postResult.score >= 4);
  const certSerial = `SCA-${user.slice(0, 8).toUpperCase()}-${
    postResult ? new Date(postResult.completedAt).toISOString().slice(0, 10).replaceAll("-", "") : "DRAFT"
  }`;

  return (
    <main style={{ maxWidth: 960, margin: "0 auto", padding: "28px 20px 72px" }}>
      <div className="row wrap no-print" style={{ marginBottom: 16 }}>
        <Link href="/">
          <ArrowLeft size={16} style={{ verticalAlign: "text-bottom" }} /> ホームへ戻る
        </Link>
        <div className="push row wrap">
          <Link href="/labs">仮想ラボ</Link>
          <Link href="/tools">Tools Lab</Link>
          <Link href="/machines">実践マシン (30)</Link>
        </div>
      </div>

      <div className="no-print">
        <div className="tag">BEGINNER GUIDED TRACK</div>
        <h1>
          <Compass size={26} style={{ verticalAlign: "text-bottom", marginRight: 8 }} />
          未経験者のための 一本道学習ガイド
        </h1>
        <p>
          「どこから始めればいいか分からない」をなくすための標準カリキュラムです。上から順に STEP 01 → STEP 05 を進めるだけで、Linux 基礎から実践マシン攻略・修了証取得まで迷わず到達できます。
        </p>

        <article style={{ marginBottom: 24, borderColor: "#268bff" }}>
          <div className="row wrap">
            <div>
              <code>
                全体進捗: {completedCount} / {ONBOARDING_STEPS.length} ステップ ({percent}%)
              </code>
              <h2 style={{ margin: "6px 0" }}>
                次にやること: {nextStep.code} — {nextStep.title}
              </h2>
            </div>
            <a
              href={nextStep.href}
              className="primary push"
              style={{
                textDecoration: "none",
                padding: "10px 18px",
                borderRadius: 8,
                display: "inline-flex",
                alignItems: "center",
                gap: 8,
              }}
            >
              {nextStep.actionLabel}
              <ArrowRight size={16} />
            </a>
          </div>
          <progress max={100} value={percent} style={{ marginTop: 12 }} />
        </article>

        <section style={{ display: "grid", gap: 16, marginBottom: 28 }}>
          {ONBOARDING_STEPS.map((step) => {
            const isDone = doneSteps.includes(step.id);
            return (
              <article
                key={step.id}
                style={{
                  borderColor: isDone ? "#2f855a" : "var(--line)",
                }}
              >
                <div className="row wrap">
                  <code>{step.code}</code>
                  <strong>{step.title}</strong>
                  <small>({step.duration})</small>
                  {isDone && (
                    <span className="green push row" style={{ gap: 4 }}>
                      <CheckCircle size={15} /> 完了
                    </span>
                  )}
                </div>
                <p style={{ margin: "8px 0 12px" }}>{step.summary}</p>

                <details style={{ marginBottom: 12 }} open={step.id === 2 || step.id === 3 || step.id === 5}>
                  <summary>
                    <BookOpen size={14} style={{ verticalAlign: "text-bottom", marginRight: 6 }} />
                    {step.lectureTitle}（図解・ポイント）
                  </summary>
                  <StepDiagram stepId={step.id} />
                  <ul style={{ marginTop: 8, paddingLeft: 20, color: "#c5d7ee" }}>
                    {step.lecturePoints.map((pt) => (
                      <li key={pt} style={{ margin: "6px 0" }}>
                        {pt}
                      </li>
                    ))}
                  </ul>
                </details>

                <div className="row wrap">
                  <a
                    href={step.href}
                    className="primary"
                    style={{
                      textDecoration: "none",
                      padding: "8px 14px",
                      borderRadius: 8,
                      display: "inline-flex",
                      alignItems: "center",
                      gap: 6,
                    }}
                  >
                    {step.actionLabel}
                    <ArrowRight size={15} />
                  </a>
                  {step.id !== 1 && !isDone && (
                    <button type="button" onClick={() => markStepDone(step.id)}>
                      このステップを完了にする
                    </button>
                  )}
                </div>
              </article>
            );
          })}
        </section>

        <article id="diagnostic" style={{ marginBottom: 24 }}>
          <h2>
            <Sparkles size={20} style={{ verticalAlign: "text-bottom", marginRight: 6 }} />
            STEP 01: 受講前 3分スキル診断（全5問）
          </h2>
          <p>
            今の知識レベルを確認して、最適なスタート位置を提案します。分からなければ勘で選んで問題ありません。
          </p>

          <form onSubmit={handleSubmitDiagnostic}>
            {DIAGNOSTIC_QUESTIONS.map((q, idx) => (
              <div
                key={q.id}
                style={{
                  border: "1px solid var(--line)",
                  borderRadius: 10,
                  padding: 14,
                }}
              >
                <div>
                  <code>
                    Q{idx + 1} / {q.topic}
                  </code>
                  <p style={{ color: "#eaf2ff", margin: "6px 0 10px" }}>{q.question}</p>
                </div>
                <div style={{ display: "grid", gap: 6 }}>
                  {q.choices.map((choice, cIdx) => (
                    <label key={choice} className="consent">
                      <input
                        type="radio"
                        name={q.id}
                        required
                        checked={answers[q.id] === cIdx}
                        onChange={() =>
                          setAnswers((prev) => ({ ...prev, [q.id]: cIdx }))
                        }
                      />
                      <span>{choice}</span>
                    </label>
                  ))}
                </div>
                {result && (
                  <p
                    style={{ marginTop: 10, fontSize: 13 }}
                    className={result.answers[q.id] === q.answer ? "green" : "error"}
                  >
                    {result.answers[q.id] === q.answer ? "○ 正解！" : "× 解説:"}{" "}
                    {q.explanation}
                  </p>
                )}
              </div>
            ))}
            <div>
              <button className="primary">受講前スコアを記録する</button>
            </div>
          </form>

          {result && (
            <div
              style={{
                marginTop: 16,
                padding: 16,
                borderRadius: 10,
                background: "#0f243a",
                border: "1px solid #268bff",
              }}
            >
              <strong>
                受講前スコア: {result.score} / {result.total}
              </strong>
              <p style={{ margin: "6px 0 0" }}>
                {recommendTrackMessage(result.score)}
              </p>
            </div>
          )}
        </article>

        <article id="post-test" style={{ marginBottom: 24 }}>
          <h2>
            <Award size={20} style={{ verticalAlign: "text-bottom", marginRight: 6 }} />
            修了確認テスト（Post-test 全5問・4問以上で修了証発行）
          </h2>
          <p>
            STEP 02〜05 を学習した後に受験してください。受講前診断との比較（Before / After）と印刷・PDF保存可能な修了証が発行されます。
          </p>

          <form onSubmit={handleSubmitPostTest}>
            {POST_TEST_QUESTIONS.map((q, idx) => (
              <div
                key={q.id}
                style={{
                  border: "1px solid var(--line)",
                  borderRadius: 10,
                  padding: 14,
                }}
              >
                <div>
                  <code>
                    修了 Q{idx + 1} / {q.topic}
                  </code>
                  <p style={{ color: "#eaf2ff", margin: "6px 0 10px" }}>{q.question}</p>
                </div>
                <div style={{ display: "grid", gap: 6 }}>
                  {q.choices.map((choice, cIdx) => (
                    <label key={choice} className="consent">
                      <input
                        type="radio"
                        name={q.id}
                        required
                        checked={postAnswers[q.id] === cIdx}
                        onChange={() =>
                          setPostAnswers((prev) => ({ ...prev, [q.id]: cIdx }))
                        }
                      />
                      <span>{choice}</span>
                    </label>
                  ))}
                </div>
                {postResult && (
                  <p
                    style={{ marginTop: 10, fontSize: 13 }}
                    className={postResult.answers[q.id] === q.answer ? "green" : "error"}
                  >
                    {postResult.answers[q.id] === q.answer ? "○ 正解！" : "× 解説:"}{" "}
                    {q.explanation}
                  </p>
                )}
              </div>
            ))}
            <div>
              <button className="primary">修了テストを採点する</button>
            </div>
          </form>

          {postResult && (
            <div
              style={{
                marginTop: 16,
                padding: 16,
                borderRadius: 10,
                background: certPassed ? "#0b241a" : "#2b1620",
                border: `1px solid ${certPassed ? "#39ff88" : "#ff6684"}`,
              }}
            >
              <strong>
                修了テストスコア: {postResult.score} / {postResult.total}
                {result
                  ? `（受講前 ${result.score}/5 → 修了時 ${postResult.score}/5：${
                      postResult.score - result.score >= 0
                        ? "+" + (postResult.score - result.score)
                        : postResult.score - result.score
                    } 問）`
                  : ""}
              </strong>
              <p style={{ margin: "6px 0 0" }}>
                {certPassed
                  ? "合格おめでとうございます！下の研修修了証を PDF として印刷・保存できます。"
                  : "合格基準は 4/5 問以上です。解説を確認して再挑戦してください。"}
              </p>
            </div>
          )}
        </article>
      </div>

      {certPassed && postResult && (
        <section className="certificate-sheet">
          <div className="tag" style={{ letterSpacing: 3 }}>
            CERTIFICATE OF COMPLETION
          </div>
          <h2 style={{ fontSize: 28, margin: "10px 0 6px" }}>
            STUDY CYBER ACADEMY 研修修了証
          </h2>
          <p style={{ margin: "6px 0 18px" }}>
            下記の受講生は、サイバーセキュリティ実践基礎コース（Linux・仮想ラボ・ツール読解・実践マシン演習）および修了確認テストを優秀な成績で修了したことを証明します。
          </p>
          <div style={{ margin: "18px 0", padding: "14px 18px", border: "1px solid #325782", borderRadius: 10 }}>
            <div>
              <small>受講生氏名 / 表示名</small>
              <div style={{ fontSize: 22, fontWeight: "bold", margin: "4px 0 10px" }}>
                {learnerName}
              </div>
            </div>
            <div className="row wrap">
              <span>
                受講前診断: <strong>{result ? `${result.score} / ${result.total}` : "—"}</strong>
              </span>
              <span>
                修了テスト: <strong>{postResult.score} / {postResult.total}</strong>
              </span>
              <span>
                発行日:{" "}
                <strong>
                  {new Date(postResult.completedAt).toLocaleDateString("ja-JP")}
                </strong>
              </span>
              <span>
                証明書番号: <code>{certSerial}</code>
              </span>
            </div>
          </div>
          <div className="no-print">
            <button
              type="button"
              className="primary"
              onClick={() => window.print()}
            >
              <Printer size={16} />
              修了証を印刷 / PDF 保存
            </button>
          </div>
        </section>
      )}
    </main>
  );
}
