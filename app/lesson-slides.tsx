"use client";
import { useState, type ReactNode } from "react";
import { ArrowLeft, ArrowRight, BookOpen, Play, Target } from "lucide-react";
import { guide } from "../lib/manual";
import { commands } from "../lib/shell";
import type { StateChange } from "../lib/state-diff";

export type SlideItem = {
  badge: string;
  heading: string;
  body: ReactNode;
};

export function StudySlides({
  slides,
  onStart,
  startLabel = "理解した・演習をはじめる",
  footerNote = "演習中も「解説スライド」ボタンからいつでも見返せます。",
  compact = false,
}: {
  slides: SlideItem[];
  onStart: () => void;
  startLabel?: string;
  footerNote?: string;
  compact?: boolean;
}) {
  const [step, setStep] = useState(0);
  const safeStep = Math.min(step, Math.max(0, slides.length - 1));
  const current = slides[safeStep];
  const isLast = safeStep === slides.length - 1;

  if (!current) return null;

  return (
    <div
      style={{
        maxWidth: compact ? "100%" : 760,
        margin: compact ? "0 0 16px" : "28px auto",
        padding: compact ? 0 : "0 20px 40px",
      }}
    >
      <article style={{ borderColor: "#268bff", padding: compact ? 18 : 28 }}>
        <div className="row wrap" style={{ marginBottom: 12 }}>
          <span className="tag">
            <BookOpen
              size={14}
              style={{ verticalAlign: "text-bottom", marginRight: 6 }}
            />
            {current.badge}
          </span>
          <button type="button" className="ghost push" onClick={onStart}>
            スキップして演習へ
          </button>
        </div>

        <h2 style={{ marginTop: 4, fontSize: compact ? 18 : undefined }}>
          {current.heading}
        </h2>
        <div style={{ minHeight: compact ? 90 : 140, margin: "14px 0 20px" }}>
          {current.body}
        </div>

        <div className="row wrap">
          <button
            type="button"
            disabled={safeStep === 0}
            onClick={() => setStep((s) => Math.max(0, s - 1))}
          >
            <ArrowLeft size={15} />
            前のスライド
          </button>
          <div className="push row" style={{ gap: 8 }}>
            {!isLast ? (
              <button
                type="button"
                className="primary"
                onClick={() =>
                  setStep((s) => Math.min(slides.length - 1, s + 1))
                }
              >
                次へ
                <ArrowRight size={15} />
              </button>
            ) : (
              <button type="button" className="primary" onClick={onStart}>
                <Play size={15} />
                {startLabel}
              </button>
            )}
          </div>
        </div>
      </article>

      {!compact && footerNote && (
        <div
          className="row"
          style={{ justifyContent: "center", marginTop: 12, gap: 6 }}
        >
          <Target size={14} color="#41dfff" />
          <small>{footerNote}</small>
        </div>
      )}
    </div>
  );
}

export function ChangeDiffCard({
  changes,
  title = "直前の変化（BEFORE → AFTER）",
  emptyText = "システムの状態は変更されていません（閲覧・確認コマンド）。",
}: {
  changes: StateChange[];
  title?: string;
  emptyText?: string;
}) {
  return (
    <article
      style={{
        padding: 12,
        marginBottom: 12,
        borderColor: changes.length ? "#39ff88" : "#243b55",
        background: "#0a1728",
      }}
    >
      <div className="tag" style={{ marginBottom: 6 }}>
        {title}
      </div>
      {changes.length === 0 ? (
        <small>{emptyText}</small>
      ) : (
        <ul style={{ margin: 0, paddingLeft: 18, fontSize: 12 }}>
          {changes.map((ch, idx) => (
            <li key={idx} style={{ margin: "4px 0", color: "#d6f5e3" }}>
              {ch.summary}
            </li>
          ))}
        </ul>
      )}
    </article>
  );
}

export function LessonSlides({
  code,
  title,
  story,
  cmd,
  isCtf,
  onStart,
}: {
  code: string;
  title: string;
  story: string;
  cmd: string;
  isCtf: boolean;
  onStart: () => void;
}) {
  const info = guide(cmd);
  const cmdDesc = commands[cmd] || "仮想端末でシステムを調査・操作します";

  const slides: SlideItem[] = isCtf
    ? [
        {
          badge: "SLIDE 1 / 2 ・ 調査の進め方",
          heading: `${code}: ${title}`,
          body: (
            <>
              <p>
                CTF（Capture The Flag）は、残されたファイルやログから手がかりをたどり、隠された{" "}
                <code>STUDY&#123;...&#125;</code> 形式の文字列を見つけ出す実践課題です。
              </p>
              <p>
                答えの自動表示（ゴースト）はありません。まずは <code>ls -a</code> や{" "}
                <code>cat</code>・<code>grep</code> を組み合わせて、自分の力で調査してみましょう。
              </p>
            </>
          ),
        },
        {
          badge: "SLIDE 2 / 2 ・ 今回の事件概要",
          heading: "任務を確認して調査を開始しましょう",
          body: (
            <>
              <p>{story}</p>
              <p>
                見つかった FLAG は、画面左側の「FLAG 提出」欄へ入力して提出します。
              </p>
            </>
          ),
        },
      ]
    : [
        {
          badge: "SLIDE 1 / 3 ・ 仕組みと役割",
          heading: `今回学ぶコマンド: ${cmd}`,
          body: (
            <>
              <p style={{ fontSize: 16, color: "#eaf2ff" }}>
                <strong>{cmd}</strong> — {cmdDesc}
              </p>
              <p>
                カテゴリ: <code>{info.category}</code>
              </p>
              <p>{info.read}</p>
            </>
          ),
        },
        {
          badge: "SLIDE 2 / 3 ・ 基本の書き方（例）",
          heading: "構文のイメージを掴みましょう",
          body: (
            <>
              <p>一般的な使い方の例（今回の課題とは別のファイル名・条件の例です）：</p>
              <pre
                style={{
                  padding: 14,
                  background: "#07111e",
                  borderRadius: 8,
                  border: "1px solid #203652",
                }}
              >
                {info.example}
              </pre>
              {info.related && (
                <p>
                  あわせて使うことが多い関連コマンド: <code>{info.related}</code>
                </p>
              )}
            </>
          ),
        },
        {
          badge: "SLIDE 3 / 3 ・ 今回のミッション目標",
          heading: `${code}: ${title}`,
          body: (
            <>
              <p style={{ fontSize: 15, color: "#eaf2ff" }}>{story}</p>
              <p>
                演習画面では答えの透かし（ゴースト）は表示されません。コマンドを実行すると、右側の{" "}
                <strong>「直前の変化（Before → After）」</strong>{" "}
                でシステム内で何が起きたかも確認できます。
              </p>
            </>
          ),
        },
      ];

  return <StudySlides slides={slides} onStart={onStart} />;
}
