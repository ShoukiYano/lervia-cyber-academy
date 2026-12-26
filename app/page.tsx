"use client";
import { Trial } from "./trial";
import dynamic from "next/dynamic";
import { useState, useEffect, useRef } from "react";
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
  Eye,
  EyeOff,
  Menu,
  X,
} from "lucide-react";
import { AccountSecurity } from "./account-security";
import {
  DISPLAY_NAME_MAX,
  evaluatePassword,
  mapAuthError,
  PASSWORD_MAX,
  PASSWORD_MIN,
  sanitizeDisplayName,
  validateEmail,
  validatePassword,
} from "../lib/auth-validation";
import {
  clearActivity,
  isIdleExpired,
  readLastActivity,
  touchActivity,
} from "../lib/idle-timeout";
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
import { ctfNumber, isCTF, missions, missionNumber } from "../lib/course";
import { guide } from "../lib/manual";
const Mastery = dynamic(() => import("./graphs").then((m) => m.Mastery), {
  ssr: false,
});
import { Activity, readStats, resetStats, useStats } from "./activity";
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
function displayName(value: unknown) {
  return sanitizeDisplayName(value);
}

function Academy() {
  const stats = useStats.getState();
  const [v2XP, setV2XP] = useState(0);
  const [labHistory, updateLabHistory] = useState<
    import("./labs/client").LabEntry[]
  >([]);
  const [labXP, updateLabXP] = useState(0);
  const [loaded, ready] = useState(false);
  const [authChecking, setAuthChecking] = useState(Boolean(db));
  const loadedUserRef = useRef("");
  const [admin, J] = useState(false);
  const [userEmail, setUserEmail] = useState("");
  const [authBusy, setAuthBusy] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [pwDraft, setPwDraft] = useState("");
  const [requestSubmitted, setRequestSubmitted] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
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
  function openModal(nextModal: string) {
    M(nextModal);
    E("");
    setPwDraft("");
    setShowPassword(false);
    setRequestSubmitted(false);
  }
  function clearUserState() {
    loadedUserRef.current = "";
    K("");
    J(false);
    U("guest");
    setUserEmail("");
    H([]);
    updateLabHistory([]);
    updateLabXP(0);
    setV2XP(0);
    N("student");
    T("#268bff");
    resetStats();
    clearActivity();
    try {
      sessionStorage.removeItem("academy:sid");
    } catch {
      // Ignore storage access errors
    }
    go(-1);
  }
  function go(i: number) {
    Q("");
    P(i);
    M("");
    E("");
    setMenuOpen(false);
    window.scrollTo(0, 0);
    if (i >= 100) localStorage.setItem(user + "last", String(i));
  }
  async function load(id: string, t: string, registeredName: unknown) {
    ready(false);
    const [hRaw, , v2, labHistRaw, localScoresRaw] = await Promise.all([
      get(id + "history"),
      readStats(id),
      get("academy-v2:" + id),
      get("vl:history:" + id),
      get("vl:scores:" + id),
    ]);
    const h = hRaw || [];
    setV2XP(v2?.earned ?? 0);
    updateLabHistory(labHistRaw || []);
    const localScores: Record<number, { earned: number }> = localScoresRaw || {};
    updateLabXP(
      Object.values(localScores).reduce((sum, a) => sum + a.earned, 0),
    );
    U(id);
    K(t);
    const initialName =
      displayName(localStorage.getItem(id + "name")) ||
      displayName(registeredName) ||
      "student";
    N(initialName);
    T(localStorage.getItem(id + "theme") || "#268bff");
    J(false);
    if (t && db) {
      const sid = (() => {
        try {
          return sessionStorage.getItem("academy:sid") || undefined;
        } catch {
          return undefined;
        }
      })();
      const [
        v2Result,
        sessionResult,
        catalogResult,
        remote,
        profile,
        awardsRes,
      ] = await Promise.all([
        import("./labs/client")
          .then(({ api }) => api<{ earned: number }>({}, id, "/api/v2"))
          .catch(() => null),
        fetch("/api/session", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: "Bearer " + t,
          },
          body: JSON.stringify(sid ? { sessionId: sid } : {}),
        })
          .then(async (r) => ({
            status: r.status,
            json: await r.json().catch(() => ({})),
          }))
          .catch(() => null),
        import("./labs/client")
          .then((m) => m.catalog(id))
          .catch(() => null),
        db.from("progress").select("data").eq("owner", id).maybeSingle(),
        db.from("profiles").select("role").eq("id", id).single(),
        db
          .from("awards")
          .select("*")
          .eq("owner", id)
          .order("created_at", { ascending: false }),
      ]);

      if (sessionResult?.status === 401 && sessionResult.json?.revoked) {
        await db.auth.signOut().catch(() => null);
        clearUserState();
        setAuthChecking(false);
        return;
      }
      if (sessionResult?.json?.sessionId) {
        try {
          sessionStorage.setItem("academy:sid", sessionResult.json.sessionId);
        } catch {
          // ignore
        }
      }
      if (v2Result) setV2XP(v2Result.earned);
      else E("V2のXPはキャッシュを使用しています");

      if (catalogResult) {
        updateLabXP(
          Object.values(catalogResult.scores).reduce(
            (sum, a) => sum + a.earned,
            0,
          ),
        );
      } else {
        updateLabXP(0);
      }

      const cloud = settings.safeParse(remote.data?.data);
      if (cloud.success) {
        N(displayName(cloud.data.name) || initialName);
        T(cloud.data.theme);
      }
      J(profile.data?.role === "admin");
      const { data, error } = awardsRes;
      if (error || remote.error) {
        E((error || remote.error)!.message);
        setAuthChecking(false);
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
    setAuthChecking(false);
    ready(true);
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
    const authParam = new URLSearchParams(location.search).get("auth");
    if (authParam === "register") {
      M("新規登録");
      window.history.replaceState(null, "", "/");
    } else if (authParam === "idle") {
      M("ログイン");
      E("1時間以上操作がなかったため、安全のため自動ログアウトしました。");
      window.history.replaceState(null, "", "/");
    }
    if (!db) {
      setAuthChecking(false);
      return;
    }
    const { data } = db.auth.onAuthStateChange((event, s) => {
      if (event === "SIGNED_OUT" || !s || s.user.is_anonymous) {
        if (event === "SIGNED_OUT" || s?.user.is_anonymous) clearUserState();
        setAuthChecking(false);
      } else if (event === "PASSWORD_RECOVERY") {
        setAuthChecking(false);
        openModal("新しいパスワード");
      } else if (event === "TOKEN_REFRESHED") {
        K(s.access_token);
      } else {
        if (event === "INITIAL_SESSION" && isIdleExpired(readLastActivity())) {
          setTimeout(async () => {
            await db.auth.signOut().catch(() => null);
            clearUserState();
            setAuthChecking(false);
            M("ログイン");
            E("1時間以上操作がなかったため、安全のため自動ログアウトしました。");
          }, 0);
          return;
        }
        touchActivity();
        if (loadedUserRef.current === s.user.id) {
          K(s.access_token);
          setUserEmail(s.user.email || "");
          setAuthChecking(false);
          return;
        }
        loadedUserRef.current = s.user.id;
        setTimeout(() => {
          setUserEmail(s.user.email || "");
          load(s.user.id, s.access_token, s.user.user_metadata?.display_name);
        }, 0);
      }
    });
    return () => data.subscription.unsubscribe();
  }, []);
  useEffect(() => {
    if (!token || !db) return;
    let lastTouch = Date.now();
    touchActivity(lastTouch);
    const onActivity = () => {
      const now = Date.now();
      if (now - lastTouch > 15_000) {
        lastTouch = now;
        touchActivity(now);
      }
    };
    const events = ["pointerdown", "keydown", "scroll", "touchstart"] as const;
    for (const ev of events) {
      window.addEventListener(ev, onActivity, { passive: true });
    }
    const timer = setInterval(async () => {
      if (isIdleExpired(readLastActivity())) {
        await db.auth.signOut().catch(() => null);
        clearUserState();
        M("ログイン");
        E("1時間以上操作がなかったため、安全のため自動ログアウトしました。");
      }
    }, 30_000);
    return () => {
      clearInterval(timer);
      for (const ev of events) window.removeEventListener(ev, onActivity);
    };
  }, [token]);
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
        {String(isCTF(i) ? ctfNumber(i) : missionNumber(i)).padStart(3, "0")}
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
  const strength = evaluatePassword(pwDraft);
  const auth = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (authBusy) return;
    const formEl = e.currentTarget;
    const f = new FormData(formEl);
    const nickname = displayName(f.get("display_name"));
    const email = String(f.get("email") || "").trim().toLowerCase();
    const password = String(f.get("password") || "");
    const passwordConfirm = String(f.get("password_confirm") || "");
    const note = String(f.get("request_note") || "").trim();
    const agreed = f.get("terms") === "on";

    if (modal === "新規登録") {
      if (!nickname)
        return E(
          "表示名を1〜50文字で入力してください。空白だけの名前は使えません。",
        );
      const emailErr = validateEmail(email);
      if (emailErr) return E(emailErr);
      const pwErr = validatePassword(password, passwordConfirm);
      if (pwErr) return E(pwErr);
      if (!agreed)
        return E("利用規約とプライバシーポリシーに同意してください。");
    } else if (modal === "ログイン") {
      const emailErr = validateEmail(email);
      if (emailErr) return E(emailErr);
      if (!password) return E("パスワードを入力してください。");
    } else if (modal === "新しいパスワード") {
      const pwErr = validatePassword(password, passwordConfirm);
      if (pwErr) return E(pwErr);
    } else if (modal === "パスワード再設定") {
      const emailErr = validateEmail(email);
      if (emailErr) return E(emailErr);
    }

    if (!db && modal !== "新規登録")
      return E("Supabase 未設定です。ゲスト体験をご利用ください。");
    setAuthBusy(true);
    E("");
    try {
      if (modal === "ログイン") {
        const { error } = await db!.auth.signInWithPassword({ email, password });
        if (error) E(mapAuthError("login", error));
      } else if (modal === "新規登録") {
        const res = await fetch("/api/register", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            displayName: nickname,
            email,
            password,
            passwordConfirm,
            note,
            terms: agreed,
          }),
        });
        const json = await res.json().catch(() => ({}));
        if (!res.ok) {
          E(json.message || "登録申請を送信できませんでした。");
        } else {
          formEl.reset();
          setPwDraft("");
          setRequestSubmitted(true);
          E(
            json.message ||
              "新規登録の申請を受け付けました。管理者が承認するとログインできるようになります。",
          );
        }
      } else if (modal === "新しいパスワード") {
        const { error } = await db!.auth.updateUser({ password });
        if (error) E(mapAuthError("update_password", error));
        else {
          E("パスワードを更新しました。");
          setPwDraft("");
        }
      } else {
        const { error } = await db!.auth.resetPasswordForEmail(email, {
          redirectTo: location.origin,
        });
        E(
          error
            ? mapAuthError("reset", error)
            : "入力されたメールアドレス宛に再設定手順を送信しました（登録済みの場合）。",
        );
      }
    } catch {
      E("通信エラーが発生しました。時間をおいて再度お試しください。");
    } finally {
      setAuthBusy(false);
    }
  };
  return (
    <div style={{ "--blue": theme } as React.CSSProperties}>
      {authChecking ? (
        <main style={{ padding: 48, textAlign: "center" }}>
          <p role="status">ログイン状態を確認しています…</p>
        </main>
      ) : page === -2 ? (
        <Trial home={() => go(-1)} auth={openModal} />
      ) : page < 0 || !token ? (
        <Landing go={() => go(-2)} auth={openModal} />
      ) : (
        <>
          <header>
            {!lab && (
              <button
                type="button"
                className="ghost mobile-menu-btn"
                aria-label={menuOpen ? "メニューを閉じる" : "メニューを開く"}
                aria-expanded={menuOpen}
                onClick={() => setMenuOpen((v) => !v)}
              >
                {menuOpen ? <X size={20} /> : <Menu size={20} />}
              </button>
            )}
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
                    "Study Legend",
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
            <button
              onClick={() => go(16)}
              title={name}
              aria-label={"プロフィール " + name}
            >
              <User />
              <span
                className="hide"
                style={{
                  maxWidth: "16vw",
                  overflow: "hidden",
                  whiteSpace: "nowrap",
                  textOverflow: "ellipsis",
                }}
              >
                {name}
              </span>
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
              {menuOpen && (
                <div
                  className="drawer-backdrop"
                  onClick={() => setMenuOpen(false)}
                  aria-hidden
                />
              )}
              <aside className={menuOpen ? "drawer-open" : ""}>
                <div className="drawer-head">
                  <strong>メニュー</strong>
                  <button
                    type="button"
                    className="ghost"
                    aria-label="メニューを閉じる"
                    onClick={() => setMenuOpen(false)}
                  >
                    <X size={18} />
                  </button>
                </div>
                <button
                  className="primary"
                  onClick={() => {
                    setMenuOpen(false);
                    location.assign("/start");
                  }}
                >
                  <Route />
                  はじめてガイド
                </button>
                <button
                  className="active"
                  onClick={() => {
                    setMenuOpen(false);
                    location.assign("/v2");
                  }}
                >
                  Academy V2 ↗
                </button>
                <button
                  className="active"
                  onClick={() => {
                    setMenuOpen(false);
                    location.assign("/machines");
                  }}
                >
                  <Flag />
                  実践マシン (30)
                </button>
                <button
                  className="active"
                  onClick={() => {
                    setMenuOpen(false);
                    location.assign("/labs");
                  }}
                >
                  <Monitor />
                  仮想ラボ
                </button>
                <button
                  className="ghost"
                  onClick={() => {
                    setMenuOpen(false);
                    location.assign("/tools");
                  }}
                >
                  Tools Lab
                </button>
                {admin && (
                  <button
                    className="ghost"
                    onClick={() => {
                      setMenuOpen(false);
                      location.assign("/admin");
                    }}
                  >
                    <Shield />
                    管理者画面
                  </button>
                )}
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
                    clearUserState();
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
                      style={{ borderColor: "#268bff", background: "#102542" }}
                      onClick={() => location.assign("/start")}
                    >
                      <Route color="#41dfff" />
                      <b>未経験者向け 一本道ガイド（まずはここから）</b>
                      <span className="hide">
                        3分スキル診断 → Linux基礎 → 仮想ラボ → 実践マシンを迷わず進む
                      </span>
                      <ArrowRight className="push" />
                    </button>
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
                  <>
                    <Archive
                      db={db}
                      user={user}
                      value={{ name, theme, history: history.slice(0, 500) }}
                      restore={(s) => {
                        N(s.name);
                        T(s.theme);
                      }}
                    />
                    <AccountSecurity
                      db={db}
                      email={userEmail}
                      token={token}
                      onSignedOut={clearUserState}
                    />
                  </>
                )}
                {[12, 16].includes(page) && (
                  <article>
                    <h3>表示名</h3>
                    <input
                      aria-label="表示名"
                      maxLength={50}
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
          onCancel={() => openModal("")}
        >
          <button
            className="push"
            aria-label="閉じる"
            onClick={() => openModal("")}
          >
            ×
          </button>
          <h2>{modal === "新規登録" ? "新規登録申請（管理者承認制）" : modal}</h2>
          {modal === "通知" ? (
            <p>{achievements.join(" ・ ") || "新しい通知はありません"}</p>
          ) : (
            <form onSubmit={auth} noValidate={false}>
              {modal === "新規登録" && (
                <>
                  <p>
                    新規登録は管理者による承認制です。申請後、管理者が承認するとログインできるようになります。
                  </p>
                  <button
                    type="button"
                    onClick={() => openModal("ログイン")}
                  >
                    承認済み・登録済みの方はログイン
                  </button>
                  <label htmlFor="signup-name">
                    表示名（必須・{DISPLAY_NAME_MAX}文字以内）
                  </label>
                  <input
                    id="signup-name"
                    name="display_name"
                    autoComplete="nickname"
                    required
                    maxLength={DISPLAY_NAME_MAX}
                    placeholder="ニックネームまたは氏名を入力"
                  />
                </>
              )}
              {modal === "ログイン" && (
                <button
                  type="button"
                  onClick={() => openModal("新規登録")}
                >
                  初めての方は新規登録を申請
                </button>
              )}
              {modal !== "新しいパスワード" && (
                <>
                  <label htmlFor="auth-email">メールアドレス</label>
                  <input
                    id="auth-email"
                    name="email"
                    type="email"
                    autoComplete="email"
                    required
                    maxLength={254}
                    placeholder="you@example.com"
                  />
                </>
              )}
              {modal !== "パスワード再設定" && (
                <>
                  <label htmlFor="auth-password">
                    パスワード（英字・数字を含む{PASSWORD_MIN}文字以上）
                  </label>
                  <div className="pw-field">
                    <input
                      id="auth-password"
                      name="password"
                      type={showPassword ? "text" : "password"}
                      autoComplete={
                        modal === "ログイン"
                          ? "current-password"
                          : "new-password"
                      }
                      required
                      minLength={PASSWORD_MIN}
                      maxLength={PASSWORD_MAX}
                      value={pwDraft}
                      onChange={(e) => setPwDraft(e.target.value)}
                      placeholder="パスワード（8文字以上・英数字混在）"
                    />
                    <button
                      type="button"
                      className="ghost"
                      aria-label={
                        showPassword ? "パスワードを隠す" : "パスワードを表示"
                      }
                      onClick={() => setShowPassword((v) => !v)}
                    >
                      {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                    </button>
                  </div>
                </>
              )}
              {(modal === "新規登録" || modal === "新しいパスワード") && (
                <>
                  {pwDraft && (
                    <div className="strength" data-score={strength.score}>
                      <progress max={3} value={strength.score} />
                      <small>
                        パスワード強度: {strength.label}（
                        {strength.checks.length ? "✓8文字以上" : "8文字以上"}{" "}
                        / {strength.checks.letter ? "✓英字" : "英字"} /{" "}
                        {strength.checks.number ? "✓数字" : "数字"}）
                      </small>
                    </div>
                  )}
                  <label htmlFor="auth-password-confirm">
                    パスワード（確認）
                  </label>
                  <input
                    id="auth-password-confirm"
                    name="password_confirm"
                    type={showPassword ? "text" : "password"}
                    autoComplete="new-password"
                    required
                    minLength={PASSWORD_MIN}
                    maxLength={PASSWORD_MAX}
                    placeholder="確認のためもう一度入力"
                  />
                </>
              )}
              {modal === "新規登録" && (
                <>
                  <label htmlFor="signup-note">
                    所属・申請メモ（任意・300文字以内）
                  </label>
                  <input
                    id="signup-note"
                    name="request_note"
                    maxLength={300}
                    placeholder="例: 情報セキュリティ研修 受講希望 / 所属部署など"
                  />
                  <label className="consent">
                    <input type="checkbox" name="terms" required />
                    <span>
                      <a href="/terms" target="_blank" rel="noopener noreferrer">
                        利用規約
                      </a>
                      および
                      <a
                        href="/privacy"
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        プライバシーポリシー
                      </a>
                      （教育目的・外部攻撃禁止・実情報入力禁止）に同意します
                    </span>
                  </label>
                </>
              )}
              <button className="primary" disabled={authBusy}>
                {authBusy
                  ? "送信中..."
                  : modal === "新規登録"
                    ? "新規登録を申請"
                    : modal}
              </button>
              <p role="status">{msg}</p>
              {requestSubmitted && modal === "新規登録" && (
                <button
                  type="button"
                  onClick={() => openModal("ログイン")}
                >
                  ログイン画面へ
                </button>
              )}
              {modal !== "パスワード再設定" && modal !== "新しいパスワード" && (
                <button
                  type="button"
                  onClick={() => openModal("パスワード再設定")}
                >
                  パスワード再設定
                </button>
              )}
              <button type="button" onClick={() => go(-2)}>
                ゲスト体験
              </button>
            </form>
          )}
        </dialog>
      )}
    </div>
  );
}
