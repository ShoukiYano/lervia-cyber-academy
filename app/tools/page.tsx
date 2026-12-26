"use client";
import { useEffect, useState, useRef } from "react";
import { get, set, update } from "idb-keyval";
import {
  Network,
  Globe,
  KeyRound,
  ShieldCheck,
  Fingerprint,
  Radio,
  ChevronLeft,
  ChevronRight,
  CheckCircle2,
  Terminal,
  BookOpen,
  ArrowLeft,
  Flag,
  PanelTop,
  Download,
  ArrowRight,
} from "lucide-react";
import { field } from "../../lib/labs/field";
import { computeVmDiff, type StateChange } from "../../lib/state-diff";
import { ChangeDiffCard, StudySlides } from "../lesson-slides";
import { categories, toolkit, lookup } from "../../lib/toolkit";
import {
  type Mission,
  type Course,
  type Progress,
  emptyProgress,
  grade,
} from "../../lib/tool-state";
import { execute, initial, type Result } from "../../lib/shell";
import { isLesson } from "../../lib/replay";
import { account, api, type LabEntry, type Scores } from "../labs/client";
import { Console } from "../terminal";
import { Flow } from "./flow";
import { Editor } from "./admin";
import type { Lesson } from "../../lib/tool-missions";
import "./tools.css";

