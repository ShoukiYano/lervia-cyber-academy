"use client";
import dynamic from "next/dynamic";
import { useState, useEffect } from "react";
import { get, set } from "idb-keyval";
import { createClient } from "@supabase/supabase-js";
import {
  LayoutDashboard,
  Monitor,
  Route,
  Target,
  Flag,
  Terminal,
  BookOpen,
  Shield,
  GitBranch,
  Award,
  Trophy,
  History,
  Settings,
  User,
  ArrowRight,
  RotateCcw,
  ChartColumn,
  Flame,
  Bell,
  Book,
  CheckCircle,
  LogOut,
} from "lucide-react";
import { Landing, Brand, Wall } from "./home";
import { Skills } from "./skills";
const Library = dynamic(() => import("./admin").then((m) => m.Library), {
  ssr: false,
});
import { Lab } from "./lab";
import { all, chapters, xp } from "../lib/course";
import { commands } from "../lib/shell";
const url = process.env.NEXT_PUBLIC_SUPABASE_URL,
  key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
  db = url && key ? createClient(url, key) : null;
const pages =
  "ダッシュボード 仮想デスクトップ 学習ロードマップ ミッション CTF 自由練習 コマンド図鑑 ツール図鑑 スキルツリー 実績 ランキング 学習履歴 設定 復習 レポート 用語集 プロフィール 補足教材".split(
    " ",
  );
const icons = [
  LayoutDashboard,
  Monitor,
  Route,
  Target,
  Flag,
  Terminal,
  BookOpen,
  Shield,
  GitBranch,
  Award,
  Trophy,
  History,
  Settings,
  RotateCcw,
  ChartColumn,
  Book,
  User,
  BookOpen,
];
type RecordItem = {
  id: number;
  time: number;
  h: number;
  count: number;
  seconds: number;
};
import { toolkit } from "../lib/toolkit";
const tools = `Wireshark パケットの流れを読む TCP再送3件 回線の混雑を確認
Burp_Suite HTTP要求と応答を比較 404 リンク先を確認
OWASP_ZAP Web設定を点検 ヘッダー不足 配信設定を再確認
Nmap 資産台帳の読み方を学ぶ 端末7台 登録台数と比較
tcpdump 通信記録を読む DNS応答なし 名前解決を点検
Wazuh 端末の通知を集約 設定変更1件 変更申請を確認
Ghidra プログラムの構造を読む 関数12個 処理の役割を分類
Autopsy ディスク資料を整理 削除記録 時系列を確認
Volatility メモリ記録を調査 プロセス8件 正常時と比較
Velociraptor 端末情報を整理 バージョン不一致 更新状況を確認
Suricata 通信の警告を読む 警告2件 通信先を確認
Zeek 通信履歴を分析 DNS記録30件 通常時と比較
YARA ファイルの特徴を分類 一致1件 誤検知を確認
CyberChef データ表現を変換 Base64 文字列へ復元
Lynis OS設定を点検 更新候補あり 適用計画を作成`.split("\n");
const terms = [
  "Linux OSの一種",
  "シェル 入力したコマンドを解釈するプログラム",
  "パス ファイルの場所を表す文字列",
  "標準出力 処理結果の通常の出力先",
  "DNS 名前とIPアドレスを対応させる仕組み",
  "ログ 動作や操作の記録",
  "権限 読み書きや実行を許可する範囲",
  "インシデント 情報の安全を脅かす出来事",
  "フォレンジック 記録を保全して事実を検証する作業",
];

