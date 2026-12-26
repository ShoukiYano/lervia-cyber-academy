import dynamic from "next/dynamic";
import { ctfNumber, isCTF, missionNumber } from "../lib/course";
import { guide } from "../lib/manual";
import { computeVmDiff } from "../lib/state-diff";
import { LessonSlides } from "./lesson-slides";
import {
  readStorageJson,
  readStorageString,
  writeStorageJson,
  writeStorageString,
} from "../lib/safe-storage";
const Diagram = dynamic(() => import("./graphs").then((m) => m.Diagram), {
  ssr: false,
});
const LogList = dynamic(() => import("./graphs").then((m) => m.LogList), {
  ssr: false,
});
import { pack, unpack } from "../lib/snapshots";
import { record } from "./activity";
import { useEffect, useState, useRef } from "react";
import {
  Folder,
  FileText,
  Terminal,
  Globe,
  Undo,
  Redo,
  X,
  Minus,
  Maximize,
  Lightbulb,
  Network,
  Notebook,
  BookOpen,
  Flag,
  Target,
  Home,
  Shield,
  Trash,
} from "lucide-react";
import { get, set } from "idb-keyval";
import { Console, type Props } from "./terminal";
import { Wall } from "./home";
import { all, xp, passed } from "../lib/course";
import {
  initial,
  home,
  base,
  path,
  children,
  commands,
  tokens,
  type Result,
} from "../lib/shell";
const apps = [
  "端末",
  "ファイル",
  "ブラウザ",
  "エディタ",
  "解説",
  "処理可視化",
  "構成",
  "通信",
  "履歴",
  "メモ",
];
const icons = [
  Terminal,
  Folder,
  Globe,
  FileText,
  BookOpen,
  Target,
  Folder,
  Network,
  Undo,
  Notebook,
];
const empty = (v = initial()): Result => ({
  v,
  out: "",
  error: "",
  trace: [],
  used: [],
});
function Player({ steps }: { steps: string[] }) {
  const [i, I] = useState(0),
    [play, P] = useState(true),
    [speed, S] = useState(850);
  useEffect(() => {
    I(0);
    P(true);
  }, [steps]);
  useEffect(() => {
    if (play && i < steps.length - 1) {
      const t = setTimeout(() => I(i + 1), speed);
      return () => clearTimeout(t);
    }
  }, [play, i, speed, steps]);
  return (
    <>
      <div className="row wrap">
        <button onClick={() => I(0)}>↺</button>
        <button onClick={() => I(Math.max(0, i - 1))}>◀</button>
        <button onClick={() => P(!play)}>{play ? "Ⅱ" : "▶"}</button>
        <button onClick={() => I(Math.min(i + 1, steps.length - 1))}>▶|</button>
        <select value={speed} onChange={(e) => S(+e.target.value)}>
          <option value={850}>1×</option>
          <option value={425}>2×</option>
          <option value={1700}>0.5×</option>
        </select>
      </div>
      {!steps.length && <p>コマンドを実行すると処理が始まります。</p>}
      {steps.slice(0, i + 1).map((s, j) => (
        <div className="step" key={j}>
          <small>STEP {j + 1}</small>
          <pre>{s}</pre>
        </div>
      ))}
    </>
  );
}
export function Pane({
  n,
  p,
  line,
  storage,
}: {
  n: number;
  p: Props;
  line: string;
  storage: string;
}) {
  const { r, send } = p,
    { v } = r,
    [file, F] = useState("welcome.txt"),
    [body, B] = useState(""),
    [note, N] = useState(""),
    [query, search] = useState(""),
    [pinned, pin] = useState<string[]>([]);
  useEffect(() => {
    get(storage + "pinned").then((x) => pin(x || []));
  }, [storage]);
  useEffect(() => {
    get(storage + "note").then((x) => N(x || ""));
  }, [storage]);
  if (n === 0) return <Console {...p} />;
  if (n === 14)
    return (
      <>
        <h3>ゴミ箱</h3>
        {Object.keys(v.trash || {}).length
          ? Object.keys(v.trash).map((k) => (
              <button
                key={k}
                className="rowcard"
                onClick={() => send("restore " + JSON.stringify(k))}
              >
                {base(k)} を復元
              </button>
            ))
          : "空です"}
        <p>{r.error}</p>
      </>
    );
  if (n === 1)
    return (
      <>
        <button onClick={() => send("cd ..")}>↑ {v.cwd}</button>
        {children(v).map((k) => {
          const dir = v.files[k] === null;
          return (
            <div className="row" key={k}>
              <button
                className="rowcard ghost"
                onClick={() =>
                  send((dir ? "cd " : "cat ") + JSON.stringify(base(k)))
                }
              >
                {dir ? <Folder color="#268bff" /> : <FileText />}
                {base(k)}
              </button>
              {!dir && (
                <button
                  aria-label={base(k) + " をゴミ箱へ"}
                  onClick={() => send("trash " + JSON.stringify(k))}
                >
                  <Trash />
                </button>
              )}
            </div>
          );
        })}
        <pre>{r.error || r.out}</pre>
      </>
    );
  if (n === 2)
    return (
      <article>
        <code>https://lab.test</code>
        <h2>Station 07</h2>保存された応答データ
        <pre>{v.files[home + "/status.txt"]}</pre>
      </article>
    );
  if (n === 3)
    return (
      <>
        <div className="row wrap">
          <input value={file} onChange={(e) => F(e.target.value)} />
          <button onClick={() => B(v.files[path(v.cwd, file)] || "")}>
            開く
          </button>
          <button
            onClick={() =>
              send(
                "echo '" +
                  body.replaceAll("'", "’") +
                  "' > " +
                  JSON.stringify(file),
              )
            }
          >
            保存
          </button>
        </div>
        <textarea value={body} onChange={(e) => B(e.target.value)} />
        <p>{r.error || v.cwd}</p>
      </>
    );
  if (n === 5)
    return (
      <>
        <Diagram steps={r.trace} />
        <Player steps={r.trace} />
      </>
    );
  if (n === 6)
    return (
      <pre>
        {Object.keys(v.files)
          .sort()
          .map(
            (k) =>
              "  ".repeat(k.split("/").length - 2) +
              "└ " +
              base(k) +
              (k === v.cwd ? " ◀" : ""),
          )
          .join("\n")}
      </pre>
    );
  if (n === 7)
    return (
      <>
        <Diagram steps={network} />
        <Player steps={network} />
        <pre>
          {`
          student 192.0.2.7\n↓ DNS 名前をアドレスに変換\nlab.test 192.0.2.8\n↓
          TCP 接続 → HTTP 応答\n200 OK`}
        </pre>
      </>
    );
  if (n === 8)
    return (
      <>
        <input
          placeholder="履歴検索"
          value={query}
          onChange={(e) => search(e.target.value)}
        />
        <button
          disabled={!v.history.length}
          onClick={() => {
            const next = [...new Set([...pinned, v.history.at(-1)!])].slice(
              -20,
            );
            pin(next);
            set(storage + "pinned", next);
          }}
        >
          最後のコマンドをお気に入りに追加
        </button>
        {pinned.map((c) => (
          <div className="row" key={c}>
            <button onClick={() => send(c)}>★ {c}</button>
            <button
              onClick={() => {
                const next = pinned.filter((v) => v !== c);
                pin(next);
                set(storage + "pinned", next);
              }}
            >
              解除
            </button>
          </div>
        ))}
        <LogList
          lines={v.history.filter((l) => l.includes(query))}
          send={send}
        />
      </>
    );
  if (n === 9)
    return (
      <textarea
        placeholder="学んだことを書き留めよう"
        value={note}
        onChange={(e) => {
          N(e.target.value);
          set(storage + "note", e.target.value);
        }}
      />
    );
  const parts = tokens(line || v.history.at(-1) || p.ghost || "help"),
    c = parts[0];
  const opts: Record<string, string> = {
    i: "大文字と小文字を区別しません",
    n: c === "grep" ? "行番号を表示" : "行数を指定",
    a: "隠しファイルも表示",
    l: c === "wc" ? "行数を集計" : "権限などを詳しく表示",
    d: "元の形式に復元",
    r: "逆方向の処理",
    v: "一致しない行を選択",
    p: "親ディレクトリも作成",
  };
  return (
    <>
      <div className="tag">LIVE GUIDE</div>
      {parts
        .flatMap((x) =>
          x.startsWith("-") ? [...x.slice(1)].map((b) => "-" + b) : [x],
        )
        .map((x, i) => {
          const cmd = Object.hasOwn(commands, x),
            opt = x.startsWith("-"),
            file = x.includes(".") || x.includes("/");
          return (
            <div className="step" key={i}>
              <code
                style={{
                  color: cmd
                    ? ""
                    : opt
                      ? "#ffb020"
                      : file
                        ? "#b898ff"
                        : "#39ff88",
                }}
              >
                {x}
              </code>
              <div>
                {cmd
                  ? commands[x]
                  : opt
                    ? opts[x[1]] || "オプション"
                    : x === "|"
                      ? "左の出力を右の入力へ渡します"
                      : x === ">"
                        ? "結果をファイルに保存"
                        : file
                          ? "操作するパス"
                          : !i
                            ? "コマンド名を入力中"
                            : c === "grep"
                              ? "探す文字列"
                              : "処理に渡す値"}
              </div>
            </div>
          );
        })}
      {c && Object.hasOwn(commands, c) && (
        <details>
          <summary>操作例と関連コマンド</summary>
          <pre>{guide(c).example}</pre>
          <p>{guide(c).read}</p>
          <small>{guide(c).related}</small>
          <pre>
            {all
              .filter((a) => a.example.split(" ")[0] === c)
              .map((a) => a.example)
              .join("\n") || "man " + c}
          </pre>
          <p>
            {["grep", "wc", "uniq", "sort", "cat", "tail", "head"].includes(c)
              ? "cat → grep → wc の順で、内容を読む・絞る・数える操作を組み合わせられます。"
              : "pwd で現在地を調べ、ls で対象の名前を確認します。"}
          </p>
        </details>
      )}
      <small>現在地</small>
      <pre>{v.cwd}</pre>
      {r.error ? (
        <p className="error">{r.error}</p>
      ) : (
        <p>
          終了値 {v.status}　{v.status ? "一致なし" : "正常"}
          <br />
          一覧にない場合は ls -a で隠しファイルも確認しましょう。
        </p>
      )}
      <h3>処理の流れ</h3>
      <Player steps={r.trace} />
    </>
  );
}
const network = [
  "student → DNS : lab.test",
  "DNS → student : 192.0.2.8",
  "TCP 接続の確立",
  "GET / → lab.test",
  "HTTP 200 OK → student",
];
type Win = {
  id: number;
  n: number;
  x: number;
  y: number;
  min: boolean;
  max: boolean;
  split?: "left" | "right";
  space: number;
};
export function Desktop({
  tools = false,
  user = "guest",
  render,
  go,
}: {
  tools?: boolean;
  user?: string;
  render: (n: number) => React.ReactNode;
  go: (x: number) => void;
}) {
  const [wins, W] = useState<Win[]>([]),
    [space, S] = useState(1),
    [time, T] = useState(""),
    [menu, M] = useState(false);
  useEffect(() => {
    const t = setInterval(() => T(new Date().toLocaleTimeString()), 1000);
    return () => clearInterval(t);
  }, []);
  const [wallpaper, paint] = useState(0),
    [alerts, notify] = useState<string[]>([]);
  const [volume, V] = useState(0);
  const volKey = "volume:" + user,
    wallKey = "vl:wall:" + user,
    posKey = (n: number) => "pos:" + user + ":" + n;
  useEffect(() => {
    V(Number(readStorageString(volKey, "0")) || 0);
    paint(Number(readStorageString(wallKey, "0")) || 0);
  }, [volKey, wallKey]);
  function open(n: number) {
    if (volume) {
      const ctx = new AudioContext(),
        osc = ctx.createOscillator(),
        gain = ctx.createGain();
      gain.gain.value = volume / 1500;
      osc.connect(gain).connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.07);
      osc.onended = () => ctx.close();
    }
    if (n === 13) {
      location.assign("/tools");
      return;
    }
    if (!tools && n >= 10 && n < 14) {
      go([0, 3, 4, 7][n - 10]);
      return;
    }
    notify((old) =>
      [
        new Date().toLocaleTimeString() +
          "  " +
          appName(n) +
          " を起動　WS " +
          space,
        ...old,
      ].slice(0, 25),
    );
    const pos = readStorageJson<{ x?: number; y?: number } | null>(
      posKey(n),
      null,
    );
    W([
      ...wins,
      {
        id: Date.now(),
        n,
        x: pos?.x ?? Math.min(120 + wins.length * 25, innerWidth * 0.22),
        y: pos?.y ?? 80 + wins.length * 24,
        min: false,
        max: false,
        space,
      },
    ]);
    M(false);
  }
  const patch = (w: Win, a: Partial<Win>) =>
    W((old) => [...old.filter((b) => b.id !== w.id), { ...w, ...a }]);
  const list = tools
    ? [0, 1, 2, 3, 7, 5, 4, 9, 8, 6, 13, 14]
    : [0, 1, 2, 3, 14, 4, 7, 9, 8, 10, 11, 12, 13];
  const appName = (n: number) =>
    tools
      ? [
          "端末",
          "ファイル",
          "ブラウザ",
          "エディタ",
          "コマンド図鑑",
          "ログ",
          "モニター",
          "通信",
          "履歴",
          "メモ",
          "",
          "",
          "",
          "ツール",
          "ゴミ箱",
        ][n]
      : apps[n] || ["Home", "Missions", "CTF", "Tools", "ゴミ箱"][n - 10];
  const buttons = list.map((n) => {
    const Icon = [...icons, Home, Target, Flag, Shield, Trash][n];
    return (
      <button
        key={n}
        className="ghost"
        onDoubleClick={() => open(n)}
        onClick={() => {
          if (menu || innerWidth < 920) open(n);
        }}
      >
        <Icon />
        {appName(n)}
      </button>
    );
  });
  return (
    <div
      className="desk"
      onContextMenu={(e) => {
        e.preventDefault();
        M(!menu);
      }}
    >
      {wallpaper ? (
        <div
          aria-hidden
          style={{
            position: "absolute",
            inset: 0,
            pointerEvents: "none",
            background:
              wallpaper === 1
                ? "radial-gradient(ellipse at 75% 30%,#0c5563,#071527 70%)"
                : "linear-gradient(125deg,#0b1328,#3d2360)",
          }}
        />
      ) : (
        <Wall />
      )}
      <nav>
        <button onClick={() => M(!menu)}>◆ Apps</button>
        {icons.slice(0, 4).map((Icon, n) => (
          <button key={n} onClick={() => open(n)}>
            <Icon />
          </button>
        ))}
        <button aria-label="ゴミ箱を開く" onClick={() => open(14)}>
          <Trash />
        </button>
        {[1, 2].map((k) => (
          <button
            className={space === k ? "active" : ""}
            key={k}
            onClick={() => S(k)}
          >
            {k}
          </button>
        ))}
        {wins
          .filter((w) => w.space === space)
          .map((w) => (
            <button key={w.id} onClick={() => patch(w, { min: !w.min })}>
              {appName(w.n)}
            </button>
          ))}
        <label className="push row">
          音量
          <input
            aria-label="起動音"
            type="range"
            style={{ width: 90 }}
            value={volume}
            onChange={(e) => {
              V(+e.target.value);
              writeStorageString(volKey, e.target.value);
            }}
          />
          {volume}
        </label>
        <code>{time}</code>
      </nav>
      <div className="icons">{buttons}</div>
      {menu && (
        <div
          className="card"
          style={{
            position: "absolute",
            top: 55,
            zIndex: 999,
            overflow: "auto",
            maxHeight: "85%",
          }}
        >
          <details>
            <summary>タスクマネージャー　{wins.length} 件</summary>
            <p>
              教材用の仮想値　CPU {Math.min(100, 3 + wins.length * 4)}%　RAM{" "}
              {512 + wins.length * 64} MB
            </p>
            {wins.map((w) => (
              <div className="row" key={w.id}>
                <button
                  onClick={() => {
                    S(w.space);
                    patch(w, { min: false });
                    M(false);
                  }}
                >
                  {w.space}　{appName(w.n)}
                </button>
                <button
                  onClick={() => W((old) => old.filter((v) => v.id !== w.id))}
                >
                  終了
                </button>
              </div>
            ))}
          </details>
          <button onClick={() => location.assign("/v2")}>Academy V2</button>
          <details>
            <summary>通知センター　{alerts.length}</summary>
            {alerts.map((v, i) => (
              <p key={i}>{v}</p>
            ))}
            <button onClick={() => notify([])}>通知を消去</button>
          </details>
          <label>
            壁紙　
            <select
              aria-label="壁紙"
              value={wallpaper}
              onChange={(e) => {
                paint(+e.target.value);
                writeStorageString(wallKey, e.target.value);
              }}
            >
              <option value={0}>Study</option>
              <option value={1}>深海</option>
              <option value={2}>夕暮れ</option>
            </select>
          </label>
          {buttons}
        </div>
      )}
      {wins.map((w, i) => (
        <div
          key={w.id}
          className="win"
          onPointerDown={(e) => {
            if (!(e.target as Element).closest("button")) patch(w, {});
          }}
          style={{
            display: w.min || w.space !== space ? "none" : "flex",
            zIndex: i + 1,
            ...(w.split
              ? {
                  left: w.split === "left" ? 0 : "50%",
                  top: 60,
                  width: "50%",
                  height: "calc(100% - 60px)",
                }
              : w.max
                ? {
                    left: 0,
                    top: 60,
                    width: "100%",
                    height: "calc(100% - 60px)",
                  }
                : {
                    left: "clamp(0px," + w.x + "px,max(100% - 650px,22%))",
                    top: "clamp(58px," + w.y + "px,35%)",
                    width: "min(650px,78%)",
                    height: "65%",
                  }),
          }}
        >
          <div
            className="bar row"
            onPointerDown={(e) => {
              if ((e.target as Element).closest("button")) return;
              const x = e.clientX,
                y = e.clientY;
              e.currentTarget.setPointerCapture(e.pointerId);
              e.currentTarget.onpointermove = (a) => {
                const pos = {
                  x: Math.max(
                    0,
                    Math.min(innerWidth - 180, w.x + a.clientX - x),
                  ),
                  y: Math.max(
                    52,
                    Math.min(innerHeight - 135, w.y + a.clientY - y),
                  ),
                };
                patch(w, pos);
                writeStorageJson(posKey(w.n), pos);
              };
              const handle = e.currentTarget;
              handle.onpointerup = () => {
                handle.onpointermove = null;
              };
            }}
          >
            {appName(w.n)}
            <div className="push" />
            <button onClick={() => patch(w, { min: true })}>
              <Minus />
            </button>
            <button onClick={() => patch(w, { split: "left" })}>◧</button>
            <button onClick={() => patch(w, { split: "right" })}>◨</button>
            <button onClick={() => patch(w, { max: !w.max, split: undefined })}>
              <Maximize />
            </button>
            <button onClick={() => W(wins.filter((a) => a.id !== w.id))}>
              <X />
            </button>
          </div>
          <div className={w.n ? "pane" : "stack"} style={{ minHeight: 0 }}>
            {render(w.n)}
          </div>
        </div>
      ))}
    </div>
  );
}
function guestKey() {
  const id = localStorage.getItem("lab-browser") || crypto.randomUUID();
  localStorage.setItem("lab-browser", id);
  return id;
}
export function Lab({
  id,
  desk,
  user,
  token,
  go,
  award,
}: {
  id: number;
  desk: boolean;
  user: string;
  token: string;
  go: (x: number) => void;
  award: (i: number, h: number, count: number, seconds: number) => number;
}) {
  const m = all[id],
    storage = user + ":lab:" + id;
  const [states, A] = useState([empty()]),
    [index, I] = useState(0),
    [ticket, K] = useState(""),
    [flag, F] = useState(""),
    [msg, M] = useState(""),
    [line, L] = useState(""),
    [tab, T] = useState(0),
    [side, S] = useState(4),
    [hint, H] = useState(0),
    [intro, setIntro] = useState(Boolean(m && !desk)),
    [left, B] = useState(m ? 23 : 0),
    [right, R] = useState(26),
    [done, D] = useState(-1),
    [seconds, U] = useState(0),
    [ready, Q] = useState(false),
    [reset, Z] = useState(0),
    [mobilePane, setMobilePane] = useState<"mission" | "terminal" | "guide">(
      "terminal",
    ),
    [mobileBriefOpen, setMobileBriefOpen] = useState(false);
  const sessions = useRef<Record<number, Result>>({});
  const worker = useRef<Worker | null>(null),
    busy = useRef(false),
    r = states[index],
    ctf = isCTF(id);
  const api = async (data: object) => {
    const res = await fetch("/api/grade", {
      method: "POST",
      headers: token
        ? { Authorization: "Bearer " + token }
        : { "x-study-session": guestKey() },
      body: JSON.stringify({ i: id, ...data }),
    });
    if (!res.ok)
      throw Error(
        res.status === 429
          ? "送信が集中しています。1分後に再試行してください。"
          : "採点に失敗しました",
      );
    return res.json();
  };
  useEffect(() => {
    let live = true;
    const w = new Worker(new URL("../lib/worker.ts", import.meta.url));
    worker.current = w;
    async function load() {
      const saved = reset ? null : await get(storage);
      const data = ctf && !saved ? await api({}) : null;
      if (!live) return;
      const loadedStates = saved?.states
        ? unpack(saved.states)
        : [
            empty(
              initial(data?.files, {
                modes: data?.modes,
                trash: data?.trash,
                env: data?.env,
              }),
            ),
          ];
      A(loadedStates);
      if (loadedStates.length > 1) setIntro(false);
      I(saved?.index || 0);
      K(saved?.ticket || data?.ticket || "");
      H(saved?.hint || 0);
      U(saved?.seconds || 0);
      Q(true);
    }
    load().catch((e) => M(e.message));
    return () => {
      live = false;
      w.terminate();
    };
  }, [reset]);
  useEffect(() => {
    if (!ready) return;
    set(storage, { states: pack(states), index, ticket, hint, seconds }).catch(
      () => M("保存できません"),
    );
  }, [ready, states, index, ticket, hint, Math.floor(seconds / 15)]);
  useEffect(() => {
    if (ready && done < 0) {
      const t = setInterval(
        () =>
          U((x) =>
            ctf
              ? Math.floor((Date.now() - Number(ticket.split(".")[0])) / 1000)
              : x + 1,
          ),
        1000,
      );
      return () => clearInterval(t);
    }
  }, [ready, done, ticket]);
  async function grade(lines: string[]) {
    try {
      const data = await api(ctf ? { ticket, flag } : { lines });
      if (ctf) record(user, id, data.ok ? "correct" : "wrong");
      if (data.ok) {
        D(award(id, hint, lines.length, seconds));
        M("");
      } else if (ctf) M("不正解または時間切れ");
    } catch (e) {
      M(String(e));
    }
  }
  function switchTab(j: number) {
    if (busy.current) return;
    sessions.current[session] = r;
    const target = sessions.current[j] || empty();
    const { cwd, env, history, status, mask } = target.v;
    const active = {
      ...target,
      v: {
        ...r.v,
        cwd: r.v.files[cwd] === null ? cwd : home,
        env,
        history,
        status,
        mask,
      },
    };
    A([...states.slice(0, index), active]);
    choose(j);
    L("");
  }
  function send(s: string) {
    const w = worker.current;
    if (!w || busy.current) return;
    busy.current = true;
    const start = performance.now();
    w.onmessage = (e) => {
      if (performance.getEntriesByName("virtual-command").length >= 512)
        performance.clearMeasures("virtual-command");
      performance.measure("virtual-command", { start });
      busy.current = false;
      const a: Result = e.data;
      record(user, id, a.error ? "error" : "command");
      const next = [...states.slice(0, index + 1), a].slice(-25);
      A(next);
      I(next.length - 1);
      L("");
      if (m && !ctf && passed(id, a)) {
        if (token) grade(a.v.history.slice(-50));
        else D(award(id, hint, a.v.history.length, seconds));
      }
    };
    w.postMessage({ line: s, v: r.v });
  }
  function restart() {
    sessions.current = {};
    choose(0);
    add(1);
    Q(false);
    Z(reset + 1);
    D(-1);
    M("");
    F("");
    T(0);
    busy.current = false;
  }
  const [session, choose] = useState(0),
    [tabs, add] = useState(1),
    [replay, play] = useState(false),
    [opacity, shade] = useState(96);
  useEffect(() => {
    if (replay) {
      if (index === states.length - 1) {
        play(false);
        return;
      }
      const timer = setTimeout(() => I(index + 1), 900);
      return () => clearTimeout(timer);
    }
  }, [replay, index, states.length]);
  const render = (n: number, j = session) => (
    <Pane
      key={n}
      n={n}
      p={{
        user,
        scope: "mission-" + id + "-" + j,
        mission: id,
        lesson: m?.title ?? "自由練習",
        r: j === session ? r : sessions.current[j] || r,
        send,
        typing: j === session ? L : () => {},
        ghost: "",
      }}
      line={line}
      storage={storage}
    />
  );
  const grip = (a: boolean) => (
    <div
      className="grip"
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture(e.pointerId);
      }}
      onPointerMove={(e) => {
        if (e.buttons)
          (a ? B : R)(
            Math.max(
              15,
              Math.min(
                35,
                ((a ? e.clientX : innerWidth - e.clientX) * 100) / innerWidth,
              ),
            ),
          );
      }}
    />
  );
  if (!ready)
    return (
      <article>
        {msg || "仮想環境を起動中…"}
        {msg && <button onClick={restart}>再試行</button>}
      </article>
    );
  if (desk) return <Desktop user={user} render={render} go={go} />;
  const cmd = m?.example.split(" ")[0];
  if (m && intro) {
    return (
      <LessonSlides
        code={
          (ctf ? "CTF " : "MISSION ") +
          String(ctf ? ctfNumber(id) : missionNumber(id)).padStart(3, "0")
        }
        title={m.title}
        story={m.story}
        cmd={cmd || ""}
        isCtf={ctf}
        onStart={() => setIntro(false)}
      />
    );
  }
  const stepChanges =
    index > 0 ? computeVmDiff(states[index - 1]?.v, r.v) : [];
  const missionChanges =
    states.length > 1 ? computeVmDiff(states[0]?.v, r.v) : [];
  const detectedFlag = ctf
    ? (r.out.match(/STUDY\{\w+\}/g) || []).at(-1) || ""
    : "";
  return (
    <div className="lab" data-mobile-pane={mobilePane}>
      <div className="mobile-lab-tabs" role="tablist" aria-label="演習画面切替">
        {m && (
          <button
            type="button"
            role="tab"
            aria-selected={mobilePane === "mission"}
            className={mobilePane === "mission" ? "active" : "ghost"}
            onClick={() => {
              if (!left) B(23);
              setMobilePane("mission");
            }}
          >
            <Flag size={15} />
            {ctf ? "問題・FLAG" : "問題・ヒント"}
          </button>
        )}
        <button
          type="button"
          role="tab"
          aria-selected={mobilePane === "terminal"}
          className={mobilePane === "terminal" ? "active" : "ghost"}
          onClick={() => setMobilePane("terminal")}
        >
          <Terminal size={15} />
          端末
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={mobilePane === "guide"}
          className={mobilePane === "guide" ? "active" : "ghost"}
          onClick={() => {
            if (!right) R(26);
            setMobilePane("guide");
          }}
        >
          <BookOpen size={15} />
          解説・履歴
        </button>
      </div>
      {left > 0 && m && (
        <>
          <div className="side side-mission" style={{ width: left + "%" }}>
            <div className="tag">
              {ctf ? "CTF" : "MISSION"} /{" "}
              {String(ctf ? ctfNumber(id) : missionNumber(id)).padStart(3, "0")}
            </div>
            <h2>{m.title}</h2>
            <code>
              {xp(id)} XP　
              {ctf
                ? Math.max(0, 900 - seconds) + " 秒"
                : id < 11
                  ? "Easy"
                  : "Normal"}
            </code>
            <h3>任務</h3>
            <p>{m.story}</p>
            <small>{ctf ? m.chapter : "学習目標　" + commands[cmd]}</small>
            <article>○ {ctf ? "FLAG を提出" : "端末で課題を達成"}</article>
            {ctf && (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  grade(r.v.history);
                }}
              >
                <input
                  placeholder="STUDY{...}"
                  value={flag}
                  onChange={(e) => F(e.target.value)}
                />
                <button className="primary">FLAG 提出</button>
              </form>
            )}
            <p className="error">{msg}</p>
            <button onClick={() => setIntro(true)}>解説スライドを見返す</button>
            <p />
            <button disabled={hint >= 5} onClick={() => H(hint + 1)}>
              <Lightbulb />
              ヒント {hint}/5
            </button>
            {[
              guide(cmd).read,
              "確認する場所 " +
                r.v.cwd +
                " / " +
                (m.example.split(" ").find((a) => a.includes(".")) || "ホーム"),
              cmd,
              guide(cmd).example,
              m.example + " → " + commands[cmd],
            ]
              .slice(0, hint)
              .map((a, j) => (
                <pre key={j}>
                  {j + 1}. {a}
                </pre>
              ))}
            <p />
            <button onClick={restart}>ミッションリセット</button>
          </div>
          {grip(true)}
        </>
      )}
      <div
        className="middle"
        style={{ background: "rgba(5,11,20," + opacity / 100 + ")" }}
      >
        {m && (
          <div className="mobile-mission-bar">
            <div className="row" style={{ gap: 6 }}>
              <button
                type="button"
                className="ghost"
                style={{
                  flex: 1,
                  justifyContent: "flex-start",
                  padding: "4px 6px",
                  fontSize: 12,
                  overflow: "hidden",
                  textOverflow: "ellipsis",
                  whiteSpace: "nowrap",
                }}
                onClick={() => setMobileBriefOpen((v) => !v)}
              >
                <code>
                  {ctf ? "CTF" : "M"}
                  {String(ctf ? ctfNumber(id) : missionNumber(id)).padStart(
                    3,
                    "0",
                  )}
                </code>
                <span
                  style={{
                    overflow: "hidden",
                    textOverflow: "ellipsis",
                    whiteSpace: "nowrap",
                  }}
                >
                  {m.title}
                </span>
                <small className="push">
                  {mobileBriefOpen ? "▲閉じる" : "▼任務"}
                </small>
              </button>
              {detectedFlag && (
                <button
                  type="button"
                  className="primary"
                  style={{ padding: "4px 8px", fontSize: 11, flexShrink: 0 }}
                  onClick={() => {
                    F(detectedFlag);
                    setMobileBriefOpen(true);
                  }}
                >
                  FLAGセット
                </button>
              )}
            </div>
            {mobileBriefOpen && (
              <div className="mobile-mission-body">
                <p style={{ margin: "6px 0", fontSize: 12 }}>{m.story}</p>
                {ctf && (
                  <form
                    className="row"
                    style={{ gap: 6 }}
                    onSubmit={(e) => {
                      e.preventDefault();
                      grade(r.v.history);
                    }}
                  >
                    <input
                      style={{ flex: 1, minWidth: 0, padding: "6px 8px" }}
                      placeholder="STUDY{...}"
                      value={flag}
                      onChange={(e) => F(e.target.value)}
                    />
                    <button className="primary" style={{ padding: "6px 10px" }}>
                      提出
                    </button>
                  </form>
                )}
                {msg && (
                  <small className="error" style={{ display: "block", marginTop: 4 }}>
                    {msg}
                  </small>
                )}
              </div>
            )}
          </div>
        )}
        <nav className="lab-app-nav">
          {m && (
            <button
              className="desktop-only"
              onClick={() => B(left ? 0 : 23)}
            >
              ◧
            </button>
          )}
          {icons.slice(0, 4).map((Icon, i) => (
            <button
              key={i}
              className={tab === i ? "active" : ""}
              onClick={() => T(i)}
            >
              <Icon />
              {apps[i]}
            </button>
          ))}
          <button
            className="desktop-only"
            onClick={() => R(right ? 0 : 26)}
          >
            ◨
          </button>
          <button
            className="desktop-only"
            onClick={() => {
              B(0);
              R(0);
              T(0);
            }}
          >
            <Maximize />
          </button>
        </nav>
        <nav
          className="desktop-only"
          style={{ display: tab ? "none" : "flex", background: "#0b1421" }}
        >
          {Array.from({ length: tabs }, (_, j) => (
            <button
              className={session === j ? "active" : ""}
              key={j}
              onClick={() => switchTab(j)}
            >
              student : {j + 1}
            </button>
          ))}
          <button
            disabled={tabs >= 4}
            onClick={() => {
              switchTab(tabs);
              add(tabs + 1);
            }}
          >
            ＋
          </button>
          <input
            className="push"
            style={{ width: 100 }}
            title="背景の濃さ"
            type="range"
            min={20}
            max={100}
            value={opacity}
            onChange={(e) => shade(+e.target.value)}
          />
        </nav>
        {Array.from({ length: tabs }, (_, j) => (
          <div
            key={j}
            className="stack"
            style={{
              display: tab || session !== j ? "none" : "flex",
              minHeight: 0,
            }}
          >
            {render(0, j)}
          </div>
        ))}
        {tab !== 0 && <div className="pane">{render(tab)}</div>}
        <nav className="lab-bottom-nav">
          <button disabled={!index} onClick={() => I(index - 1)}>
            <Undo />
          </button>
          <button
            disabled={index === states.length - 1}
            onClick={() => I(index + 1)}
          >
            <Redo />
          </button>
          <button
            className="desktop-only"
            disabled={states.length < 2}
            onClick={() => {
              if (!replay) I(0);
              play(!replay);
            }}
          >
            {replay ? "停止" : "Replay"}
          </button>
          <button
            className="desktop-only"
            onClick={() => set(storage + "snap", r)}
          >
            Snapshot
          </button>
          <button
            className="desktop-only"
            onClick={async () => {
              const s = await get(storage + "snap");
              if (s) {
                A([s]);
                I(0);
              } else M("保存なし");
            }}
          >
            Restore
          </button>
          {!m ? (
            <button onClick={restart}>Reset</button>
          ) : (
            <button className="desktop-only" onClick={() => setIntro(true)}>
              解説スライド
            </button>
          )}
          <small>{msg || r.v.cwd}</small>
        </nav>
      </div>
      {right > 0 && (
        <>
          {grip(false)}
          <div className="side side-guide" style={{ width: right + "%" }}>
            <nav>
              {apps.slice(4).map((a, i) => (
                <button
                  key={a}
                  className={side === i + 4 ? "active" : ""}
                  onClick={() => S(i + 4)}
                >
                  {a}
                </button>
              ))}
            </nav>
            <p />
            {index > 0 && (
              <article
                style={{
                  padding: 12,
                  marginBottom: 12,
                  borderColor: stepChanges.length ? "#39ff88" : "#243b55",
                  background: "#0a1728",
                }}
              >
                <div className="tag" style={{ marginBottom: 6 }}>
                  直前の変化（BEFORE → AFTER）
                </div>
                {stepChanges.length === 0 ? (
                  <small>
                    システムの状態は変更されていません（閲覧・確認コマンド）。
                  </small>
                ) : (
                  <ul style={{ margin: 0, paddingLeft: 18, fontSize: 12 }}>
                    {stepChanges.map((ch, idx) => (
                      <li key={idx} style={{ margin: "4px 0", color: "#d6f5e3" }}>
                        {ch.summary}
                      </li>
                    ))}
                  </ul>
                )}
              </article>
            )}
            {render(side)}
          </div>
        </>
      )}
      {done >= 0 && (
        <dialog
          ref={(d) => {
            if (d && !d.open) d.showModal();
          }}
          onCancel={() => D(-1)}
        >
          <div className="tag">MISSION COMPLETE</div>
          <h2>{m.title}</h2>
          <h1 className="green">+{done} XP</h1>
          {seconds} 秒 ・ {r.v.history.length} コマンド ・ ヒント {hint} 回
          <pre>{m.example}</pre>
          <p>{commands[cmd]}</p>
          {missionChanges.length > 0 && (
            <div
              style={{
                border: "1px solid #2f855a",
                background: "#0a2018",
                borderRadius: 8,
                padding: 12,
                margin: "12px 0",
              }}
            >
              <div className="tag" style={{ marginBottom: 6 }}>
                システム内で起きた変化（BEFORE → AFTER）
              </div>
              <ul style={{ margin: 0, paddingLeft: 18, fontSize: 13 }}>
                {missionChanges.map((ch, idx) => (
                  <li key={idx} style={{ margin: "4px 0", color: "#d6f5e3" }}>
                    {ch.summary}
                  </li>
                ))}
              </ul>
            </div>
          )}
          <div className="row">
            <button onClick={restart}>復習</button>
            <button
              className="primary"
              onClick={() =>
                go(
                  id === 29 || id === 39 || id === all.length - 1
                    ? 0
                    : 101 + id,
                )
              }
            >
              次へ →
            </button>
          </div>
        </dialog>
      )}
    </div>
  );
}
