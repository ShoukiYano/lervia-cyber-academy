import { ReactFlow, Position } from "@xyflow/react";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
} from "recharts";
import { useVirtualizer } from "@tanstack/react-virtual";
import { useRef } from "react";
export function Diagram({ steps }: { steps: string[] }) {
  const shown = steps.filter((x) => !x.startsWith("除外 ")).slice(0, 7);
  const nodes = shown.map((text, i) => ({
    id: String(i),
    position: { x: 0, y: i * 85 },
    sourcePosition: Position.Bottom,
    targetPosition: Position.Top,
    data: { label: text.slice(0, 34) },
    style: {
      width: 200,
      background: "#122139",
      border: "1px solid #268bff",
      color: "#aef1ff",
      overflowWrap: "anywhere" as const,
    },
  }));
  if (!nodes.length) return null;
  return (
    <div style={{ height: Math.min(340, nodes.length * 95) }}>
      <ReactFlow
        key={shown.join()}
        className="dark"
        fitView
        nodes={nodes}
        edges={nodes.slice(1).map((n, i) => ({
          id: "e" + i,
          source: String(i),
          target: n.id,
          animated: true,
        }))}
        nodesDraggable={false}
        nodesConnectable={false}
        zoomOnScroll={false}
      />
    </div>
  );
}
export function Mastery({ data }: { data: { name: string; value: number }[] }) {
  return (
    <article>
      <h3>分野別クリア率（%）</h3>
      <ResponsiveContainer width="100%" height={260}>
        <BarChart data={data}>
          <XAxis dataKey="name" tick={{ fill: "#9db1cb" }} />
          <YAxis domain={[0, 100]} />
          <Tooltip contentStyle={{ background: "#111c2b" }} />
          <Bar
            dataKey="value"
            name="クリア率"
            fill="#268bff"
            radius={[5, 5, 0, 0]}
          />
        </BarChart>
      </ResponsiveContainer>
    </article>
  );
}
export function LogList({
  lines,
  send,
}: {
  lines: string[];
  send: (s: string) => void;
}) {
  const el = useRef<HTMLDivElement>(null);
  const v = useVirtualizer({
    count: lines.length,
    getScrollElement: () => el.current,
    estimateSize: () => 52,
    overscan: 6,
  });
  return (
    <div ref={el} style={{ height: "65vh", overflow: "auto" }}>
      <div style={{ height: v.getTotalSize(), position: "relative" }}>
        {v.getVirtualItems().map((a) => (
          <button
            data-index={a.index}
            ref={v.measureElement}
            key={a.index}
            style={{
              position: "absolute",
              top: a.start,
              width: "100%",
              overflowWrap: "anywhere",
            }}
            onClick={() => send(lines[a.index])}
          >
            {a.index + 1}　{lines[a.index]}
          </button>
        ))}
      </div>
    </div>
  );
}