const Studio = dynamic(() => import("./studio").then((m) => m.Studio), {
  ssr: false,
});
import { Archive, settings } from "./cloud";
import { Quiz } from "./quiz";
import { isCTF, missions, missionNumber } from "../lib/course";
import { guide } from "../lib/manual";
const Mastery = dynamic(() => import("./graphs").then((m) => m.Mastery), {
  ssr: false,
});
import { Activity, readStats, useStats } from "./activity";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
export default function Page() {
  const [client] = useState(() => new QueryClient());
  return (
    <QueryClientProvider client={client}>
      <Academy />
    </QueryClientProvider>
  );
}
function PracticeTools() {
  const [open, O] = useState(false);
  return (
    <details className="card my-4" onToggle={(e) => O(e.currentTarget.open)}>
      <summary>自作ミッションを試す</summary>
      {open && <Studio />}
    </details>
  );
}
function Academy() {
  const stats = useStats.getState();
  const [v2XP, setV2XP] = useState(0);
  const [labHistory, updateLabHistory] = useState<
    import("./labs/client").LabEntry[]
  >([]);
  const [labXP, updateLabXP] = useState(0);
  const [loaded, ready] = useState(false);
  const [admin, J] = useState(false);
  const [page, P] = useState(-1),
    [modal, M] = useState(""),
    [msg, E] = useState(""),
    [user, U] = useState("guest"),
    [token, K] = useState(""),
    [history, H] = useState<RecordItem[]>([]),
    [q, Q] = useState(""),
    [theme, T] = useState("#268bff"),
    [name, N] = useState("student"),
    [rank, R] = useState<{ owner: string; total: number }[]>([]);
  function go(i: number) {
    Q("");
    P(i);
    M("");
    E("");
    window.scrollTo(0, 0);
    if (i >= 100) localStorage.setItem(user + "last", String(i));
  }
  async function load(id: string, t = "") {
    ready(false);
    const h = (await get(id + "history")) || [];
    await readStats(id);
    const v2 = await get("academy-v2:" + id);
    setV2XP(v2?.earned ?? 0);
    if (t && db) {
      try {
        const { api } = await import("./labs/client");
        const current = await api<{ earned: number }>({}, id, "/api/v2");
        setV2XP(current.earned);
      } catch {
        E("V2のXPはキャッシュを使用しています");
      }
    }
    updateLabHistory((await get("vl:history:" + id)) || []);
    const scores: Record<number, { earned: number }> =
      (await get("vl:scores:" + id)) || {};
    updateLabXP(Object.values(scores).reduce((sum, a) => sum + a.earned, 0));
    U(id);
    K(t);
    N(localStorage.getItem(id + "name") || "student");
    T(localStorage.getItem(id + "theme") || "#268bff");
    J(false);
    if (t && db) {
      try {
        const { scores } = await (await import("./labs/client")).catalog(id);
        updateLabXP(
          Object.values(scores).reduce((sum, a) => sum + a.earned, 0),
        );
      } catch {
        updateLabXP(0);
      }
      const remote = await db
        .from("progress")
        .select("data")
        .eq("owner", id)
        .maybeSingle();
      const cloud = settings.safeParse(remote.data?.data);
      if (cloud.success) {
        N(cloud.data.name);
        T(cloud.data.theme);
      }
      const profile = await db
        .from("profiles")
        .select("role")
        .eq("id", id)
        .single();
      J(profile.data?.role === "admin");
      const { data, error } = await db
        .from("awards")
        .select("*")
        .eq("owner", id)
        .order("created_at", { ascending: false });
      if (error || remote.error) {
        E((error || remote.error)!.message);
        return;
      }
      const valid = new Set(
        (data || []).filter((a) => all[a.lesson]).map((a) => a.lesson),
      );
      const past = [
        ...new Map(
          [...h, ...(cloud.data?.history || [])]
            .filter((a) => valid.has(a.id))
            .map((a) => [a.time, a]),
        ).values(),
      ] as RecordItem[];
      H(
        [
          ...past,
          ...(data || [])
            .filter(
              (a) =>
                valid.has(a.lesson) && !past.some((p) => p.id === a.lesson),
            )
            .map((a) => ({
              id: a.lesson,
              time: Date.parse(a.created_at),
              count: 0,
              h: 0,
              seconds: 0,
            })),
        ].sort((a, b) => b.time - a.time),
      );
    } else H(h);
    const section = Number(new URLSearchParams(location.search).get("section"));
    go([1, 5, 6, 8, 9, 10, 11, 12, 15].includes(section) ? section : 0);
    ready(true);
    if (
      !h.length &&
      !t &&
      !Object.values(scores).some((a) => a.earned > 0) &&
      new URLSearchParams(location.search).get("from") !== "labs"
    )
      M("ようこそ");
  }
  useEffect(() => {
    if (!db || !token || !loaded || user === "guest") return;
    const client = db,
      timer = setTimeout(async () => {
        const { error } = await client.from("progress").upsert({
          owner: user,
          data: { name, theme, history: history.slice(0, 500) },
          updated_at: new Date().toISOString(),
        });
        if (error) E(error.message);
      }, 600);
    return () => clearTimeout(timer);
  }, [loaded, token, user, history, name, theme]);
  useEffect(() => {
    if (
      new URLSearchParams(location.search).get("from") === "labs" &&
      (!db || sessionStorage.getItem("vl:user") === "guest")
    )
      load("guest");
    if (!db) return;
    const { data } = db.auth.onAuthStateChange((event, s) => {
      if (event === "SIGNED_OUT") {
        K("");
        J(false);
        go(-1);
      } else if (event === "PASSWORD_RECOVERY") M("新しいパスワード");
      else if (s && event === "TOKEN_REFRESHED") K(s.access_token);
      else if (s) setTimeout(() => load(s.user.id, s.access_token), 0);
    });
    return () => data.subscription.unsubscribe();
  }, []);
  useEffect(() => {
    if (page === 10 && db)
      db.from("ranking")
        .select("*")
        .order("total", { ascending: false })
        .limit(50)
        .then(({ data, error }) => (error ? E(error.message) : R(data || [])));
  }, [page]);
  const ids = [...new Set(history.map((a) => a.id))],
    total = v2XP + labXP + ids.reduce((s, i) => s + xp(i), 0),
    lvl = Math.min(100, 1 + Math.floor(total / 120)),
    count = Math.max(
      stats.commands,
      history.reduce((s, a) => s + a.count, 0),
    );
  const done = ids.filter((i) => !isCTF(i)).length,
    next = all.findIndex((_, i) => !ids.includes(i)),
    today = new Date(),
    week = Array.from({ length: 7 }, (_, i) => {
      const d = new Date();
      d.setDate(d.getDate() - i);
      return history
        .filter((a) => new Date(a.time).toDateString() === d.toDateString())
        .reduce((s, a) => s + a.seconds, 0);
    });
  let streak = 0;
  const days = new Set(
    [...labHistory, ...history].map((a) => new Date(a.time).toDateString()),
  );
  for (
    const day = new Date();
    days.has(day.toDateString());
    day.setDate(day.getDate() - 1)
  )
    streak++;
  function award(id: number, h: number, count: number, seconds: number) {
    const entries = [{ id, time: Date.now(), h, count, seconds }, ...history];
    H(entries);
    set(user + "history", entries);
    return ids.includes(id) ? 0 : xp(id);
  }
  const row = (i: number) => (
    <button className="rowcard" key={i} onClick={() => go(100 + i)}>
      <code>
        {isCTF(i) ? "CTF" : "M"}
        {String(isCTF(i) ? i - 29 : missionNumber(i)).padStart(3, "0")}
      </code>
      {all[i].title}
      <small className="push">{xp(i)} XP</small>
      {ids.includes(i) ? <CheckCircle color="#39ff88" /> : <ArrowRight />}
    </button>
  );
  const list = all
      .map((m, i) => ({ m, i }))
      .filter(({ m }) => m.title.includes(q)),
    weak = [
      ...new Set([
        ...Object.keys(stats.failed).map(Number),
        ...history.filter((a) => a.h).map((a) => a.id),
      ]),
    ].filter((id) => !history.some((a) => a.id === id && !a.h));
  const chart = (
    <article>
      <h3>直近7日間の学習時間</h3>
      <div className="row" style={{ height: 140, alignItems: "end" }}>
        {[...week].reverse().map((x, i) => (
          <div style={{ flex: 1, textAlign: "center" }} key={i}>
            <small>{x}s</small>
            <div
              style={{
                height: 3 + (x * 85) / Math.max(...week, 1),
                background: theme,
              }}
            />
            {"日月火水木金土"[(today.getDay() + 1 + i) % 7]}
          </div>
        ))}
      </div>
      <small>クリアした試行を集計</small>
    </article>
  );
  const achievements = [
    "初めてのコマンド",
    "初めてのFLAG",
    "コマンド100回",
    "コマンド1000回",
    "Linux基礎修了",
    "ヒントなしクリア",
    "7日連続学習",
    "30日連続学習",
    "全基礎ミッション達成",
  ].filter(
    (_, i) =>
      [
        count,
        ids.some(isCTF),
        count >= 100,
        count >= 1000,
        [1, 2, 3, 4, 5].every((x) => ids.includes(x)),
        history.some((x) => !x.h),
        streak >= 7,
        streak >= 30,
        done === missions.length,
      ][i],
  );
  const lab = page === 1 || page === 5 || page >= 100;
  const auth = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!db) return E("Supabase 未設定です。ゲスト体験をご利用ください。");
    const f = new FormData(e.currentTarget),
      email = String(f.get("email")),
      password = String(f.get("password"));
    const { error } =
      modal === "ログイン"
        ? await db.auth.signInWithPassword({ email, password })
        : modal === "新規登録"
          ? await db.auth.signUp({ email, password })
          : modal === "新しいパスワード"
            ? await db.auth.updateUser({ password })
            : await db.auth.resetPasswordForEmail(email, {
                redirectTo: location.origin,
              });
    E(error?.message || "受付完了。メールをご確認ください。");
  };
  return (
    <div style={{ "--blue": theme } as React.CSSProperties}>
      {page < 0 ? (
        <Landing go={() => load("guest")} auth={M} />
      ) : (
        <>
          <header>
            <Brand click={() => go(0)} />
            {lab && (
              <button aria-label="ホーム" onClick={() => go(0)}>
                <LayoutDashboard />
                <span className="hide">ホーム</span>
              </button>
            )}
            <div className="push" />
            <code>
              Lv.{lvl}{" "}
              <span className="hide">
                {
                  [
                    "Beginner",
                    "Linux Trainee",
                    "Terminal Operator",
                    "System Explorer",
                    "Network Analyst",
                    "Security Analyst",
                    "Incident Responder",
                    "Forensic Specialist",
                    "Cyber Expert",
                    "Cyber Master",
                    "Lervia Legend",
                  ][Math.floor(lvl / 10)]
                }
              </span>
            </code>
            <div className="hide">
              <small>{total} XP</small>
              <br />
              <progress max="120" value={lvl === 100 ? 120 : total % 120} />
            </div>
            <span className="hide">
              <Flame size={16} /> {streak} 日
            </span>
            <button onClick={() => M("通知")}>
              <Bell />
            </button>
            <button onClick={() => go(16)}>
              <User />
              <span className="hide">{name}</span>
            </button>
          </header>
          {lab ? (
            <Lab
              key={page}
              id={page >= 100 ? page - 100 : -1}
              desk={page === 1}
              user={user}
              go={go}
              award={award}
              token={token}
            />
          ) : (
            <div className="shell">
              <aside>
                <button
                  className="active"
                  onClick={() => location.assign("/v2")}
                >
                  Academy V2 ↗
                </button>
                <button
                  className="active"
                  onClick={() => location.assign("/labs")}
                >
                  <Monitor />
                  仮想ラボ
                </button>
                <button
                  className="ghost"
                  onClick={() => location.assign("/tools")}
                >
                  Tools Lab
                </button>
                {pages.map((a, i) => {
                  if (i === 17 && !token) return null;
                  const Icon = icons[i];
                  return (
                    <button
                      className={page === i ? "active" : "ghost"}
                      key={i}
                      onClick={() => go(i)}
                    >
                      <Icon />
                      {a}
                    </button>
                  );
                })}
                <button
                  onClick={async () => {
                    if (token) await db?.auth.signOut();
                    K("");
                    go(-1);
                  }}
                >
                  <LogOut />
                  ログアウト
                </button>
              </aside>
              <main>
                <div className="tag">
                  ACADEMY / {user === "guest" ? "GUEST" : "STUDENT"}
                </div>
                <h2>{pages[page]}</h2>
                {msg && <p>{msg}</p>}
                {page === 0 && (
                  <>
                    <button
                      className="rowcard"
                      style={{ borderColor: "#426c65", background: "#132938" }}
                      onClick={() => location.assign("/labs")}
                    >
                      <Monitor color="#a3e635" />
                      <b>Virtual Cyber Lab</b>
                      <span className="hide">
                        2台の仮想マシンで学ぶ実践ルーム
                      </span>
                      <code className="push">{labXP} XP</code>
                      <ArrowRight />
                    </button>
                    <article className="hero">
                      <Wall />
                      <div style={{ position: "relative" }}>
                        <code>CONTINUE LEARNING</code>
                        <h2>
                          {
                            all[
                              Number(
                                localStorage.getItem(user + "last") || 100,
                              ) - 100
                            ]?.title
                          }
                        </h2>
                        <button
                          className="primary"
                          onClick={() =>
                            go(
                              Number(
                                localStorage.getItem(user + "last") || 100,
                              ),
                            )
                          }
                        >
                          学習を再開 <ArrowRight />
                        </button>
                      </div>
                    </article>
                    <h3>おすすめミッション</h3>
                    {next >= 0 && row(next)}
                    <h3>デイリーミッション</h3>
                    {row(today.getDate() % 30)}
                  </>
                )}
                {[0, 14].includes(page) && (
                  <Activity
                    history={[...history, ...labHistory].sort(
                      (a, b) => b.time - a.time,
                    )}
                    go={go}
                  />
                )}
                {[0, 14, 16].includes(page) && (
                  <div className="grid">
                    <article>
                      <h3>学習進捗</h3>
                      <strong>
                        {done} / {missions.length} Missions
                      </strong>
                      <progress max={missions.length} value={done} />
                      <p>CTF　{ids.length - done} / 10</p>
                      <progress max="10" value={ids.length - done} />
                    </article>
                    {chart}
                    <article>
                      <h3>最近の実績</h3>
                      {achievements.slice(-3).join(" ・ ") ||
                        "最初の任務に挑戦しましょう"}
                      <p>復習候補　{weak.length} 件</p>
                      <button onClick={() => go(13)}>復習へ</button>
                    </article>
                  </div>
                )}
                {[3, 4, 6, 7, 15].includes(page) && (
                  <input
                    placeholder="キーワード検索"
                    value={q}
                    onChange={(e) => Q(e.target.value)}
                  />
                )}
                {[3, 4, 7].includes(page) && (
                  <button
                    onClick={() =>
                      location.assign(
                        page === 4 ? "/tools?mission=20" : "/tools",
                      )
                    }
                  >
                    {page === 4
                      ? "総合セキュリティ調査CTF"
                      : "Kali Linux Tools Lab"}
                  </button>
                )}
                {page === 3 && <PracticeTools />}
                {[3, 4].includes(page) &&
                  list
                    .filter(({ i }) => (page === 3 ? !isCTF(i) : isCTF(i)))
                    .map(({ i }) => row(i))}
                {page === 14 && (
                  <Mastery
                    data={chapters.map((_, i) => {
                      const lessons = all.flatMap((m, j) =>
                        m.chapter === i ? [j] : [],
                      );
                      return {
                        name: "CH" + i,
                        value: Math.round(
                          (100 *
                            lessons.filter((j) => ids.includes(j)).length) /
                            (lessons.length || 1),
                        ),
                      };
                    })}
                  />
                )}
                {page === 8 && <Skills ids={ids} go={go} />}
                {[2, 14].includes(page) &&
                  chapters.map((c, i) => {
                    const ms = list.filter(({ m }) => m.chapter === i);
                    return (
                      <article key={c}>
                        <code>CH {String(i).padStart(2, "0")}</code>
                        <h3>{c}</h3>
                        {ms.length ? (
                          <>
                            <progress
                              max={ms.length}
                              value={ms.filter((a) => ids.includes(a.i)).length}
                            />
                            {ms.map((a) => row(a.i))}
                          </>
                        ) : (
                          "教材準備中"
                        )}
                      </article>
                    );
                  })}
                {[6, 7, 15].includes(page) &&
                  (page === 6
                    ? Object.entries(commands).map((a) => a.join(" "))
                    : page === 7
                      ? [
                          ...tools,
                          ...toolkit
                            .filter(
                              (t) =>
                                !tools.some((row) =>
                                  row.startsWith(
                                    t.name.replaceAll(" ", "_") + " ",
                                  ),
                                ),
                            )
                            .map(
                              (t) =>
                                t.name.replaceAll(" ", "_") + " " + t.about,
                            ),
                        ]
                      : terms
                  )
                    .filter((a) => a.toLowerCase().includes(q.toLowerCase()))
                    .map((x) => {
                      const [a, b, c, d] = x.split(" ");
                      return (
                        <article key={a}>
                          <strong>{a}</strong>　{b}
                          {page === 7 &&
                            toolkit
                              .filter((t) => t.name.replaceAll(" ", "_") === a)
                              .map((t) => (
                                <button
                                  key={t.id}
                                  onClick={() =>
                                    location.assign("/tools?tool=" + t.id)
                                  }
                                >
                                  教材を開く
                                </button>
                              ))}
                          {page === 6 && (
                            <details>
                              <summary>{guide(a).category} ・ 使い方</summary>
                              <pre>{guide(a).example}</pre>
                              <p>{guide(a).read}</p>関連　{guide(a).related}
                            </details>
                          )}
                          {c && <Quiz title={a} fact={c} action={d} />}
                          {all
                            .filter(
                              (m) =>
                                m.example.startsWith(a + " ") ||
                                m.example === a,
                            )
                            .map((m) => (
                              <pre key={m.title}>{m.example}</pre>
                            ))}
                        </article>
                      );
                    })}
                {page === 17 && db && token && (
                  <Library admin={admin} db={db} />
                )}
                {page === 9 && (
                  <div className="grid">
                    {achievements.map((a) => (
                      <article key={a}>
                        <Award /> {a}
                      </article>
                    ))}
                    {!achievements.length &&
                      "ミッションをクリアして実績を解除しよう"}
                  </div>
                )}
                {page === 10 &&
                  (token
                    ? rank.map((a, i) => (
                        <article key={i}>
                          {i + 1} 位　{a.owner.slice(0, 6)}　{a.total} XP
                        </article>
                      ))
                    : "オンラインランキングはログイン後に利用できます。")}
                {page === 11 && labHistory.length > 0 && (
                  <article>
                    <h3>Virtual Cyber Lab</h3>
                    <div style={{ maxHeight: 360, overflow: "auto" }}>
                      {labHistory.map((a) => (
                        <button
                          key={a.time}
                          className="rowcard"
                          onClick={() =>
                            a.id === 91 && a.mission !== undefined
                              ? P(100 + a.mission)
                              : location.assign(
                                  a.id === 91
                                    ? a.room
                                      ? "/labs?room=" + a.room
                                      : "/tools?mission=" + a.task
                                    : a.id === 90
                                      ? "/tools?mission=" + a.task
                                      : "/labs?room=" + a.id,
                                )
                          }
                        >
                          {a.title}
                          {a.id !== 91 && "　Task " + a.task}
                          <small className="push">
                            {new Date(a.time).toLocaleString()}
                          </small>
                        </button>
                      ))}
                    </div>
                  </article>
                )}
                {page === 11 &&
                  (history.length
                    ? history.map((a, i) => (
                        <article key={i}>
                          {new Date(a.time).toLocaleString()} ・ ヒント {a.h} 回
                          ・ {a.count} コマンド{row(a.id)}
                        </article>
                      ))
                    : labHistory.length
                      ? null
                      : "クリア履歴はありません")}
                {page === 13 &&
                  (weak.length
                    ? weak.map(row)
                    : "ヒントを使ってクリアした課題がここに表示されます。")}
                {page === 12 && token && db && (
                  <Archive
                    db={db}
                    user={user}
                    value={{ name, theme, history: history.slice(0, 500) }}
                    restore={(s) => {
                      N(s.name);
                      T(s.theme);
                    }}
                  />
                )}
                {[12, 16].includes(page) && (
                  <article>
                    <h3>表示名</h3>
                    <input
                      value={name}
                      onChange={(e) => {
                        N(e.target.value.slice(0, 50));
                        localStorage.setItem(user + "name", e.target.value);
                      }}
                    />
                    <h3>テーマ</h3>
                    <select
                      value={theme}
                      onChange={(e) => {
                        T(e.target.value);
                        localStorage.setItem(user + "theme", e.target.value);
                      }}
                    >
                      {[
                        "Cyber Blue",
                        "Neon Red",
                        "Toxic Green",
                        "Deep Purple",
                        "Midnight Black",
                      ].map((x, i) => (
                        <option
                          key={x}
                          value={
                            [
                              "#268bff",
                              "#de3155",
                              "#098554",
                              "#864bd9",
                              "#19202c",
                            ][i]
                          }
                        >
                          {x}
                        </option>
                      ))}
                    </select>
                  </article>
                )}
              </main>
            </div>
          )}
        </>
      )}
      {modal && (
        <dialog
          ref={(d) => {
            if (d && !d.open) d.showModal();
          }}
          onCancel={() => M("")}
        >
          <button
            className="push"
            onClick={() => {
              M("");
              E("");
            }}
          >
            ×
          </button>
          <h2>{modal}</h2>
          {modal === "ようこそ" ? (
            <>
              <p>
                端末で Tab を押して薄い文字を補完し、Enter
                で実行します。右側で処理の流れを確認しましょう。
              </p>
              <div className="row">
                <button onClick={() => M("")}>一覧へ</button>
                <button className="primary" onClick={() => go(100)}>
                  最初の任務へ
                </button>
              </div>
            </>
          ) : modal === "通知" ? (
            <p>{achievements.join(" ・ ") || "新しい通知はありません"}</p>
          ) : (
            <form onSubmit={auth}>
              {modal !== "新しいパスワード" && (
                <input
                  name="email"
                  type="email"
                  required
                  placeholder="メールアドレス"
                />
              )}
              {modal !== "パスワード再設定" && (
                <input
                  name="password"
                  type="password"
                  required
                  minLength={8}
                  placeholder="パスワード（8文字以上）"
                />
              )}
              <button className="primary">{modal}</button>
              <p>{msg}</p>
              <button type="button" onClick={() => M("パスワード再設定")}>
                パスワード再設定
              </button>
              <button type="button" onClick={() => load("guest")}>
                ゲスト体験
              </button>
            </form>
          )}
        </dialog>
      )}
    </div>
  );
}