const icons = [Network, Globe, KeyRound, ShieldCheck, Fingerprint, Radio];
const pad = (id: number) => String(id).padStart(2, "0");
const blank = (): Result => ({
  v: initial(),
  out: "",
  error: "",
  used: [],
  trace: [],
});
function download(name: string, text: string) {
  const link = document.createElement("a");
  link.href = URL.createObjectURL(
    new Blob(["\uFEFF" + text], { type: "text/plain;charset=utf-8" }),
  );
  link.download = name + ".txt";
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 2000);
}
function Report({
  mission,
  storage,
  note,
}: {
  mission: Mission;
  storage: string;
  note: string;
}) {
  const labels = [
    "確認した事実・根拠",
    "推定原因",
    "影響範囲",
    "改善策",
    "未確認事項・再確認方法",
  ];
  const [fields, S] = useState<string[]>(() => {
    try {
      return JSON.parse(localStorage.getItem(storage) || "[]");
    } catch {
      return [];
    }
  });
  return (
    <div className="tl-report">
      <h3>調査報告書 ・ {mission.title}</h3>
      {labels.map((label, i) => (
        <label key={label}>
          {label}
          <textarea
            rows={2}
            value={fields[i] || ""}
            onChange={(e) => {
              const next = [...fields];
              next[i] = e.target.value;
              S(next);
              localStorage.setItem(storage, JSON.stringify(next));
            }}
          />
        </label>
      ))}
      <button
        onClick={() =>
          download(
            "report-" + mission.id,
            [
              mission.title,
              mission.story,
              mission.data,
              ...labels.map(
                (label, i) => label + "\n" + (fields[i] || "未記入"),
              ),
              "学習メモ",
              note,
            ].join("\n\n"),
          )
        }
      >
        <Download />
        調査報告書を保存
      </button>
    </div>
  );
}
export default function Tools() {
  const [generation, resetConsole] = useState(0);
  const [user, U] = useState(""),
    [course, C] = useState<Course>(),
    [progress, G] = useState(emptyProgress),
    [error, E] = useState(""),
    [tool, T] = useState("nmap"),
    [mid, M] = useState(1),
    [tab, B] = useState("教材データ"),
    [left, L] = useState("ツール"),
    [q, Q] = useState(""),
    [filter, F] = useState(""),
    [answer, A] = useState(""),
    [hint, H] = useState(false),
    [review, V] = useState(false),
    [feedback, D] = useState(""),
    [busy, W] = useState(false),
    [note, N] = useState(""),
    [r, R] = useState(blank),
    [widths, X] = useState([25, 25]),
    [fold, Z] = useState([false, false, false]),
    [packet, J] = useState(0),
    [showSlides, setShowSlides] = useState(false),
    [toolChanges, setToolChanges] = useState<StateChange[] | null>(null);
  const content = useRef<HTMLDivElement>(null);
  const missions = course?.missions || [];
  const m = missions.find((x) => x.id === mid) ?? missions[0];
  const t = course?.profiles?.find((x) => x.id === tool) ?? lookup(tool)!;
  const related = missions.filter((x) => x.tools.includes(tool));
  const done = progress.done.includes(mid);
  const count = related.filter((x) => progress.done.includes(x.id)).length;
  const key = "tools:" + user;
  function choose(target: Mission, id = target.tools[0]) {
    if (busy) return;
    T(id);
    M(target.id);
    H(false);
    A("");
    D("");
    V(false);
    F("");
    J(0);
    B("教材データ");
    N(localStorage.getItem("tools:" + user + ":note:" + id) || "");
    history.replaceState(
      null,
      "",
      "/tools?mission=" + target.id + "&tool=" + id,
    );
    content.current?.scrollTo({ top: 0 });
  }
  function openTool(id: string) {
    const target = missions.find((x) => x.tools.includes(id));
    if (target) choose(target, id);
  }
  useEffect(() => {
    async function load() {
      const u = await account(),
        params = new URLSearchParams(location.search);
      const result = await api<Course>(
        { edit: params.has("edit") },
        u,
        "/api/tools",
      );
      U(u);
      if (result.drafts) {
        C(result);
        return;
      }
      const id = params.get("tool") || "";
      const target =
        result.missions.find(
          (x) =>
            x.id === Number(params.get("mission")) &&
            (!id || x.tools.includes(id)),
        ) ??
        result.missions.find((x) => x.tools.includes(id)) ??
        result.missions[0];
      const selected = target.tools.includes(id) ? id : target.tools[0];
      M(target.id);
      T(selected);
      N(localStorage.getItem("tools:" + u + ":note:" + selected) || "");
      G(
        result.progress ??
          (await get<Progress>("tools:" + u)) ??
          emptyProgress(),
      );
      R((await get<Result>("tools:" + u + ":vm")) ?? blank());
      C(result);
    }
    load().catch((e) => E(e.message));
  }, []);
  function send(line: string) {
    const v = structuredClone(r.v);
    v.files["/brief.txt"] = m.story + "\n" + m.data + "\n" + m.question;
    const result = execute(v, line);
    setToolChanges(computeVmDiff(r.v, result.v));
    R(result);
    set(key + ":vm", result).catch(() => E("端末を保存できません"));
    const [name, option] = line.split(/\s+/);
    if (isLesson(name) && !result.error && name !== tool) {
      openTool(name);
      if (option !== "--mission") B("端末");
    }
  }
  async function submit() {
    if (!answer.trim() || busy) return;
    W(true);
    D("");
    E("");
    try {
      const result = await api<Course>(
        { id: mid, review, answer },
        user,
        "/api/tools",
      );
      const time = Date.now();
      let p = progress;
      await update<Progress>(
        key,
        (old) =>
          (p =
            result.progress ??
            grade(old ?? progress, m, !!result.ok, review, time)),
      );
      G(p);
      await update<Scores>("vl:scores:" + user, (s) => ({
        ...s,
        90: { earned: p.xp, done: p.done.length },
      }));
      const gain = p.history[0].gain;
      if (gain)
        await update<LabEntry[]>("vl:history:" + user, (old) =>
          [
            {
              time,
              id: 90,
              title: "Tools Lab ・ " + m.title,
              task: mid,
              seconds: 0,
            },
            ...(old || []),
          ].slice(0, 1000),
        );
      D(
        result.ok
          ? "正解　+" + gain + " XP　" + result.why
          : "不正解です。資料の対象と単位を確認しましょう。",
      );
    } catch (e) {
      E((e as Error).message);
    } finally {
      W(false);
    }
  }
  function toggle(i: number) {
    const next = fold.map((v, j) => (j === i ? !v : v));
    if (next.every(Boolean)) next[i === 1 ? 0 : 1] = false;
    Z(next);
  }
  function resize(i: number, x: number) {
    const w = [...widths];
    w[i] = Math.max(
      17,
      Math.min(36, ((i ? innerWidth - x : x) * 100) / innerWidth),
    );
    X(w);
  }
  function grip(i: number) {
    return (
      <div
        role="separator"
        aria-label={i ? "右パネル" : "左パネル"}
        aria-orientation="vertical"
        aria-valuenow={Math.round(widths[i])}
        tabIndex={0}
        className="tl-grip"
        onPointerDown={(e) => e.currentTarget.setPointerCapture(e.pointerId)}
        onPointerMove={(e) => {
          if (e.currentTarget.hasPointerCapture(e.pointerId))
            resize(i, e.clientX);
        }}
        onKeyDown={(e) => {
          if (["ArrowRight", "ArrowLeft"].includes(e.key))
            resize(
              i,
              (innerWidth * (i ? 100 - widths[i] : widths[i])) / 100 +
                (e.key === "ArrowRight" ? 15 : -15),
            );
        }}
      />
    );
  }
  if (course?.drafts)
    return (
      <div className="tl">
        <Editor
          user={user}
          initial={course.drafts as Lesson[]}
          profiles={course.profiles || toolkit}
        />
      </div>
    );
  if (!m)
    return (
      <div className="tl">
        <p>{error || "教材を準備しています…"}</p>
        <a href="/tools">Tools Lab</a>
      </div>
    );
  const Icon = icons[t.category];
  const lines = m.tools[0] === tool || m.id === 20 ? m.data : t.sample;
  const expanded = fold[1];
  return (
    <div className="tl">
      <header>
        <a href="/labs">
          <ArrowLeft />
          ラボ
        </a>
        <strong>
          Kali Linux <em>Tools Lab</em>
        </strong>
        <small>教育用シミュレーター ・ 架空データ</small>
        <b style={{ marginLeft: "auto" }}>{progress.xp} XP</b>
        {course?.admin && <a href="/tools?edit=1">管理</a>}
        {["左", "中央", "右"].map((name, i) => (
          <button
            key={i}
            aria-label={name + "パネル切替"}
            title={name + "パネル切替"}
            className={fold[i] ? "" : "tl-active"}
            onClick={() => toggle(i)}
          >
            {i === 0 ? (
              <ChevronLeft />
            ) : i === 1 ? (
              <PanelTop />
            ) : (
              <ChevronRight />
            )}
          </button>
        ))}
      </header>
      {error && <div role="alert">{error}</div>}
      <div
        className="tl-grid"
        style={{
          gridTemplateColumns: [
            fold[0] ? "0" : expanded ? "1fr" : widths[0] + "%",
            fold[0] || expanded ? "0" : "5px",
            expanded ? "0" : "1fr",
            fold[2] || expanded ? "0" : "5px",
            fold[2] ? "0" : expanded ? "1fr" : widths[1] + "%",
          ].join(" "),
        }}
      >
        <section hidden={fold[0]} className="tl-left">
          <div className="tl-row">
            {["ツール", "課題", "履歴"].map((label) => (
              <button
                key={label}
                className={left === label ? "tl-active" : ""}
                onClick={() => {
                  L(label);
                  Q("");
                }}
              >
                {label}
              </button>
            ))}
          </div>
          <div className="tl-row">
            <span>
              達成 {progress.done.length} / {missions.length}
            </span>
            <span>復習 {progress.reviews.length}</span>
          </div>
          <progress value={progress.done.length} max={missions.length} />
          {progress.done.includes(20) && (
            <small className="tl-on">
              ◆ 総合調査CTF 達成
              {progress.reviews.length === missions.length
                ? " ・ 全復習完了"
                : ""}
            </small>
          )}
          {left !== "履歴" && (
            <input
              type="search"
              aria-label="教材検索"
              placeholder="ツール・課題を検索"
              value={q}
              onChange={(e) => Q(e.target.value)}
            />
          )}
          <div className="tl-list">
            {left === "ツール" ? (
              categories.map((label, i) => {
                const group = toolkit.filter(
                  (x) =>
                    x.category === i &&
                    (x.id + x.name + label)
                      .toLowerCase()
                      .includes(q.toLowerCase()),
                );
                const SymbolIcon = icons[i];
                return group.length ? (
                  <div key={label}>
                    <h4>{label}</h4>
                    {group.map((x) => (
                      <button
                        key={x.id}
                        className={x.id === tool ? "tl-active" : ""}
                        onClick={() => openTool(x.id)}
                      >
                        <SymbolIcon />
                        {x.name}
                        <small>
                          {
                            missions.filter(
                              (a) =>
                                a.tools.includes(x.id) &&
                                progress.done.includes(a.id),
                            ).length
                          }
                          /
                          {
                            missions.filter((a) => a.tools.includes(x.id))
                              .length
                          }
                        </small>
                      </button>
                    ))}
                  </div>
                ) : null;
              })
            ) : left === "課題" ? (
              missions
                .filter((a) => (pad(a.id) + a.title).includes(q))
                .map((a) => (
                  <button
                    className={a.id === mid ? "tl-active" : ""}
                    key={a.id}
                    onClick={() => choose(a)}
                  >
                    {pad(a.id)}　{a.title}
                    {progress.done.includes(a.id) && <CheckCircle2 />}
                  </button>
                ))
            ) : progress.history.length ? (
              progress.history.map((a, i) => (
                <button
                  key={i}
                  onClick={() => choose(missions.find((x) => x.id === a.id)!)}
                >
                  {pad(a.id)} {a.review ? "復習" : ""}
                  {a.ok ? "正解" : "再挑戦"} +{a.gain} XP
                  <small>{new Date(a.time).toLocaleString("ja-JP")}</small>
                </button>
              ))
            ) : (
              <p>回答すると試行履歴が残ります。</p>
            )}
          </div>
          <div className="tl-check">
            <b>{t.goal}</b>
            <div>
              {done ? "✓" : "○"} 本問　
              {progress.reviews.includes(mid) ? "✓" : "○"} 復習
            </div>
            <button onClick={() => H(!hint)}>ヒント {hint ? "−" : "＋"}</button>
            {hint && <p>{m.hint}</p>}
          </div>
        </section>
        {grip(0)}
        <section ref={content} hidden={fold[1]} className="tl-center">
          <div className="tl-row">
            <Icon />
            <h1>{t.name}</h1>
            <small>
              習熟度 {Math.round((count * 100) / Math.max(1, related.length))}%
            </small>
            <button
              type="button"
              className={showSlides ? "tl-active" : ""}
              onClick={() => setShowSlides((v) => !v)}
            >
              {showSlides ? "解説スライドを閉じる" : "事前解説スライド"}
            </button>
          </div>
          {showSlides && (
            <StudySlides
              compact
              onStart={() => setShowSlides(false)}
              slides={[
                {
                  badge: "SLIDE 1 / 3 ・ ツールの役割",
                  heading: `${t.name} とは？`,
                  body: (
                    <>
                      <p>{t.about}</p>
                      <p>
                        利用場面: <strong>{t.scene}</strong> ・ 目的:{" "}
                        <strong>{t.goal}</strong>
                      </p>
                      <p>用語ポイント: {t.term}</p>
                    </>
                  ),
                },
                {
                  badge: "SLIDE 2 / 3 ・ 出力の読み方と注意点",
                  heading: "ここを見て判断します",
                  body: (
                    <>
                      <p>
                        <strong>読み方:</strong> {t.read}
                      </p>
                      <p>
                        <strong>注意点:</strong> {t.caution}
                      </p>
                      <p>
                        <strong>防御策:</strong> {t.defense}
                      </p>
                    </>
                  ),
                },
                {
                  badge: "SLIDE 3 / 3 ・ 今回の課題",
                  heading: m.title,
                  body: (
                    <>
                      <p>{m.story}</p>
                      <p>
                        教材データや端末（<code>{tool} --detail</code>）を確認して質問に回答しましょう。
                      </p>
                    </>
                  ),
                },
              ]}
            />
          )}
          <p>
            {t.about}。{t.scene}に使います。
          </p>
          <div className="tl-row tl-tabs">
            {["教材データ", "端末", "処理図", "報告書"].map((s, i) => (
              <button
                className={tab === s ? "tl-active" : ""}
                key={s}
                onClick={() => B(s)}
              >
                {i === 1 ? <Terminal /> : i === 0 ? <BookOpen /> : null}
                {s}
              </button>
            ))}
          </div>
          <div
            className="tl-terminal"
            style={{ display: tab === "端末" ? "flex" : "none" }}
          >
            <Console
              user={user}
              scope={"tools-" + mid}
              lesson={m.story}
              key={generation}
              r={r}
              typing={() => {}}
              send={send}
              openTool={openTool}
              ghost=""
            />
            <div className="tl-row">
              <code>{tool} --detail　/　cat /brief.txt</code>
              <button
                onClick={() => {
                  const next = blank();
                  next.v = { ...r.v, history: [], status: 0 };
                  R(next);
                  resetConsole(generation + 1);
                  set(key + ":vm", next);
                }}
                title="履歴と表示を初期化し、ファイルを残します"
              >
                履歴と表示をリセット
              </button>
            </div>
            {toolChanges !== null && (
              <div style={{ marginTop: 8 }}>
                <ChangeDiffCard changes={toolChanges} />
              </div>
            )}
          </div>
          {tab === "教材データ" && (
            <div className="tl-data">
              <div className="tl-row">
                <code>LAB / {tool.toUpperCase()}</code>
                <input
                  aria-label="結果検索"
                  type="search"
                  placeholder="結果を検索"
                  value={filter}
                  onChange={(e) => F(e.target.value)}
                />
                <button
                  aria-label="教材を保存"
                  onClick={() => download(tool, lines)}
                >
                  <Download />
                </button>
              </div>
              {lines.split("\n").map((line, i) =>
                line.toLowerCase().includes(filter.toLowerCase()) && line ? (
                  tool === "wireshark" && mid !== 20 ? (
                    <button
                      className={packet === i ? "tl-active" : ""}
                      key={i}
                      onClick={() => J(i)}
                    >
                      {line}
                    </button>
                  ) : (
                    <pre
                      key={i}
                      className={
                        /拒否|503|失敗|停止|平文|匿名200/.test(line)
                          ? "tl-warn"
                          : ""
                      }
                    >
                      {line}
                    </pre>
                  )
                ) : null,
              )}
              {!lines.toLowerCase().includes(filter.toLowerCase()) && (
                <p>一致する記録はありません</p>
              )}
              {tool === "wireshark" && mid !== 20 && (
                <p>
                  パケット詳細　{lines.split("\n")[packet]}
                  <br />
                  {
                    [
                      "端末が名前解決を要求",
                      "DNSが端末に回答",
                      "端末と広報の接続",
                      "旧宛先への拒否が反復",
                    ][packet]
                  }
                </p>
              )}
            </div>
          )}
          {tab === "処理図" && <Flow key={tool} start={t.flow} />}
          {tab === "報告書" && (
            <>
              <Report
                key={mid}
                mission={m}
                storage={key + ":report:" + mid}
                note={note}
              />
            </>
          )}
          <div className="tl-card">
            <div className="tl-row">
              <Flag />
              <b>{mid === 20 ? "CTF" : "MISSION " + pad(mid)}</b>
              <small>{done ? "達成済み" : m.xp + " XP"}</small>
            </div>
            <h2>{m.title}</h2>
            <p>{m.story}</p>
            {lines !== m.data && (
              <details open>
                <summary>設問資料 ・ {lookup(m.tools[0])?.name}</summary>
                <pre style={{ whiteSpace: "pre-wrap" }}>{m.data}</pre>
              </details>
            )}
            {mid === 19 && (
              <button
                onClick={() => {
                  B("報告書");
                  content.current?.scrollTo({ top: 0 });
                }}
              >
                報告書を作成する
              </button>
            )}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                submit();
              }}
            >
              <label>
                {review ? "復習　" + m.review : m.question}
                <input
                  aria-label="回答"
                  placeholder="回答を入力"
                  value={answer}
                  onChange={(e) => A(e.target.value)}
                />
              </label>
              <div className="tl-row">
                <button
                  className="tl-primary"
                  disabled={busy || !answer.trim()}
                >
                  回答する
                </button>
                {done && (
                  <button
                    type="button"
                    onClick={() => {
                      V(!review);
                      A("");
                      D("");
                    }}
                  >
                    {review ? "本問へ" : "復習する"}
                  </button>
                )}
                {mid < missions.length && (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => choose(missions[mid])}
                  >
                    次の課題
                    <ArrowRight />
                  </button>
                )}
              </div>
            </form>
            <div
              role="status"
              className={feedback.startsWith("正解") ? "tl-on" : "tl-warn"}
            >
              {feedback}
            </div>
          </div>
          <h4>仮想ラボと連携</h4>
          <a href="/labs?campaign=1">
            <Flag />
            長編調査 ・ 霧の群島（全4章）
          </a>
          <a href="/labs?stories=1">
            <Flag />
            分岐調査 ・ 自分で調査方針を決める
          </a>
          {field
            .filter((f) => f.tools.split(" ").includes(tool))
            .map((f) => (
              <a key={f.room} href={"/labs?room=" + f.room}>
                <Terminal />
                実践 {f.room}　{f.title} <ArrowRight />
              </a>
            ))}
          <h4>関連ミッション</h4>
          {related.map((x) => (
            <button className="tl-related" key={x.id} onClick={() => choose(x)}>
              {pad(x.id)}　{x.title}
            </button>
          ))}
        </section>
        {grip(1)}
        <section hidden={fold[2]} className="tl-right">
          <h3>学習ガイド</h3>
          <h4>診断の目的</h4>
          <p>
            許可された範囲で対策の有効性を確かめ、改善につなげます。範囲合意 →
            記録の確認 → 影響評価 → 報告 → 再確認。
          </p>
          <h4>前提知識・用語</h4>
          <p>{t.term}</p>
          <h4>出力の読み方</h4>
          <p>{t.read}</p>
          <h4>注意点</h4>
          <p>{t.caution}</p>
          <h4>防御方法</h4>
          <p>{t.defense}</p>
          <details open>
            <summary>コマンドとオプション</summary>
            <code>{tool} --detail --speed 2</code>
            <p>
              名前の後に動作を指定し、必要なら値を続けます。教材独自の形式です。
            </p>
            <p>
              案内　--help / --version / --terms
              <br />
              資料　--sample / --find 語句
              <br />
              再生　--detail / --speed 1・2・4
              <br />
              管理　--save / --reset
              <br />
              移動　--mission
            </p>
          </details>
          <button onClick={() => B("処理図")}>処理フローを表示</button>
          <h4>学習メモ ・ 自動保存</h4>
          <textarea
            aria-label="学習メモ"
            rows={4}
            value={note}
            onChange={(e) => {
              N(e.target.value);
              localStorage.setItem(key + ":note:" + tool, e.target.value);
            }}
          />
        </section>
      </div>
    </div>
  );
}
