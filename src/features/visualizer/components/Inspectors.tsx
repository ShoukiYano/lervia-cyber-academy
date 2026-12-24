import { useState } from "react";
import { lookup } from "../../../../lib/toolkit";
import { analyze, codes, explain as meaning } from "../engine/explain";
import { differences } from "../engine/events";
import { frameAt } from "../engine/playback";
import { NetworkMap, PacketViewer, type ViewProps } from "./NetworkMap";
export const modes = [
  "Live",
  "Network",
  "Packet",
  "Command",
  "File System",
  "Process",
  "HTTP",
  "Authentication",
  "Timeline",
  "Result Analyzer",
  "Before / After",
  "Mission",
];
export function Output({
  screen,
  explain,
}: {
  screen: string;
  explain: ViewProps["explain"];
}) {
  const [limit, L] = useState(2500);
  return (
    <div className="vx-output">
      {screen
        .slice(0, limit)
        .split(/(\s+)/)
        .map((v, j) =>
          !v.trim() ? (
            v
          ) : (
            <button
              key={j}
              title={meaning(v)}
              onClick={() => explain(v + " ・ " + meaning(v))}
            >
              {v}
            </button>
          ),
        )}
      {screen.length > limit && (
        <button onClick={() => L(limit + 2500)}>続きを表示</button>
      )}
    </div>
  );
}
export function Command({ r, explain }: ViewProps) {
  return (
    <div className="vx-row">
      {analyze(r.line).map(({ x, kind, text }, j) => (
        <button
          key={j}
          className={kind}
          title={text}
          onClick={() => explain(x + " ・ " + text)}
        >
          {x}
        </button>
      ))}
    </div>
  );
}
function Flow({ r, i, seek }: ViewProps) {
  return (
    <>
      {r.events
        .filter((e) => e.stage && e.title.startsWith(e.stage.command + " ・ "))
        .map((e, n) => {
          const a = e.stage!;
          return (
            <div
              key={e.id}
              className={"vx-stage " + (i === e.sequence ? "on" : "")}
            >
              {n > 0 && <div className="vx-pipe">↓　{a.inputLines} 行</div>}
              <button onClick={() => seek(e.sequence)}>
                {n + 1}　{a.command} {a.args.join(" ")}　{e.duration} ms
              </button>
              {i >= e.sequence && (
                <>
                  <div className="vx-diff">
                    <pre>
                      入力 {a.inputLines} 行{"\n"}
                      {a.input}
                    </pre>
                    <pre>
                      出力 {a.outputLines} 行{"\n"}
                      {a.error || a.output}
                    </pre>
                  </div>
                  {a.notes.map((t, k) => (
                    <div
                      key={k}
                      className={
                        t === r.events[i].title
                          ? "on"
                          : t.startsWith("一致")
                            ? "good"
                            : ""
                      }
                    >
                      {t}
                    </div>
                  ))}
                </>
              )}
            </div>
          );
        })}
    </>
  );
}
function Diff({ r, i }: ViewProps) {
  const { vm } = frameAt(r, i);
  const fields = [
    ...differences(r.start.tree, vm.tree),
    ...r.events
      .slice(0, i + 1)
      .filter(
        (e) =>
          e.packet?.protocol === "HTTP" && e.source === r.end.network.target,
      )
      .map((e) => ({
        key: "HTTP 応答",
        before: "受信前",
        after: e.packet!.data,
      })),
    ...(["jobs", "network", "cwd", "mask"] as const)
      .filter((k) => JSON.stringify(r.start[k]) !== JSON.stringify(vm[k]))
      .map((key) => ({
        key,
        before: JSON.stringify(r.start[key]),
        after: JSON.stringify(vm[key]),
      })),
  ];
  return (
    <>
      <h4>変更前　→　選択時点</h4>
      {!fields.length && "この時点で環境の変更はありません。"}
      {fields.map((x) => (
        <div key={x.key} className="vx-change">
          <b
            className={
              x.before === undefined
                ? "good"
                : x.after === undefined
                  ? "bad"
                  : "warn"
            }
          >
            {x.key} ・{" "}
            {vm === r.start
              ? "変更前"
              : x.before === undefined
                ? "追加"
                : x.after === undefined
                  ? "削除"
                  : "変更"}
          </b>
          <div className="vx-diff">
            <pre>{x.before ?? "なし"}</pre>
            <pre>{(vm === r.start ? x.before : x.after) ?? "なし"}</pre>
          </div>
        </div>
      ))}
    </>
  );
}
function Files(p: ViewProps) {
  const { r, i, explain } = p,
    { vm } = frameAt(r, i);
  return (
    <>
      <h4>現在地　{vm.cwd}</h4>
      <Diff {...p} />
      <div className="vx-files">
        {Object.keys(vm.tree)
          .sort()
          .map((k) => (
            <div
              key={k}
              style={{ paddingLeft: Math.min(8, k.split("/").length - 2) * 12 }}
            >
              <button
                className={
                  k === vm.cwd
                    ? "on"
                    : r.changes.some((x) => x.key === k)
                      ? "good"
                      : ""
                }
                onClick={() =>
                  explain(
                    k + " ・ " + vm.tree[k].split(" ").slice(0, 2).join(" "),
                  )
                }
              >
                {vm.tree[k].endsWith("📁") ? "▸ " : "└ "}
                {k.split("/").pop() || "/"}
              </button>
            </div>
          ))}
      </div>
    </>
  );
}
function Http({ r, i, seek, explain }: ViewProps) {
  const { packets, event } = frameAt(r, i),
    http = packets.filter((p) => p.category === "HTTP");
  return (
    <>
      <h4>要求と応答 ・ 教材例</h4>
      {http.length > 1 && (
        <div className="vx-diff">
          <pre>要求前　応答なし</pre>
          <pre>
            応答後　{http.at(-1)?.title} ・{" "}
            {http.at(-1)!.timestamp - http[0].timestamp} ms
          </pre>
        </div>
      )}
      {http.map((p) => (
        <div key={p.id}>
          <button onClick={() => seek(p.sequence)}>
            {p.title}　+{p.timestamp - http[0].timestamp} ms
          </button>
          <pre>{p.packet?.data}</pre>
        </div>
      ))}
      {!http.length && <Output screen={event.screen} explain={explain} />}
      {Object.keys(codes).map((code) => (
        <button key={code} onClick={() => explain(codes[code])}>
          {code}
        </button>
      ))}
      <p>
        Cookie
        はブラウザが保存する識別情報です。認証は本人確認、認可はその人に操作を許すかの判断です。
      </p>
    </>
  );
}
function ToolView(p: ViewProps) {
  const { r, i, explain } = p,
    t = lookup(r.cmd),
    { event: e } = frameAt(r, i),
    s = e.screen,
    rows = s.split("\n");
  if (!t) return <Output screen={s} explain={explain} />;
  if (["john", "hashcat"].includes(r.cmd))
    return (
      <>
        <p>入力 → 個別ソルトと組み合わせ → 保存用ハッシュ → 照合</p>
        <p>
          平文を保存せず、同じ入力でも異なる結果になるよう利用者ごとにソルトを変えます。保存には
          Argon2id などの専用方式を使います。
        </p>
        <Output screen={s} explain={explain} />
      </>
    );
  if (r.cmd === "nmap")
    return (
      <>
        <NetworkMap {...p} />
        <div>
          {rows.map((x, j) => (
            <div
              key={j}
              className={
                x.includes("closed") ? "warn" : x.includes("open") ? "good" : ""
              }
            >
              <Output screen={x} explain={explain} />
            </div>
          ))}
        </div>
        <p>{t.defense}</p>
      </>
    );
  if (["ffuf", "gobuster"].includes(r.cmd))
    return (
      <>
        {rows.map((x, j) => (
          <div key={j}>
            └ <Output screen={x.replace(/\//g, " › ")} explain={explain} />
          </div>
        ))}
        {Object.keys(codes).map((k) => {
          const count = rows.filter((x) => x.includes(k)).length;
          return count ? (
            <div key={k}>
              <button onClick={() => explain(codes[k])}>{k}</button>
              <meter max={rows.length} value={count} /> {count} 件
            </div>
          ) : null;
        })}
        <p>{t.defense}</p>
      </>
    );
  if (r.cmd === "burpsuite") return <Http {...p} />;
  if (["wireshark", "tcpdump"].includes(r.cmd))
    return (
      <>
        <PacketViewer {...p} />
        <Output screen={s} explain={explain} />
      </>
    );
  if (["hydra", "wazuh", "suricata"].includes(r.cmd)) {
    const total = (key: string) =>
      rows.reduce(
        (n, row) =>
          n + Number(row.match(new RegExp(key + " *(\\d+)"))?.[1] ?? 0),
        0,
      );
    return (
      <>
        {r.cmd === "hydra" && /失敗 *\d/.test(s) && (
          <h4>
            失敗 {total("失敗")} 件 ・ 成功 {total("成功")} 件 ・{" "}
            {s.includes("ロック") ? "一時ロック" : "ロック記録なし"}
          </h4>
        )}
        {rows.filter(Boolean).map((x, j) => (
          <div key={j}>
            <span className={/失敗|遮断/.test(x) ? "warn" : "good"}>
              {/失敗|遮断/.test(x) ? "要確認" : "記録"}　
            </span>
            {x}
            <meter max={20} value={Number(x.match(/(\d+)(件)?$/)?.[1] ?? 1)} />
          </div>
        ))}
        <p>{t.defense}</p>
      </>
    );
  }
  return (
    <>
      <h4>{t.scene}</h4>
      <Output screen={s} explain={explain} />
      <p>{t.caution}</p>
    </>
  );
}
export function Inspector(p: ViewProps & { mode: string }) {
  const { mode, r, i, seek } = p,
    { event: e, vm } = frameAt(r, i);
  switch (mode) {
    case "Network":
      return <NetworkMap {...p} />;
    case "Packet":
      return <PacketViewer {...p} />;
    case "HTTP":
      return <Http {...p} />;
    case "Command":
      return (
        <>
          <Command {...p} />
          <Flow {...p} />
        </>
      );
    case "File System":
      return <Files {...p} />;
    case "Process":
      return (
        <>
          <h4>PID ・ 仮想プロセス</h4>
          {vm.jobs.map((job) => (
            <pre key={job}>{job}</pre>
          ))}
          <Flow {...p} />
        </>
      );
    case "Timeline":
      return (
        <>
          {r.events.map((x) => (
            <div key={x.id}>
              <button
                className={i === x.sequence ? "on" : ""}
                onClick={() => seek(x.sequence)}
              >
                {x.timestamp} ms　{x.category}　{x.title}　{x.status}
              </button>
            </div>
          ))}
        </>
      );
    case "Before / After":
      return <Diff {...p} />;
    case "Authentication":
      return (
        <>
          <p>本人確認 → 権限確認 → セッション発行 → 期限切れ</p>
          <ToolView {...p} />
        </>
      );
    case "Result Analyzer":
      return <ToolView {...p} />;
  }
  if (e.source || (r.example && !e.screen))
    return (
      <>
        <NetworkMap {...p} />
        {e.packet && <pre>{e.packet.data}</pre>}
      </>
    );
  if (e.category === "COMMAND") return <Command {...p} />;
  if (lookup(r.cmd)) return <ToolView {...p} />;
  if (r.changes.length || r.start.cwd !== r.end.cwd) return <Files {...p} />;
  if (r.cmd === "browser") return <Http {...p} />;
  return <Flow {...p} />;
}
