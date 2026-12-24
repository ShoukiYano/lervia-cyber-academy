"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  CheckCircle,
  Clock,
  Cpu,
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
import "./machines.css";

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
  const [cmd, setCmd] = useState("");
  const [termLines, setTermLines] = useState<string[]>([]);
  const [userFlagInput, setUserFlagInput] = useState("");
  const [rootFlagInput, setRootFlagInput] = useState("");
  const termEndRef = useRef<HTMLDivElement>(null);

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

  useEffect(() => {
    termEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [termLines]);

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
      setTermLines([
        `[*] Instance spawned via ${json.active.provider} (isolated per user)`,
        `[*] Target: ${json.active.connection.hostname} (${json.active.connection.targetIp})`,
        `[*] Type 'help' or 'cat /home/student/README.txt' to start Stage 1 audit.`,
      ]);
      setStatus(json.message || "マシンを起動しました。");
    } finally {
      setBusy(false);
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
        setTermLines((prev) => [...prev, "[*] Instance terminated."]);
      }
      setStatus(json.message || "");
    } finally {
      setBusy(false);
    }
  }

  async function runCommand(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!selectedSlug || !cmd.trim() || busy) return;
    const raw = cmd.trim();
    setCmd("");
    if (raw === "clear") {
      setTermLines([]);
      return;
    }
    setBusy(true);
    try {
      const { ok, json } = await callApi({
        action: "exec",
        slug: selectedSlug,
        command: raw,
      });
      setTermLines((prev) => [
        ...prev,
        `student@${selectedSlug}:~$ ${raw}`,
        ok ? String(json.output || "") : `[error] ${json.message || "実行できませんでした"}`,
      ]);
    } finally {
      setBusy(false);
    }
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
          setTermLines((prev) => [
            ...prev,
            "[+] Stage 1 (User Flag) verified! Stage 2 (Root/System audit) is now unlocked.",
          ]);
        } else {
          setRootFlagInput("");
          setTermLines((prev) => [
            ...prev,
            "[+] Stage 2 (Root Flag) verified! Machine Pwned & Remediation Guide unlocked.",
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
            <code>User Flag: {solvedUsers} / 30</code>
            <code>Root Flag: {solvedRoots} / 30</code>
          </div>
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
          </div>

          <p>{selected.summary}</p>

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
                  {selected.slug}.lab.internal — 仮想監査端末（{selected.services.join(" / ")}）
                </small>
              </div>
              <div className="ma-term-out">
                {termLines.length === 0
                  ? "マシンを起動すると、ここで監査コマンド（help / ls / cat / grep / find / id / sudo -l / ss / env）を実行できます。"
                  : termLines.join("\n")}
                <div ref={termEndRef} />
              </div>
              <form className="ma-term-in" onSubmit={runCommand}>
                <input
                  aria-label="監査コマンド入力"
                  disabled={!isSelectedRunning || busy}
                  value={cmd}
                  onChange={(e) => setCmd(e.target.value)}
                  placeholder={
                    isSelectedRunning
                      ? "例: help / find / cat /home/student/README.txt"
                      : "先にマシンを起動してください"
                  }
                />
                <button className="primary" disabled={!isSelectedRunning || busy}>
                  実行
                </button>
              </form>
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
                  setTermLines([]);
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
