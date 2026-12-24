import { useEffect, useRef, useState } from "react";
import type { Item, Run } from "../../lib/v2/engine";
import {
  incidents,
  orgs,
  nodes,
  services,
  segments,
  business,
  routes,
  topology,
  previewRange,
  initialRange,
  assignments,
  type Range,
} from "../../lib/v2/range";
import { fleetAt, type Fleet } from "../../lib/v2/duty-fleet";
import { FleetPanel, type DutyControl } from "./fleet";
import { ResponsePanel, type Controls } from "./response";
const coords = [
  [370, 40],
  [370, 126],
  [135, 218],
  [302, 218],
  [135, 312],
  [135, 406],
  [535, 218],
  [364, 312],
  [536, 312],
  [703, 312],
  [365, 525],
  [364, 406],
  [536, 406],
  [703, 406],
  [703, 126],
];
const areas = [
  "Central City",
  "Linux District",
  "Network District",
  "Web District",
  "Corporate District",
  "Security District",
  "Forensics District",
  "Cloud District",
  "Research District",
  "CTF Arena",
  "Training Center",
  "Headquarters",
];
type Config = {
  off: number[];
  ip: string[];
  parent: number[];
  xy: number[][];
  log: string[];
};
function Network({
  org,
  fleet,
  duty,
  user,
  lab,
  ranges,
  openSoc,
  operate,
  busy,
  launch,
}: {
  ranges?: Record<number, Range>;
  fleet?: Fleet;
  duty?: DutyControl;
  org: number;
  user: string;
  lab: boolean;
  launch: (id: string) => void;
} & Controls) {
  const key = "range:" + user + org + lab,
    region = fleet?.range ?? ranges?.[org] ?? initialRange(org);
  const base = {
    ...topology(org),
    xy: coords,
    off: [] as number[],
    log: [] as string[],
  };
  const [sandbox, set] = useState<Config>(() => {
      if (!lab) return base;
      try {
        return JSON.parse(localStorage.getItem(key) || "null") || base;
      } catch {
        return base;
      }
    }),
    [i, pick] = useState(fleet?.root ?? 1),
    [err, E] = useState("");
  const cfg = lab ? sandbox : { ...base, off: region.off, log: region.log };
  function command(op: "reset" | "probe" | "power") {
    operate(org, { op, node: i, revision: region.revision });
  }
  const drag = useRef<number | null>(null);
  function save(delta: Partial<Config>, event: string) {
    const next = {
      ...cfg,
      ...delta,
      log: [
        new Date().toLocaleTimeString() + " " + nodes[i] + " " + event,
        ...cfg.log,
      ].slice(0, 60),
    };
    localStorage.setItem(key, JSON.stringify(next));
    set(next);
    E("");
  }
  function available(n: number): boolean {
    return n < 0 || (!cfg.off.includes(n) && available(cfg.parent[n]));
  }
  const flow = routes[org];
  function probe() {
    if (!lab) return command("probe");
    const failed = flow.find((n) => !available(n));
    save(
      {},
      business[org] +
        " " +
        (failed === undefined ? "応答正常" : nodes[failed] + " 応答なし") +
        (available(10) ? " / 監視記録済み" : " / 監視未達"),
    );
  }
  const off = cfg.off.includes(i),
    up = available(i);
  function configure(form: FormData) {
    const ip = String(form.get("ip")),
      p = Number(form.get("parent"));
    if (
      !/^10(\.(0|[1-9]\d{0,2})){3}$/.test(ip) ||
      ip.split(".").some((v) => +v > 255) ||
      cfg.ip.some((v, j) => i !== j && v === ip)
    )
      return E("重複しない10系の仮想IPv4を指定してください");
    for (let n = p; n >= 0; n = cfg.parent[n])
      if (n === i) return E("循環する接続です");
    save(
      {
        ip: cfg.ip.map((v, j) => (i === j ? ip : v)),
        parent: cfg.parent.map((v, j) => (i === j ? p : v)),
      },
      "構成変更 " + ip,
    );
  }
  return (
    <>
      <p>
        {business[org]}　/　
        {lab
          ? "機器をドラッグして配置し、IPと接続先を設定してください。"
          : fleet
            ? fleet.summary
            : initialRange(org).log[0] + "　依存先を調べて復旧してください。"}
      </p>
      <div className="vsplit">
        <div className="panel">
          <b>
            到達可能　{nodes.filter((_, n) => available(n)).length} /{" "}
            {nodes.length}
          </b>
          <p>{flow.map((j) => nodes[j]).join(" → ")}</p>
          {!fleet && (
            <div className="vb">
              <button
                disabled={busy || (!!region.cascade?.finish && !lab)}
                onClick={probe}
              >
                業務疎通テスト
              </button>
              <button
                onClick={() => {
                  if (
                    confirm(
                      !lab && region.cascade
                        ? "連鎖障害を終了して通常演習に戻りますか？"
                        : "この企業の構成と操作ログを開始時に戻しますか？",
                    )
                  ) {
                    if (!lab) return command("reset");
                    localStorage.removeItem(key);
                    set(base);
                    pick(1);
                    E("");
                  }
                }}
              >
                {!lab && region.cascade ? "通常演習に戻る" : "構成を初期化"}
              </button>
            </div>
          )}
          <svg
            viewBox="0 0 790 570"
            style={{ width: "100%", touchAction: lab ? "none" : "auto" }}
            onPointerUp={() => (drag.current = null)}
            onPointerCancel={() => (drag.current = null)}
            onPointerMove={(e) => {
              if (!lab || drag.current === null || !e.buttons) return;
              const pt = new DOMPoint(e.clientX, e.clientY).matrixTransform(
                e.currentTarget.getScreenCTM()!.inverse(),
              );
              const xy = cfg.xy.map((v, j) =>
                drag.current === j
                  ? [
                      Math.min(710, Math.max(80, pt.x)),
                      Math.min(540, Math.max(30, pt.y)),
                    ]
                  : v,
              );
              set({ ...cfg, xy });
              localStorage.setItem(key, JSON.stringify({ ...cfg, xy }));
            }}
          >
            {cfg.xy.map(([x, y], j) => {
              const p = cfg.xy[cfg.parent[j]];
              return (
                p && (
                  <line
                    key={j}
                    x1={x}
                    y1={y}
                    x2={p[0]}
                    y2={p[1]}
                    stroke={available(j) ? "#268bff" : "#ff4d6d"}
                    strokeWidth="2"
                  />
                )
              );
            })}
            {[2, 5, 7, 9].map((j) => (
              <line
                key={j}
                x1={cfg.xy[j][0]}
                y1={cfg.xy[j][1]}
                x2={cfg.xy[10][0]}
                y2={cfg.xy[10][1]}
                strokeDasharray="5 6"
                stroke={available(j) && available(10) ? "#9fef00" : "#607188"}
              />
            ))}
            {!lab &&
              region.cascade?.impact.map((node, index) => {
                const c = region.cascade!,
                  from = index
                    ? c.impact[index - 1]
                    : (fleet?.root ?? incidents[org]);
                const [x, y] = cfg.xy[from],
                  [endX, endY] = cfg.xy[node];
                return (
                  <path
                    key={node}
                    d={[
                      "M",
                      x,
                      y,
                      "Q",
                      (x + endX) / 2 + 55,
                      (y + endY) / 2 - 36,
                      endX,
                      endY,
                    ].join(" ")}
                    className={c.pending.includes(node) ? "spread" : ""}
                    stroke={c.pending.includes(node) ? "#ffb020" : "#43cfad"}
                    fill="none"
                    strokeWidth={3}
                    strokeDasharray="7 5"
                  />
                );
              })}
            {cfg.xy.map(([x, y], j) => (
              <g
                key={j}
                role="button"
                tabIndex={0}
                aria-label={nodes[j]}
                onKeyDown={(e) => {
                  if (e.key === "Enter") pick(j);
                }}
                onPointerDown={(e) => {
                  pick(j);
                  drag.current = j;
                  if (lab) e.currentTarget.setPointerCapture(e.pointerId);
                }}
                onClick={() => pick(j)}
                transform={"translate(" + x + " " + y + ")"}
                style={{ cursor: "pointer" }}
              >
                <rect
                  x="-76"
                  y="-26"
                  width="152"
                  height="52"
                  rx="9"
                  fill={i === j ? "#184980" : "#152036"}
                  stroke={
                    !lab && region.cascade?.pending.includes(j)
                      ? "#ffb020"
                      : available(j)
                        ? "#00d9ff"
                        : "#ff4d6d"
                  }
                />
                <text textAnchor="middle" fill="white">
                  {nodes[j]}
                </text>
                <text
                  y="17"
                  textAnchor="middle"
                  fontSize="11"
                  fill={available(j) ? "#9fef00" : "#ffb020"}
                >
                  {!lab && region.cascade?.boot[j]
                    ? "BOOTING"
                    : available(j)
                      ? !lab && region.cascade?.pending.includes(j)
                        ? "DEGRADED"
                        : cfg.ip[j]
                      : cfg.off.includes(j)
                        ? "OFF"
                        : "UNREACHABLE"}
                </text>
              </g>
            ))}
          </svg>
          <p>青　接続　　赤　不通　　点線　ログ転送</p>
          {!lab && region.cascade && (
            <p>橙の線　障害の波及　/　緑の線　再照合済み　/　BOOTING　起動中</p>
          )}
          {cfg.log.slice(0, 8).map((v, j) => (
            <div key={j}>{v}</div>
          ))}
        </div>
        <div className="panel">
          <small>{segments[i]}</small>
          <h2>{nodes[i]}</h2>
          <code>
            {cfg.ip[i]} •{" "}
            {[7, 12, 14].includes(i)
              ? "Windows"
              : i < 2 || i === 6
                ? "NetOS"
                : "Linux"}
          </code>
          <p>
            host　{services[i]}-{org + 1}
            <br />
            プロセス　{off ? "停止" : services[i]}
            <br />
            設定　{services[i]}.conf
            <br />
            利用者　operator / 読取専用
            <br />
            通信　{nodes[cfg.parent[i]] || "仮想回線"} → {up ? "OK" : "不通"}
            <br />
            監視　{available(10) && up ? "受信中" : "未受信"}
          </p>
          {fleet ? (
            <p>機器状態　{fleet.status[i]}</p>
          ) : (
            <button
              disabled={
                busy ||
                (!lab && !!(region.cascade?.finish || region.cascade?.boot[i]))
              }
              onClick={() =>
                !lab
                  ? command("power")
                  : save(
                      {
                        off: off
                          ? cfg.off.filter((v) => v !== i)
                          : [...cfg.off, i],
                      },
                      off ? "起動" : "停止",
                    )
              }
            >
              {off ? "起動" : "停止"}
            </button>
          )}
          <details>
            <summary>機器ファイル・通信履歴</summary>
            <code>fleet/{services[i]}/status.log</code>
            {!up ? (
              <p>機器応答なし。設定ファイルは復旧後に確認できます。</p>
            ) : (
              <pre>
                {services[i] +
                  ".conf\naddress=" +
                  cfg.ip[i] +
                  "\nupstream=" +
                  (cfg.ip[cfg.parent[i]] || "simulation") +
                  "\nservice=" +
                  services[i] +
                  "\nrole=operator/read"}
              </pre>
            )}
            {cfg.log
              .filter(
                (v) =>
                  v.includes(nodes[i]) ||
                  (i === 10 && v.includes("監視記録済み")),
              )
              .map((v, n) => (
                <p key={n}>{v}</p>
              ))}
          </details>
          {lab && (
            <form key={i} action={configure}>
              <input name="ip" defaultValue={cfg.ip[i]} />
              {i > 0 && (
                <select name="parent" defaultValue={cfg.parent[i]}>
                  {nodes.map(
                    (v, j) =>
                      i !== j && (
                        <option value={j} key={v}>
                          {v}
                        </option>
                      ),
                  )}
                </select>
              )}
              <button>構成保存</button>
              {err}
            </form>
          )}
          {!lab && (
            <>
              {fleet && duty ? (
                <FleetPanel fleet={fleet} control={duty} busy={busy} />
              ) : (
                <ResponsePanel
                  openSoc={openSoc}
                  org={org}
                  selected={i}
                  busy={busy}
                  operate={operate}
                  range={region}
                />
              )}
              <h3>連携マシン</h3>
              {assignments[org].map((id) => (
                <button
                  key={id}
                  className="evidence"
                  disabled={busy}
                  onClick={() => launch(id)}
                >
                  {id} で調査 →
                </button>
              ))}
            </>
          )}
          <h3>関連演習</h3>
          <button
            onClick={() =>
              launch(
                [
                  "Blackout",
                  "case1",
                  "case5",
                  "case9",
                  "case4",
                  "case6",
                  "Sentinel",
                  "Archive",
                ][org],
              )
            }
          >
            調査に進む →
          </button>
        </div>
      </div>
    </>
  );
}
export default function MapLab({
  duty,
  now,
  receivedAt,
  initialOrg,
  page,
  ranges,
  openSoc,
  operate,
  busy,
  user,
  items,
  runs,
  launch,
}: {
  ranges?: Record<number, Range>;
  now: number;
  duty?: DutyControl;
  receivedAt?: number;
  initialOrg: number;
  page: string;
  user: string;
  items: Item[];
  runs: Record<string, Run>;
  launch: (id: string) => void;
} & Controls) {
  const [org, O] = useState(initialOrg);
  const [standard, normal] = useState(duty?.source?.score !== undefined);
  const [time, tick] = useState(now);
  useEffect(() => {
    if (
      page !== "Cyber Range" ||
      ((!duty?.source || duty.source.score !== undefined) &&
        (!ranges?.[org]?.cascade || ranges[org].cascade?.finish))
    )
      return;
    const start = receivedAt ?? performance.now();
    const t = setInterval(() => {
      if (!document.hidden) tick(now + performance.now() - start);
    }, 500);
    return () => clearInterval(t);
  }, [now, receivedAt, page, ranges, org, duty?.source]);
  const fleet = fleetAt(duty?.source, org, Math.max(time, now));
  const [zoom, Z] = useState(1),
    [query, Q] = useState(""),
    [area, A] = useState(0);
  if (page !== "Cyber City")
    return (
      <>
        <select
          aria-label="企業"
          disabled={busy}
          value={org}
          onChange={(e) => O(+e.target.value)}
        >
          {orgs.map((name, i) => (
            <option key={name} value={i}>
              {name}
            </option>
          ))}
        </select>
        {fleet && (
          <button disabled={busy} onClick={() => normal(!standard)}>
            {standard ? "当番の構成図へ" : "通常の構成図へ"}
          </button>
        )}
        <Network
          duty={duty}
          fleet={standard ? undefined : fleet}
          openSoc={openSoc}
          operate={operate}
          busy={busy}
          ranges={
            ranges?.[org] && page === "Cyber Range"
              ? { [org]: previewRange(org, ranges[org], Math.max(time, now)) }
              : ranges
          }
          key={org + "-" + !!(!standard && fleet)}
          org={org}
          user={user}
          lab={page === "Network Lab"}
          launch={launch}
        />
      </>
    );
  const facilities = [
    [0, 10],
    [1, 2],
    [14, 15],
    [18, 5],
    [7, 40],
    [50, 51],
    [29, 30],
    [35, 36],
    [6, 49],
    [20, 38],
    [3, 4],
    [8, 9],
  ];
  const unlocked = (i: number) =>
    i < 4 ||
    i === 10 ||
    facilities[i].some((j) => runs[items[j].id]) ||
    items.filter((x) => runs[x.id]?.done).length >= (i === 11 ? 5 : 1);
  return (
    <>
      <div className="vb">
        <input
          placeholder="地区・演習を検索"
          onChange={(e) => Q(e.target.value)}
        />
        <button onClick={() => Z(Math.max(0.7, zoom - 0.2))}>−</button>
        <button onClick={() => Z(Math.min(3, zoom + 0.2))}>＋</button>
      </div>
      <div className="panel" style={{ overflow: "auto", maxHeight: 500 }}>
        <svg
          viewBox="0 0 840 460"
          style={{ width: 840 * zoom, display: "block" }}
        >
          {areas.map((name, i) => {
            const x = 110 + (i % 4) * 205,
              y = 80 + Math.floor(i / 4) * 150;
            return (
              <g
                key={name}
                transform={"translate(" + x + " " + y + ")"}
                tabIndex={0}
                role="button"
                onKeyDown={(e) => {
                  if (e.key === "Enter") A(i);
                }}
                onClick={() => A(i)}
                opacity={
                  [name, ...facilities[i].map((j) => items[j].title)]
                    .join(" ")
                    .toLowerCase()
                    .includes(query.toLowerCase())
                    ? 1
                    : 0.2
                }
                style={{ cursor: "pointer" }}
              >
                {i % 4 < 3 && <path d="M88 0H117" stroke="#268bff" />}
                {i < 8 && <path d="M0 54V96" stroke="#268bff" />}
                <rect
                  x="-89"
                  y="-54"
                  width="178"
                  height="108"
                  rx="16"
                  fill={
                    !unlocked(i)
                      ? "#080d16"
                      : area === i
                        ? "#17467b"
                        : "#152036"
                  }
                  stroke={area === i ? "#00d9ff" : "#263951"}
                />
                <path
                  fill="#268bff"
                  d="M-27 -10V-31H-15V-10H-8V-42H8V-10H16V-24H27V-10Z"
                />
                <text textAnchor="middle" y="13" fill="white">
                  {name}
                </text>
                <text textAnchor="middle" y="36" fill="#9fef00">
                  {unlocked(i)
                    ? facilities[i].filter((j) => runs[items[j].id]?.done)
                        .length + " / 2"
                    : "LOCKED"}
                </text>
              </g>
            );
          })}
        </svg>
      </div>
      <h2>{areas[area]}</h2>
      {!unlocked(area) && (
        <p>
          V2演習を{area === 11 ? 5 : 1}
          件クリアすると、この地区から受注できます。
        </p>
      )}
      {facilities[area].map((j) => (
        <button
          className="evidence"
          key={j}
          disabled={!unlocked(area)}
          onClick={() => launch(items[j].id)}
        >
          {items[j].title}　{items[j].story}　{items[j].xp} XP　
          {runs[items[j].id]?.done ? "✓" : runs[items[j].id] ? "進行中" : ""}
        </button>
      ))}
    </>
  );
}
