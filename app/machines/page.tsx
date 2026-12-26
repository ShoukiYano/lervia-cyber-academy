"use client";
import { useCallback, useEffect, useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import {
  ArrowLeft,
  CheckCircle,
  Clock,
  Cpu,
  Download,
  Flag,
  Lock,
  Play,
  Server,
  ShieldCheck,
  Square,
  Terminal,
} from "lucide-react";
import { db } from "../labs/client";
import type { RuntimeInstance, RuntimeProviderKind } from "../../lib/runtime-provider";
import type { StateChange } from "../../lib/state-diff";
import { ChangeDiffCard, StudySlides } from "../lesson-slides";
import "./machines.css";

const MachineTerminal = dynamic(
  () => import("./terminal-box").then((m) => m.MachineTerminal),
  { ssr: false },
);

type MachineView = {
  id: number;
  slug: string;
  name: string;
  difficulty: "Easy" | "Medium" | "Hard" | "Insane";
  os: "Linux" | "Windows" | "Container" | "Cloud";
  category: string;
  userXp: number;
  rootXp: number;
  summary: string;
  userObjective: string;
  userHint: string;
  rootObjective: string;
  rootHint: string;
  services: string[];
  userSolved: boolean;
  rootSolved: boolean;
  remediation: string | null;
};

type ApiResponse = {
  runtime: { ok: boolean; provider: RuntimeProviderKind; note: string };
  active: RuntimeInstance | null;
  xp: number;
  machines: MachineView[];
};

export default function MachinesArenaPage() {
  const [data, setData] = useState<ApiResponse | null>(null);
  const [selectedSlug, setSelectedSlug] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");

  // Filters
  const [query, setQuery] = useState("");
  const [diffFilter, setDiffFilter] = useState("ALL");
  const [osFilter, setOsFilter] = useState("ALL");

  // Terminal & flag inputs
  const [wsUrl, setWsUrl] = useState<string | null>(null);
  const [showSlides, setShowSlides] = useState(false);
  const [machineChanges, setMachineChanges] = useState<StateChange[] | null>(
    null,
  );
  const [userFlagInput, setUserFlagInput] = useState("");
  const [rootFlagInput, setRootFlagInput] = useState("");

  const getToken = useCallback(async () => {
    const session = (await db?.auth.getSession())?.data.session;
    return session?.access_token || "";
  }, []);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const token = await getToken();
      if (!token) {
        setError("認証セッションを確認できません。再ログインしてください。");
        return;
      }
      const res = await fetch("/api/machines", {
        headers: { Authorization: "Bearer " + token },
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(json.message || "マシン一覧を読み込めませんでした。");
        return;
      }
      setData(json as ApiResponse);
    } catch {
      setError("通信エラーが発生しました。");
    } finally {
      setLoading(false);
    }
  }, [getToken]);

  useEffect(() => {
    void load();
  }, [load]);

  async function callApi(payload: object) {
    const token = await getToken();
    const res = await fetch("/api/machines", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: "Bearer " + token,
      },
      body: JSON.stringify(payload),
    });
    const json = await res.json().catch(() => ({}));
    return { ok: res.ok, json };
  }

  async function downloadVpnConfig() {
    if (busy) return;
    setBusy(true);
    setStatus("");
    try {
      const token = await getToken();
      const res = await fetch("/api/machines/vpn", {
        headers: { Authorization: "Bearer " + token },
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        setStatus(err.message || "WireGuard 設定ファイルの取得に失敗しました。");
        return;
      }
      const isLive = res.headers.get("X-VPN-Live") === "true";
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "study-academy-wg.conf";
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      setStatus(
        isLive
          ? "あなた専用の WireGuard 設定ファイル（study-academy-wg.conf）をダウンロードしました。WireGuard で有効化してローカル端末から接続できます。"
          : "WireGuard テンプレート（study-academy-wg.conf）をダウンロードしました。実コンテナへ接続するには orchestrator/ で docker compose up -d --build を実行し .env.local を設定してください。",
      );
    } catch {
      setStatus("通信エラーにより WireGuard 設定を取得できませんでした。");
    } finally {
      setBusy(false);
    }
  }

  async function spawnMachine(slug: string) {
    if (busy) return;
    setBusy(true);
    setStatus("");
    try {
      const { ok, json } = await callApi({ action: "spawn", slug });
      if (!ok) {
        setStatus(json.message || "起動に失敗しました。");
        return;
      }
      setData((prev) => (prev ? { ...prev, active: json.active } : prev));
      setWsUrl(json.wsTerminalUrl || null);
      setStatus(json.message || "マシンを起動しました。");
    } finally {
      setBusy(false);
    }
  }

  async function reconnectWs() {
    const { ok, json } = await callApi({ action: "ws_ticket" });
    if (ok && json.wsTerminalUrl) {
      setWsUrl(json.wsTerminalUrl);
    }
  }

  async function extendMachine() {
    if (busy) return;
    setBusy(true);
    try {
      const { ok, json } = await callApi({ action: "extend" });
      if (ok) {
        setData((prev) => (prev ? { ...prev, active: json.active } : prev));
      }
      setStatus(json.message || "");
    } finally {
      setBusy(false);
    }
  }

  async function terminateMachine() {
    if (busy) return;
    setBusy(true);
    try {
      const { ok, json } = await callApi({ action: "terminate" });
      if (ok) {
        setData((prev) => (prev ? { ...prev, active: null } : prev));
        setWsUrl(null);
      }
      setStatus(json.message || "");
    } finally {
      setBusy(false);
    }
  }

  async function execInMachine(command: string, cwd: string) {
    if (!selectedSlug) return { ok: false, output: "マシンが未選択です。" };
    const { ok, json } = await callApi({
      action: "exec",
      slug: selectedSlug,
      command,
      cwd,
    });
    const nextCwd = typeof json.cwd === "string" ? json.cwd : cwd;
    if (ok) {
      setMachineChanges(
        nextCwd !== cwd
          ? [
              {
                kind: "cwd",
                target: nextCwd,
                before: cwd,
                after: nextCwd,
                summary: `作業場所（現在地）が ${cwd} → ${nextCwd} に移動しました`,
              },
            ]
          : [],
      );
    }
    return {
      ok,
      output: ok ? String(json.output || "") : `[error] ${json.message || "実行できませんでした"}`,
      cwd: nextCwd,
      paths: Array.isArray(json.paths) ? (json.paths as string[]) : undefined,
    };
  }

  async function submitFlag(stage: "user" | "root") {
    if (!selectedSlug || busy) return;
    const value = stage === "user" ? userFlagInput.trim() : rootFlagInput.trim();
    if (!value) return;
    setBusy(true);
    setStatus("");
    try {
      const { ok, json } = await callApi({
        action: "submit",
        slug: selectedSlug,
        stage,
        flag: value,
      });
      setStatus(json.message || "");
      if (ok && json.ok && json.machines) {
        setData((prev) =>
          prev ? { ...prev, xp: json.xp, machines: json.machines } : prev,
        );
        if (stage === "user") {
          setUserFlagInput("");
          setMachineChanges([
            {
              kind: "chmod",
              target: "Stage 2 (Root Audit)",
              before: "LOCKED",
              after: "UNLOCKED",
              summary:
                "Stage 1（User Flag）合格により、Stage 2（権限境界の監査資料）が解放されました",
            },
          ]);
        } else {
          setRootFlagInput("");
          setMachineChanges([
            {
              kind: "chmod",
              target: "Remediation Guide",
              before: "LOCKED",
              after: "UNLOCKED",
              summary:
                "Stage 2（Root Flag）合格により、完全攻略＆防御・ハードニング対策ガイドが解放されました",
            },
          ]);
        }
      }
    } finally {
      setBusy(false);
    }
  }

  const machines = data?.machines || [];
  const selected = machines.find((m) => m.slug === selectedSlug) || null;
  const isSelectedRunning =
    Boolean(selected) && data?.active?.machineSlug === selected?.slug;

  const solvedUsers = machines.filter((m) => m.userSolved).length;
  const solvedRoots = machines.filter((m) => m.rootSolved).length;

  const filtered = machines.filter((m) => {
    if (diffFilter !== "ALL" && m.difficulty !== diffFilter) return false;
    if (osFilter !== "ALL" && m.os !== osFilter) return false;
    if (query.trim()) {
      const q = query.trim().toLowerCase();
      return (
        m.name.toLowerCase().includes(q) ||
        m.category.toLowerCase().includes(q) ||
        m.summary.toLowerCase().includes(q)
      );
    }
    return true;
  });

  return (
    <main className="ma-wrap">
      <div className="row wrap" style={{ marginBottom: 14 }}>
        <Link href="/">
          <ArrowLeft size={16} style={{ verticalAlign: "text-bottom" }} /> ホームへ戻る
        </Link>
        <div className="push row wrap">
          <Link href="/v2">Academy V2</Link>
          <Link href="/labs">Virtual Cyber Lab</Link>
          <code>{data?.xp ?? 0} XP</code>
        </div>
      </div>

      <div className="tag">PRACTICE MACHINES / 2-STAGE USER &amp; ROOT FLAGS</div>
      <h1>
        <Server size={24} style={{ verticalAlign: "text-bottom", marginRight: 8 }} />
        実践マシン演習（全30台）
      </h1>

      {data && (
        <div className="ma-banner">
          <div>
            <small>ランタイム接続モード</small>
            <div>
              <Cpu size={14} style={{ verticalAlign: "text-bottom", marginRight: 4 }} />
              <code>{data.runtime.provider}</code> — <small>{data.runtime.note}</small>
            </div>
          </div>
          <div className="push row wrap">
            <button
              type="button"
              className="primary"
              disabled={busy}
              onClick={() => void downloadVpnConfig()}
            >
              <Download size={15} />
              WireGuard 設定 (.conf) をダウンロード
            </button>
            <code>User: {solvedUsers}/30</code>
            <code>Root: {solvedRoots}/30</code>
          </div>
          <details style={{ width: "100%" }}>
            <summary>ローカル端末（Kali / WSL / Windows / macOS）から接続する手順</summary>
            <div style={{ marginTop: 8, fontSize: 13 }}>
              <p style={{ margin: "4px 0" }}>
                1. 上のボタンから <code>study-academy-wg.conf</code> をダウンロードし、WireGuard で有効化します（Linux/WSL:{" "}
                <code>sudo wg-quick up ./study-academy-wg.conf</code>）。
              </p>
              <p style={{ margin: "4px 0" }}>
                2. マシンを起動し、自分のローカル端末から表示された IP（例:{" "}
                <code>{data.active?.connection.targetIp || "10.10.42.x"}</code>）へ直接アクセスします：
              </p>
              <pre style={{ margin: "6px 0" }}>
                {`nmap -sV ${data.active?.connection.targetIp || "10.10.42.x"}\nssh student@${data.active?.connection.targetIp || "10.10.42.x"}   # 初期パスワード: study1234`}
              </pre>
            </div>
          </details>
        </div>
      )}

      {loading && <p role="status">マシンカタログを読み込んでいます…</p>}
      {error && <p className="error" role="alert">{error}</p>}
      {status && <p role="status">{status}</p>}

      {selected ? (
        <>
          <div className="row wrap" style={{ marginBottom: 12 }}>
            <button
              type="button"
              onClick={() => {
                setSelectedSlug(null);
                setStatus("");
              }}
            >
              <ArrowLeft size={15} />
              マシン一覧へ戻る
            </button>
            <h2 style={{ margin: 0 }}>
              #{String(selected.id).padStart(2, "0")} {selected.name}
            </h2>
            <span className={`ma-pill ma-diff-${selected.difficulty}`}>
              {selected.difficulty}
            </span>
            <code>{selected.os}</code>
            <small>{selected.category}</small>
            <button
              type="button"
              className="ghost push"
              onClick={() => setShowSlides((v) => !v)}
            >
              {showSlides ? "解説スライドを閉じる" : "事前解説スライド（3ステップ）"}
            </button>
          </div>

          {showSlides && (
            <StudySlides
              compact
              onStart={() => setShowSlides(false)}
              slides={[
                {
                  badge: "SLIDE 1 / 3 ・ マシン概要",
                  heading: `#${String(selected.id).padStart(2, "0")} ${selected.name}（${selected.os} / ${selected.difficulty}）`,
                  body: (
                    <>
                      <p>{selected.summary}</p>
                      <p>
                        カテゴリ: <code>{selected.category}</code> ・ 想定サービス:{" "}
                        <code>{selected.services.join(" / ")}</code>
                      </p>
                    </>
                  ),
                },
                {
                  badge: "SLIDE 2 / 3 ・ 2段階フラグの狙い",
                  heading: "Stage 1（User）→ Stage 2（Root）の流れ",
                  body: (
                    <>
                      <p>
                        <strong>Stage 1（User Flag）:</strong> {selected.userObjective}
                      </p>
                      <p>
                        <strong>Stage 2（Root Flag）:</strong> {selected.rootObjective}
                      </p>
                    </>
                  ),
                },
                {
                  badge: "SLIDE 3 / 3 ・ 操作と防御の視点",
                  heading: "演習をはじめる前に",
                  body: (
                    <p>
                      マシンを起動すると左側のブラウザ端末から <code>nmap</code>・<code>find</code>・
                      <code>ls</code>・<code>cd</code>・<code>cat</code>・<code>sudo -l</code> 等を実行できます。
                      2段階クリア後に解放される「防御・ハードニング対策ガイド」まで確認しましょう。
                    </p>
                  ),
                },
              ]}
            />
          )}

          <p>{selected.summary}</p>

          {selected.slug === "beacon" && (
            <details
              open
              className="card"
              style={{ marginBottom: 14, borderColor: "#41dfff" }}
            >
              <summary>
                <strong>🔰 はじめての方へ：1台目「Beacon」手取り足取り4ステップガイド</strong>
              </summary>
              <ol style={{ marginTop: 10, paddingLeft: 20, color: "#c5d7ee", fontSize: 13 }}>
                <li style={{ margin: "6px 0" }}>
                  まず下の <strong>「マシンを起動」</strong> を押します（あなた専用の隔離環境が起動します）。
                </li>
                <li style={{ margin: "6px 0" }}>
                  左の黒い端末をクリックして <code>nmap</code> ボタンを押すか、<code>find</code> と打って Enter を押し、調査できるファイル一覧を確認します。
                </li>
                <li style={{ margin: "6px 0" }}>
                  <code>cat /var/www/html/backup.conf</code> と入力すると <code>STUDY&#123;user_...&#125;</code> が表示されます。それを右側の <strong>Stage 1: User Flag</strong> に貼り付けて「提出」します。
                </li>
                <li style={{ margin: "6px 0" }}>
                  Stage 2 が解放されたら、<code>sudo -l</code> と <code>cat /etc/sudoers.d/maint</code> を実行し、表示された <code>STUDY&#123;root_...&#125;</code> を <strong>Stage 2: Root Flag</strong> に提出すれば完全攻略です！
                </li>
              </ol>
            </details>
          )}

          <div className="ma-banner">
            {isSelectedRunning && data?.active ? (
              <>
                <span className="green">● RUNNING</span>
                <code>{data.active.connection.targetIp}</code>
                <small>{data.active.connection.hostname}</small>
                <small>
                  <Clock size={13} style={{ verticalAlign: "text-bottom" }} /> 終了予定:{" "}
                  {new Date(data.active.expiresAt).toLocaleTimeString()}
                </small>
                <div className="push row wrap">
                  <button type="button" disabled={busy} onClick={() => void extendMachine()}>
                    +30分延長
                  </button>
                  <button
                    type="button"
                    className="danger"
                    disabled={busy}
                    onClick={() => void terminateMachine()}
                  >
                    <Square size={14} />
                    停止
                  </button>
                </div>
              </>
            ) : (
              <>
                <small>このマシンは停止中です。起動するとあなた専用の隔離インスタンスが割り当てられます。</small>
                <button
                  type="button"
                  className="primary push"
                  disabled={busy}
                  onClick={() => void spawnMachine(selected.slug)}
                >
                  <Play size={15} />
                  マシンを起動
                </button>
              </>
            )}
          </div>

          <div className="ma-workspace">
            <section className="ma-term">
              <div className="bar row">
                <Terminal size={15} />
                <small>
                  {selected.slug}.lab.internal — ブラウザ内 Linux 端末（{selected.services.join(" / ")}）
                </small>
              </div>
              <MachineTerminal
                slug={selected.slug}
                targetIp={data?.active?.connection.targetIp || "10.10.42.10"}
                running={isSelectedRunning}
                wsUrl={isSelectedRunning ? wsUrl : null}
                onExec={execInMachine}
                onReconnectWs={() => void reconnectWs()}
              />
              {machineChanges !== null && (
                <div style={{ padding: "8px 10px 0" }}>
                  <ChangeDiffCard
                    changes={machineChanges}
                    emptyText="システムの状態は変更されていません（調査・閲覧コマンド）。"
                  />
                </div>
              )}
            </section>

            <section>
              <div className={`ma-stage ${selected.userSolved ? "solved" : ""}`}>
                <div className="row">
                  <Flag size={16} color="#41dfff" />
                  <strong>Stage 1: User Flag（初期調査・侵入境界）</strong>
                  <small className="push">+{selected.userXp} XP</small>
                  {selected.userSolved && <CheckCircle size={16} color="#39ff88" />}
                </div>
                <p>{selected.userObjective}</p>
                <details style={{ marginBottom: 10 }}>
                  <summary>ヒントを見る</summary>
                  <small>{selected.userHint}</small>
                </details>
                {selected.userSolved ? (
                  <small className="green">User Flag 取得済み</small>
                ) : (
                  <div className="row">
                    <input
                      aria-label="User Flag"
                      placeholder="STUDY{user_...}"
                      value={userFlagInput}
                      onChange={(e) => setUserFlagInput(e.target.value)}
                      style={{ flex: 1 }}
                    />
                    <button
                      type="button"
                      className="primary"
                      disabled={busy}
                      onClick={() => void submitFlag("user")}
                    >
                      提出
                    </button>
                  </div>
                )}
              </div>

              <div className={`ma-stage ${selected.rootSolved ? "solved" : ""}`}>
                <div className="row">
                  {selected.userSolved ? (
                    <Flag size={16} color="#ff6684" />
                  ) : (
                    <Lock size={16} color="#9db1cb" />
                  )}
                  <strong>Stage 2: Root / System Flag（権限昇格境界）</strong>
                  <small className="push">+{selected.rootXp} XP</small>
                  {selected.rootSolved && <CheckCircle size={16} color="#39ff88" />}
                </div>
                <p>{selected.rootObjective}</p>
                <details style={{ marginBottom: 10 }}>
                  <summary>ヒントを見る</summary>
                  <small>{selected.rootHint}</small>
                </details>
                {selected.rootSolved ? (
                  <small className="green">Root Flag 取得済み（完全攻略）</small>
                ) : !selected.userSolved ? (
                  <small>先に Stage 1（User Flag）を提出すると解放されます。</small>
                ) : (
                  <div className="row">
                    <input
                      aria-label="Root Flag"
                      placeholder="STUDY{root_...}"
                      value={rootFlagInput}
                      onChange={(e) => setRootFlagInput(e.target.value)}
                      style={{ flex: 1 }}
                    />
                    <button
                      type="button"
                      className="primary"
                      disabled={busy}
                      onClick={() => void submitFlag("root")}
                    >
                      提出
                    </button>
                  </div>
                )}
              </div>

              {selected.remediation && (
                <article style={{ borderColor: "#2f855a" }}>
                  <h3>
                    <ShieldCheck
                      size={18}
                      color="#39ff88"
                      style={{ verticalAlign: "text-bottom", marginRight: 6 }}
                    />
                    防御・ハードニング対策ガイド（解放済）
                  </h3>
                  <p>{selected.remediation}</p>
                </article>
              )}
            </section>
          </div>
        </>
      ) : (
        <>
          <div className="row wrap" style={{ marginBottom: 16 }}>
            <input
              placeholder="マシン名・カテゴリ・概要で検索"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              style={{ flex: 1, minWidth: 220 }}
            />
            <select
              aria-label="難易度フィルタ"
              value={diffFilter}
              onChange={(e) => setDiffFilter(e.target.value)}
            >
              <option value="ALL">全難易度</option>
              <option value="Easy">Easy</option>
              <option value="Medium">Medium</option>
              <option value="Hard">Hard</option>
              <option value="Insane">Insane</option>
            </select>
            <select
              aria-label="OSフィルタ"
              value={osFilter}
              onChange={(e) => setOsFilter(e.target.value)}
            >
              <option value="ALL">全環境</option>
              <option value="Linux">Linux</option>
              <option value="Windows">Windows</option>
              <option value="Container">Container</option>
              <option value="Cloud">Cloud</option>
            </select>
          </div>

          <div className="ma-grid">
            {filtered.map((m) => (
              <button
                type="button"
                key={m.slug}
                className={`ma-card ${data?.active?.machineSlug === m.slug ? "active" : ""}`}
                onClick={() => {
                  setSelectedSlug(m.slug);
                  setStatus("");
                  setMachineChanges(null);
                  setShowSlides(!m.userSolved && data?.active?.machineSlug !== m.slug);
                  if (data?.active?.machineSlug === m.slug) {
                    void reconnectWs();
                  } else {
                    setWsUrl(null);
                  }
                }}
              >
                <div className="row" style={{ width: "100%" }}>
                  <code>#{String(m.id).padStart(2, "0")}</code>
                  <strong>{m.name}</strong>
                  <span className={`ma-pill ma-diff-${m.difficulty} push`}>
                    {m.difficulty}
                  </span>
                </div>
                <small>
                  {m.os} ・ {m.category}
                </small>
                <p style={{ margin: 0, fontSize: 13 }}>{m.summary}</p>
                <div className="row" style={{ width: "100%", marginTop: "auto" }}>
                  <small className={m.userSolved ? "green" : ""}>
                    {m.userSolved ? "✓ User" : "○ User"}
                  </small>
                  <small className={m.rootSolved ? "green" : ""}>
                    {m.rootSolved ? "✓ Root" : "○ Root"}
                  </small>
                  <small className="push">{m.userXp + m.rootXp} XP</small>
                </div>
              </button>
            ))}
          </div>
        </>
      )}
    </main>
  );
}
