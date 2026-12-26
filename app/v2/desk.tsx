import { useRef, useState } from "react";
import {
  initial,
  execute,
  home,
  type Files,
  type Result,
} from "../../lib/shell";
import { Console } from "../terminal";
import { computeVmDiff, type StateChange } from "../../lib/state-diff";
import { ChangeDiffCard } from "../lesson-slides";
type Props = {
  host: string;
  file: string;
  data: string[];
  user: string;
  extra: Files;
  respond?: (line: string) => Promise<string>;
};
export default function Desk(props: Props) {
  const [clip, copy] = useState(""),
    [split, S] = useState(false),
    [tab, T] = useState(0);
  return (
    <>
      <div className="vb">
        {[0, 1].map((i) => (
          <button key={i} aria-pressed={tab === i} onClick={() => T(i)}>
            端末 {i + 1}
          </button>
        ))}
        <button aria-pressed={split} onClick={() => S(!split)}>
          分割表示
        </button>
      </div>
      {clip && (
        <details>
          <summary>仮想クリップボード</summary>
          <pre>{clip}</pre>
          <button onClick={() => copy("")}>クリア</button>
        </details>
      )}
      <div className={split ? "vpanes" : ""}>
        {[0, 1].map((i) => (
          <div key={i} hidden={!split && i !== tab} style={{ minWidth: 0 }}>
            <Pane {...props} copy={copy} index={i} />
          </div>
        ))}
      </div>
    </>
  );
}
function Pane({
  index,
  copy,
  respond,
  extra,
  host,
  file,
  data,
  user,
}: Props & { index: number; copy: (v: string) => void }) {
  const panel = useRef<HTMLDivElement>(null);
  function capture() {
    const lines = Array.from(
      panel.current?.querySelectorAll<HTMLElement>(".xterm-rows>div") ?? [],
      (el) => el.innerText.trimEnd(),
    );
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(760, ...lines.map((v) => v.length * 18 + 28));
    canvas.height = 60 + lines.length * 24;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.fillStyle = "#080d16";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.font = "16px monospace";
    ctx.fillStyle = "#00d9ff";
    ctx.fillText(
      "STUDY  /  " + host + "  SIM  " + new Date().toISOString(),
      14,
      26,
    );
    ctx.fillStyle = "#eaf2ff";
    lines.forEach((line, i) => ctx.fillText(line, 14, 54 + i * 24));
    const a = document.createElement("a");
    a.download = host + "-terminal.png";
    a.href = canvas.toDataURL();
    a.click();
  }
  const [r, set] = useState<Result>(() => ({
      v: initial({
        ...extra,
        [file]: data.join("\n"),
        "asset.txt": "host=" + host,
      }),
      out: "観測用 Linux 端末 • " + host + " の資料をマウントしました",
      error: "",
      used: [],
      trace: [],
    })),
    [lines, list] = useState<string[]>([]),
    [search, find] = useState("");
  const files = { ...r.v.files };
  for (const k of Object.keys(files))
    if (
      k.startsWith(home + "/fleet/") ||
      ["evidence.txt", "impact.log", "timeline.log", "soc.log"].some(
        (name) => k === home + "/" + name,
      )
    )
      delete files[k];
  for (const [k, val] of Object.entries(extra)) files[home + "/" + k] = val;
  const vm = { ...r.v, files };
  const waiting = useRef(false);
  const [deskChanges, setDeskChanges] = useState<StateChange[] | null>(null);
  async function send(line: string) {
    if (waiting.current) return;
    if (respond && /^soc(?:\s|$)/i.test(line.trim())) {
      waiting.current = true;
      try {
        const out = await respond(line);
        const nextVm = {
          ...vm,
          commandCount: (vm.commandCount ?? 0) + 1,
          history: [...vm.history, line].slice(-100),
        };
        set({
          v: nextVm,
          out,
          error: "",
          trace: [],
          used: [],
        });
        setDeskChanges([
          {
            kind: "modified",
            target: host,
            summary: `SOC コマンド「${line.trim()}」を実行しました`,
          },
        ]);
      } finally {
        waiting.current = false;
      }
    } else {
      const nextResult = execute(vm, line);
      set(nextResult);
      setDeskChanges(computeVmDiff(vm, nextResult.v));
    }
    list([line, ...lines.filter((x) => x !== line)].slice(0, 50));
  }
  return (
    <>
      <div className="vb">
        <button onClick={() => send("cat route.log")}>経路確認</button>
        <button onClick={() => send("cat " + file)}>資料を読む</button>
        <button
          disabled={!r.out && !r.error}
          onClick={() => copy(r.out || r.error)}
        >
          出力をコピー
        </button>
        <button onClick={capture}>端末記録PNG</button>
        <a
          download={host + ".txt"}
          href={
            "data:text/plain;charset=utf-8," +
            encodeURIComponent(r.out || r.error)
          }
        >
          出力保存
        </a>
      </div>
      <div
        ref={panel}
        style={{
          display: "grid",
          gridTemplateColumns: "minmax(0,1fr)",
          height: 345,
        }}
      >
        {[index].map((i) => (
          <div key={i} style={{ minWidth: 0, height: 345 }}>
            <Console
              scope={host + i}
              user={user}
              r={r}
              send={send}
              typing={() => {}}
              ghost=""
            />
          </div>
        ))}
      </div>
      {deskChanges !== null && (
        <div style={{ marginTop: 8 }}>
          <ChangeDiffCard changes={deskChanges} />
        </div>
      )}
      <input
        placeholder="履歴検索"
        value={search}
        onChange={(e) => find(e.target.value)}
      />
      {lines
        .filter((a) => a.includes(search))
        .slice(0, 5)
        .map((l) => (
          <button key={l} onClick={() => send(l)}>
            {l}
          </button>
        ))}
    </>
  );
}
