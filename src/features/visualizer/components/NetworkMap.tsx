import { useState, useMemo } from "react";
import {
  ReactFlow,
  Background,
  MarkerType,
  Controls,
  Position,
} from "@xyflow/react";
import "@xyflow/react/dist/style.css";
import { Monitor, Server, Shield, Radio } from "lucide-react";
import type { Recording } from "../engine/events";
import { frameAt } from "../engine/playback";
import { terms } from "../engine/explain";
export type ViewProps = {
  r: Recording;
  i: number;
  seek: (i: number) => void;
  explain: (text: string) => void;
  light: boolean;
  playing?: boolean;
  answer?: (value: string) => void;
};
const roles = [
  "Lervia Box",
  "Router",
  "Firewall",
  "Switch",
  "Lab Machine",
  "DNS Server",
  "Web Server",
  "Application Server",
  "Database Server",
  "File Server",
  "Monitoring Server",
  "旧倉庫",
];
export function NetworkMap({
  r,
  i,
  light,
  explain,
  answer,
  playing,
}: ViewProps) {
  const [all, A] = useState(false);
  const { nodes, edges } = useMemo(() => {
    const {
      event: e,
      vm: { network: n },
      packets,
    } = frameAt(r, i);
    const extras = r.nodes ?? [];
    const labels = [...roles, ...extras.map((n) => n.host)];
    const ips = [
      n.ip,
      "192.0.2.1",
      "192.0.2.2",
      "192.0.2.3",
      n.target,
      "192.0.2.53",
      "192.0.2.71",
      "192.0.2.72",
      "192.0.2.73",
      "192.0.2.74",
      "192.0.2.75",
      "192.0.2.64",
      ...extras.map((n) => n.ip),
    ];
    const color =
      e.status === "FAILED"
        ? "#ff4d6d"
        : e.packet?.protocol === "DNS"
          ? "#a78bfa"
          : e.status === "WARNING"
            ? "#ffb020"
            : e.source === n.ip
              ? "#00d9ff"
              : "#39ff88";
    const target = e.source === n.ip ? e.destination : e.source;
    const end = target ? ips.indexOf(target) : 4;
    const route = [0, 1, 2, 3, end];
    if (e.destination === n.ip) route.reverse();
    const visible = all
      ? labels.map((_, i) => i)
      : [
          0,
          1,
          2,
          3,
          ...new Set([
            4,
            5,
            end,
            ...extras.map((_, idx) => idx + roles.length),
          ]),
        ];
    const nodes = visible.map((id, index) => {
      const ip = ips[id],
        hot = e.source === ip || e.destination === ip;
      const traffic = packets.filter(
        (x) =>
          x.source === ip || x.destination === ip || [1, 2, 3].includes(id),
      );
      const Icon =
        id === 0
          ? Monitor
          : id === 2
            ? Shield
            : id === 1 || id === 3
              ? Radio
              : Server;
      const stats =
        traffic.length +
        " 件 / " +
        traffic.reduce((s, p) => s + p.packet!.length, 0) +
        " B";
      const machine = extras[id - roles.length];
      const status = machine
        ? machine.running
          ? "稼働"
          : "停止"
        : id === 11
          ? "拒否"
          : id === 0
            ? "稼働"
            : !n.connected
              ? "未接続"
              : id === 4
                ? "稼働・接続"
                : "教材例";
      const pos =
        id < 4
          ? { x: id * 161, y: 108 }
          : {
              x: 644 + Math.floor((index - 4) / 3) * 160,
              y: ((index - 4) % 3) * 113,
            };
      return {
        id: String(id),
        position: pos,
        sourcePosition: e.destination === n.ip ? Position.Left : Position.Right,
        targetPosition: e.destination === n.ip ? Position.Right : Position.Left,
        style: {
          width: 138,
          padding: 5,
          color: "#eaf7ff",
          background: "#0c2135",
          border: "1px solid " + (hot ? color : "#385471"),
          boxShadow: hot && !light ? "0 0 20px " + color + "66" : "none",
        },
        data: {
          ip,
          detail:
            labels[id] +
            (machine ? " ・ " + machine.role : "") +
            " ・ " +
            ip +
            " ・ " +
            (id === 0 ? "Lervia Linux" : id === 4 ? n.host : "仮想 OS") +
            " ・ " +
            status +
            " ・ " +
            stats,
          label: (
            <>
              <Icon size={17} />
              <b>{labels[id]}</b>
              <br />
              {ip}
              <br />
              {status}
              <br />
              {stats}
            </>
          ),
        },
      };
    });
    const edges = visible.slice(1).map((id) => {
      const prev = Math.min(3, id - 1),
        back =
          route.indexOf(id) >= 0 && route.indexOf(id) < route.indexOf(prev);
      const active = !!e.source && route.includes(id),
        stroke = active ? color : "#60768a";
      return {
        id: "e" + id,
        type: "default",
        source: String(back ? id : prev),
        target: String(back ? prev : id),
        animated: active && !light && playing,
        style: {
          stroke,
          strokeWidth: active ? 3 : 1.6,
          strokeDasharray:
            !n.connected || extras[id - roles.length]?.running === false
              ? "4 4"
              : undefined,
        },
        markerEnd: { type: MarkerType.ArrowClosed, color: stroke },
      };
    });
    return { nodes, edges };
  }, [r, i, light, all, playing]);
  const e = r.events[i];
  return (
    <>
      <div className="vx-row">
        <button onClick={() => A(!all)}>{all ? "経路のみ" : "全機器"}</button>
        <span>
          教材経路 ・ {e.source ? e.source + " → " + e.destination : "通信待機"}
        </span>
      </div>
      <div className={"vx-map" + (playing ? "" : " frozen")}>
        <ReactFlow
          key={
            String(all) +
            nodes.length +
            String(e.destination === r.end.network.ip)
          }
          nodes={nodes}
          edges={edges}
          fitView
          minZoom={0.15}
          nodesDraggable={false}
          nodesConnectable={false}
          onNodeClick={(_, node) => {
            explain(node.data.detail);
            answer?.(node.data.ip);
          }}
          onEdgeClick={() => explain(e.description)}
        >
          <Background color="#375471" />
          <Controls showInteractive={false} />
        </ReactFlow>
      </div>
    </>
  );
}
export function PacketViewer(p: ViewProps) {
  const { r, i, seek, explain, answer } = p;
  const [query, Q] = useState(""),
    [protocol, P] = useState(""),
    [status, S] = useState("");
  const packets = frameAt(r, i).packets,
    selected = packets.at(-1);
  const shown = packets.filter(
    (e) =>
      (!protocol || e.packet?.protocol === protocol) &&
      (!status || (status === "異常") === (e.status === "FAILED")) &&
      [e.source, e.destination, e.title, (e.timestamp / 1000).toFixed(2)]
        .join(" ")
        .includes(query),
  );
  return (
    <>
      <div className="vx-row">
        <select
          aria-label="プロトコル"
          value={protocol}
          onChange={(e) => P(e.target.value)}
        >
          <option value="">全方式</option>
          {["DNS", "TCP", "HTTP", "ICMP"].map((t) => (
            <option key={t}>{t}</option>
          ))}
        </select>
        <input
          placeholder="送信元・宛先・時刻"
          value={query}
          onChange={(e) => Q(e.target.value)}
        />
        <select
          aria-label="通信状態"
          value={status}
          onChange={(e) => S(e.target.value)}
        >
          <option value="">全状態</option>
          <option>正常</option>
          <option>異常</option>
        </select>
      </div>
      {!packets.length && (
        <p>通信記録はまだありません。通信教材を再生すると順次表示します。</p>
      )}
      <div className="vx-table">
        <table>
          <thead>
            <tr>
              {[
                "No.",
                "Time",
                "Source",
                "Destination",
                "Protocol",
                "Length",
                "Info",
              ].map((h) => (
                <th key={h}>{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {shown.map((e) => (
              <tr
                key={e.id}
                className={e === selected ? "on" : ""}
                onClick={() => {
                  seek(e.sequence);
                  answer?.(e.packet!.protocol);
                }}
              >
                <td>
                  <button>{packets.indexOf(e) + 1}</button>
                </td>
                <td>{(e.timestamp / 1000).toFixed(2)}</td>
                <td>{e.source}</td>
                <td>{e.destination}</td>
                <td>{e.packet!.protocol}</td>
                <td>{e.packet!.length}</td>
                <td>{e.title}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {selected && (
        <>
          <h4>
            {selected.title} ・ {selected.status}
          </h4>
          {selected.packet!.layers.map((t, n) => (
            <button
              style={{
                color: ["#ffb020", "#67e8f9", "#a78bfa", "#39ff88", "#eee"][n],
              }}
              key={t}
              onClick={() => explain(terms[t])}
            >
              {t}
            </button>
          ))}
          <pre>{selected.packet!.data}</pre>
        </>
      )}
      {Array.from(new Set(shown.map((x) => x.packet!.protocol))).map((t) => {
        const group = shown.filter((e) => e.packet!.protocol === t),
          bytes = group.reduce((a, e) => a + e.packet!.length, 0);
        return (
          <div key={t}>
            {t} ・ {group.length} 件　
            <meter
              max={Math.max(
                1,
                shown.reduce((s, e) => s + e.packet!.length, 0),
              )}
              value={bytes}
            />{" "}
            {bytes} B
          </div>
        );
      })}
    </>
  );
}
