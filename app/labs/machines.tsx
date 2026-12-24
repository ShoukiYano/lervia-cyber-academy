import { useId, useState } from "react";
import {
  Copy,
  Info,
  Play,
  Power,
  RotateCw,
  Ellipsis,
  Network,
  Monitor,
} from "lucide-react";
import {
  type View,
  type Action,
  type Machine,
  type Status,
  online,
} from "../../lib/labs/model";
export function MachineArt({
  server = false,
  lit = true,
}: {
  server?: boolean;
  lit?: boolean;
}) {
  const id = useId(),
    color = lit ? "#a3e635" : "#fb7185";
  return (
    <svg viewBox="0 0 130 108" aria-hidden="true">
      <defs>
        <linearGradient id={id} x2="1" y2="1">
          <stop stopColor="#476387" />
          <stop offset="1" stopColor="#10182a" />
        </linearGradient>
        <linearGradient id={id + "b"} x2=".9" y2="1">
          <stop stopColor="#15356b" />
          <stop offset=".55" stopColor="#1371bc" />
          <stop offset="1" stopColor="#092044" />
        </linearGradient>
      </defs>
      <ellipse cx="64" cy="94" rx="48" ry="7" fill="#10192c" opacity=".48" />
      {server ? (
        <>
          <path fill="#385578" d="M18 22 68 6l46 16-51 19z" />
          <path fill={"url(#" + id + ")"} d="M18 22 64 40v61L18 80Z" />
          <path fill="#101c32" stroke="#507299" d="M64 40 114 22v61l-50 18Z" />
          <path d="M24 31 56 44v41L24 72Z" fill="#14233b" />
          {[0, 1, 2].map((i) => (
            <g key={i} transform={"translate(0 " + i * 18 + ")"}>
              <path
                d="M69 43 109 29v14L69 57Z"
                fill="#283c57"
                stroke="#53718f"
              />
              <circle cx="101" cy="39" r="2" fill={color} />
              <path stroke="#7394b7" strokeWidth="2" d="m73 48 16-6" />
            </g>
          ))}
        </>
      ) : (
        <>
          <path fill="#50667e" d="m38 92 24-6 28 5-24 7z" />
          <path fill="#13243b" d="m38 92 28 6 24-7v4l-24 7-28-6z" />
          <path d="M54 73v17l15 4V75" fill={"url(#" + id + ")"} />
          <g transform="skewY(4)">
            <rect
              x="10"
              y="6"
              width="110"
              height="68"
              rx="5"
              fill="#091429"
              stroke="#7593ad"
              strokeWidth="2"
            />
            <rect
              x="15"
              y="11"
              width="100"
              height="54"
              rx="2"
              fill={"url(#" + id + "b)"}
            />
            <path
              fill="none"
              stroke="#65e9ff"
              strokeWidth="1.1"
              d="M15 50Q44 23 66 44T115 24 M15 55Q44 28 66 49T115 29 M15 60Q44 33 66 54T115 34"
            />
            <path
              fill="#f3ffff"
              d="M49 22h8l10 23h12l-4 5H61zm14 0h7l-4 9zm6 13 6-13h8L72 42z"
            />
            <circle cx="109" cy="69" r="2" fill={color} />
          </g>
        </>
      )}
    </svg>
  );
}
const labels: Record<Status, string> = {
  OFF: "停止中",
  BOOTING: "起動中",
  RUNNING: "稼働中",
  CONNECTED: "接続済み",
  PAUSED: "一時停止",
  RESTARTING: "再起動中",
  STOPPING: "停止処理中",
  EXPIRED: "利用時間終了",
  ERROR: "エラー",
};
export type Send = (action: Action) => void;
function Rig({
  m,
  now,
  send,
  open,
}: {
  m: Machine;
  now: number;
  send: Send;
  open: () => void;
}) {
  const [more, M] = useState(false),
    [copied, C] = useState(false);
  const box = m.machineType === "box",
    active = online(m),
    off = m.status === "OFF" || m.status === "ERROR",
    paused = m.status === "PAUSED";
  const pct = Math.min(99, Math.max(5, Math.round((now - m.updatedAt) / 10.5)));
  const color =
    m.status === "EXPIRED"
      ? "#94a3b8"
      : paused
        ? "#fb923c"
        : active
          ? m.status === "CONNECTED"
            ? "#22d3ee"
            : "#a3e635"
          : off
            ? "#fb7185"
            : "#fbbf24";
  function action(kind: Action["kind"]) {
    M(false);
    send({ kind, machine: m.machineType });
  }
  return (
    <div className="rig">
      <MachineArt server={!box} lit={active} />
      <div className="rig-body">
        <div>
          <h3 className="row">
            {m.machineName}
            <span
              title={
                box ? "学習に使う仮想デスクトップ" : "ルーム専用の教材サーバー"
              }
            >
              <Info size={15} />
            </span>
            <small>{m.operatingSystem}</small>
          </h3>
          <div className="rig-info">
            <span className="status-pill" style={{ color }}>
              {labels[m.status]}
            </span>
            {active ? (
              <button
                className="copy-ip"
                onClick={async () => {
                  await navigator.clipboard.writeText(m.virtualIpAddress);
                  C(true);
                  setTimeout(() => C(false), 1200);
                }}
              >
                {copied ? "コピー済み" : m.virtualIpAddress}
                <Copy size={13} />
              </button>
            ) : (
              <small>IP　—</small>
            )}
          </div>
        </div>
        <div className="controls">
          {off || paused ? (
            <button
              className={box ? "cyan" : "lime"}
              onClick={() => action("start")}
            >
              <Play />
              {paused
                ? "復元"
                : box
                  ? "操作用マシンを起動"
                  : "ラボマシンを起動"}
            </button>
          ) : active ? (
            <>
              {box && (
                <button className="cyan" onClick={open}>
                  <Monitor />
                  開く
                </button>
              )}
              <button onClick={() => action("stop")}>
                <Power />
                停止
              </button>
              <button onClick={() => action("restart")}>
                <RotateCw />
                再起動
              </button>
            </>
          ) : ["BOOTING", "RESTARTING"].includes(m.status) ? (
            <div>
              <small>
                {
                  [
                    "仮想環境を準備しています",
                    "ファイルシステムを読み込んでいます",
                    "教材データを読み込んでいます",
                    "仮想ネットワークを構成しています",
                  ][Math.floor(pct / 25)]
                }
              </small>
              <progress value={pct} max="100" />
            </div>
          ) : null}
          {(active || paused || off) && (
            <button
              aria-label={m.machineName + " その他"}
              onClick={() => M(!more)}
            >
              <Ellipsis />
            </button>
          )}
        </div>
        {more && (
          <div className="row wrap" style={{ width: "100%" }}>
            {active && (
              <button onClick={() => action("pause")}>一時停止</button>
            )}
            <button
              onClick={() => {
                if (
                  confirm(
                    m.machineName +
                      " の演習データを初期化します。完了タスクは保持されます。",
                  )
                )
                  action("reset");
              }}
            >
              初期化
            </button>
            <small>
              {m.hostname} ・ {m.virtualUsers.join(", ")}
            </small>
            <small>
              起動履歴　{m.virtualLogs.slice(0, 4).join(" / ") || "なし"}
            </small>
          </div>
        )}
      </div>
    </div>
  );
}
export function MachinePanel({
  s,
  now,
  send,
  open,
}: {
  s: View;
  now: number;
  send: Send;
  open: () => void;
}) {
  const linked = s.network === "接続完了",
    wire = linked
      ? "#a3e635"
      : s.network.startsWith("接続")
        ? "#fbbf24"
        : "#8192ab";
  return (
    <section className="setup">
      <h2>仮想環境をセットアップする</h2>
      <p>
        この演習では2台の仮想マシンを使用します。操作用マシンと演習用マシンを起動してください。
        <br />
        すべての操作はブラウザ内で完結します。
      </p>
      <div
        className={"machines " + (linked ? "linked" : "")}
        style={{ "--wire": wire } as React.CSSProperties}
      >
        <div className="wire" />
        {[s.box, s.lab].map((m) => (
          <Rig key={m.machineId} m={m} now={now} send={send} open={open} />
        ))}
      </div>
      <div className="netline">
        <Network size={16} />
        <b style={{ color: wire }}>{s.network}</b> Lervia Box　→　Virtual
        Network　→　Lab Machine
      </div>
      <details>
        <summary style={{ color: "#a8b6cc", cursor: "pointer", marginTop: 8 }}>
          通信・操作履歴
        </summary>
        <pre style={{ maxHeight: 180, overflow: "auto" }}>
          {s.events.join("\n") || "まだ記録がありません"}
        </pre>
      </details>
    </section>
  );
}
