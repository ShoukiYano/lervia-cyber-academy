import dynamic from "next/dynamic";
import type { Input } from "../src/features/visualizer/engine/events";
import { useEffect, useRef, useState } from "react";
import { toolkit } from "../lib/toolkit";
import { complete, home, type Result } from "../lib/shell";
import { isLesson, replay, replayNames } from "../lib/replay";
import type { ILink, Terminal } from "@xterm/xterm";
const Viewer = dynamic(
  () => import("../src/features/visualizer/components/VisualizerPanel"),
  { ssr: false },
);
export type Props = {
  scope?: string;
  nodes?: Input["nodes"];
  user?: string;
  lesson?: string;
  mission?: number;
  r: Result;
  send: (line: string) => void;
  typing: (s: string) => void;
  ghost: string;
  openTool?: (name: string) => void;
};
export type Frame = {
  line: string;
  screen: string;
  cwd: string;
  failed: boolean;
  locked: boolean;
  size: number;
  step: string;
  select: (text: string) => void;
};
export function Console(props: Props) {
  const [open, O] = useState(false),
    [input, I] = useState<Input>();
  return (
    <>
      <Raw {...props} capture={I} launch={() => O(true)} />
      {open && (
        <Viewer
          context={props}
          input={input}
          close={() => {
            I(undefined);
            O(false);
          }}
          terminal={(frame) => <Raw {...props} frame={frame} capture={I} />}
        />
      )}
    </>
  );
}
export function BrowserReplay({
  context,
  url,
  body,
  service,
}: {
  context: Props;
  url: string;
  body: string;
  service?: import("../lib/labs/operations").Health;
}) {
  const [input, I] = useState<Input>();
  return (
    <>
      <button
        onClick={() =>
          I({
            line: "GET " + url,
            page: { url, body, service },
            nodes: context.nodes,
            before: context.r.v,
            result: context.r,
            sessionId: context.scope ?? "browser",
          })
        }
      >
        通信を可視化
      </button>
      {input && (
        <Viewer
          context={context}
          input={input}
          close={() => I(undefined)}
          terminal={(frame) => <Raw {...context} frame={frame} capture={I} />}
        />
      )}
    </>
  );
}
function Raw(
  props: Props & {
    frame?: Frame;
    capture: (i: Input) => void;
    launch?: () => void;
  },
) {
  const paint = useRef<() => void>(() => {});
  useEffect(
    () => paint.current(),
    [
      props.frame?.step,
      props.frame?.line,
      props.frame?.screen,
      props.frame?.cwd,
      props.frame?.failed,
      props.frame?.locked,
      props.frame?.size,
    ],
  );
  const refresh = useRef<() => void>(() => {});
  useEffect(() => refresh.current(), [props.ghost]);
  const el = useRef<HTMLDivElement>(null),
    ref = useRef(props),
    term = useRef<Terminal | null>(null),
    inject = useRef<(d: string) => void>(() => {}),
    submitDirect = useRef<(line: string) => void>(() => {});
  const [mobileInput, setMobileInput] = useState("");
  const [mobileHistIdx, setMobileHistIdx] = useState(-1);
  const mobileInputRef = useRef<HTMLInputElement>(null);
  ref.current = props;
  useEffect(() => {
    let live = true;
    const observer = new ResizeObserver(() => {});
    let cleanup = () => observer.disconnect();
    Promise.all([import("@xterm/xterm"), import("@xterm/addon-fit")]).then(
      ([{ Terminal }, { FitAddon }]) => {
        if (!live) return;
        const isNarrow = () => window.innerWidth <= 920;
        const t = new Terminal({
          allowTransparency: true,
          theme: {
            background: "#060d1910",
            foreground: "#eaf2ff",
            cursor: "#41dfff",
          },
          fontFamily: '"JetBrains Mono Variable", Consolas, monospace',
          fontSize: isNarrow() ? 12 : 15,
          cursorBlink: true,
          convertEol: true,
        });
        term.current = t;
        const fit = new FitAddon();
        t.loadAddon(fit);
        t.open(el.current!);
        if (t.textarea) {
          t.textarea.setAttribute("autocapitalize", "off");
          t.textarea.setAttribute("autocorrect", "off");
          t.textarea.setAttribute("autocomplete", "off");
          t.textarea.setAttribute("spellcheck", "false");
        }
        if (ref.current.frame)
          t.registerLinkProvider({
            provideLinks(y, done) {
              const buffer = t.buffer.active;
              let first = y;
              while (first > 1 && buffer.getLine(first - 1)?.isWrapped) first--;
              const links: ILink[] = [];
              let text = "",
                start = { x: 1, y: first },
                end = start;
              function flush() {
                if (
                  text &&
                  start.y <= y &&
                  y <= end.y &&
                  ref.current.frame?.screen.includes(text)
                ) {
                  links.push({
                    text,
                    range: { start, end },
                    activate: (_, label) => ref.current.frame?.select(label),
                  });
                }
                text = "";
              }
              for (let row = first; row <= buffer.length; row++) {
                const line = buffer.getLine(row - 1);
                if (!line || (row !== first && !line.isWrapped)) break;
                for (let col = 0; col < line.length; col++) {
                  const cell = line.getCell(col);
                  if (!cell || !cell.getWidth()) continue;
                  const chars = cell.getChars();
                  if (!chars.trim()) {
                    flush();
                    continue;
                  }
                  if (!text) start = { x: col + 1, y: row };
                  text += chars;
                  end = { x: col + cell.getWidth(), y: row };
                }
              }
              flush();
              done(links);
            },
          });
        const ro = new ResizeObserver(() => {
          if (el.current?.clientWidth) {
            if (!ref.current.frame) {
              const targetSize = isNarrow() ? 12 : 15;
              if (t.options.fontSize !== targetSize) {
                t.options.fontSize = targetSize;
              }
            }
            fit.fit();
            if (el.current.closest(".middle") && !isNarrow()) t.focus();
          }
        });
        ro.observe(el.current!);
        let timer: number | undefined;
        let playing = false,
          paused = false;
        cleanup = () => {
          window.clearInterval(timer);
          ro.disconnect();
          t.dispose();
          term.current = null;
        };
        let s = "",
          pos = 0,
          h = -1,
          hidden = false;
        const width = (x: string) =>
          Array.from(x).reduce(
            (n, c) =>
              n +
              (/[\u1100-\u115f\u2e80-\ua4cf\uac00-\ud7af\uf900-\ufaff\uff01-\uff60]/.test(
                c,
              )
                ? 2
                : 1),
            0,
          );
        let previousRow = 0;
        const ghost = () => (hidden ? "" : ref.current.ghost);
        function draw() {
          if (playing || ref.current.frame?.locked) return;
          const g = ghost(),
            hint = g && g.startsWith(s) ? g.slice(s.length) : "";
          const cursor = width(s.slice(0, pos)) + 4,
            end = width(s + hint) + 4;
          const start = previousRow ? "\x1b[" + previousRow + "A" : "";
          previousRow = Math.min(t.rows - 1, Math.floor(cursor / t.cols));
          const back = Math.max(
            0,
            Math.floor((end - 1) / t.cols) - previousRow,
          );
          t.write(
            start +
              "\r\x1b[J\x1b[36m└─$ \x1b[0m" +
              (g && !g.startsWith(s) ? "\x1b[31m" : "") +
              s +
              "\x1b[90m" +
              hint +
              "\x1b[0m" +
              (back ? "\x1b[" + back + "A" : "") +
              "\r" +
              (cursor % t.cols ? "\x1b[" + (cursor % t.cols) + "C" : ""),
          );
          ref.current.typing(s);
        }
        refresh.current = draw;
        function prompt(show = true) {
          const { v, error, out } = ref.current.r;
          if (show && v.history.at(-1) === "clear")
            t.write("\x1b[2J\x1b[3J\x1b[H");
          if (show && (error || out))
            t.writeln(
              error
                ? "\x1b[31m" + error + "\x1b[0m"
                : isLesson(v.history.at(-1)?.split(" ")[0] || "")
                  ? "\x1b[36m" + out + "\x1b[0m"
                  : out,
            );
          t.writeln(
            "\x1b[36m┌──(\x1b[32mstudent㉿study\x1b[36m)-[" +
              v.cwd.replace(home, "~") +
              "]\x1b[0m",
          );
          draw();
        }
        t.writeln("STUDY OS  •  help でコマンド一覧を表示\n");
        t.writeln(
          "監査教材  " +
            replayNames.length +
            "種類  ・  nmap --help  ｜  help で一覧",
        );
        paint.current = () => {
          const frame = ref.current.frame;
          if (!frame) return;
          if (t.options.fontSize !== frame.size) {
            t.options.fontSize = frame.size;
            fit.fit();
          }
          previousRow = 0;
          t.write("\x1b[2J\x1b[3J\x1b[H");
          if (frame.line) t.writeln("\x1b[36m└─$ " + frame.line + "\x1b[0m");
          if (frame.screen)
            t.writeln(
              (frame.failed ? "\x1b[31m" : "\x1b[36m") +
                frame.screen +
                "\x1b[0m",
            );
          if (frame.locked)
            t.writeln("\x1b[33m" + frame.step + "\x1b[0m\r\n" + frame.cwd);
          else prompt(false);
        };
        if (ref.current.frame) paint.current();
        else prompt(false);
        t.focus();
        function stop() {
          window.clearInterval(timer);
          playing = false;
          paused = false;
          t.write("\r\x1b[K");
        }
        let submitted = "";
        let before = ref.current.r.v;
        function submit(line: string) {
          before = ref.current.r.v;
          submitted = line;
          ref.current.send(line);
        }
        const listener = () => {
          if (
            !playing &&
            submitted &&
            ref.current.r.v.commandCount !== before.commandCount &&
            ref.current.r.v.history.at(-1) === submitted
          ) {
            const { capture, r, scope, frame } = ref.current;
            capture({
              before,
              line: submitted,
              nodes: ref.current.nodes,
              result: r,
              sessionId: scope ?? "practice",
            });
            submitted = "";
            if (!frame) prompt();
          }
        };
        function play(
          line: string,
          { frames, speed }: ReturnType<typeof replay>,
        ) {
          playing = true;
          ref.current.typing("");
          t.writeln(
            "\x1b[36m" +
              frames[0] +
              "  ×" +
              speed +
              "\x1b[0m  Space 停止/再開  Ctrl+C 中断",
          );
          let ticks = 0;
          const total = frames.length * 10;
          timer = window.setInterval(() => {
            if (!paused) ticks++;
            const pct = Math.floor((ticks * 100) / total);
            const bars = Math.floor(pct / 5);
            if (!paused && ticks % 10 === 0 && ticks < total)
              t.writeln("\r\x1b[K[記録] " + frames[ticks / 10]);
            t.write(
              "\r\x1b[K" +
                (paused ? "一時停止" : "再生中") +
                " [" +
                "=".repeat(bars) +
                " ".repeat(20 - bars) +
                "] " +
                pct +
                "%  " +
                ((ticks * 0.16) / speed).toFixed(1) +
                "s",
            );
            if (ticks === total) {
              stop();
              t.writeln("[100%] 記録の照合が完了しました");
              submit(line);
            }
          }, 160 / speed);
        }
        const node = el.current!;
        node.addEventListener("result", listener);
        const handleData = (d: string) => {
          if (ref.current.frame?.locked) return;
          if (playing) {
            if (d === " ") paused = !paused;
            if (d === "\x03") {
              stop();
              t.writeln("^C  教材再生を中断しました");
              prompt(false);
            }
            return;
          }
          const { r } = ref.current;
          if (d === "\r") {
            t.write(
              (previousRow ? "\x1b[" + previousRow + "A" : "") +
                "\r\x1b[J└─$ " +
                s +
                "\r\n",
            );
            previousRow = 0;
            const label = s.trim().toLowerCase().replace(/\s+/g, " ");
            const match = toolkit.find(
              (t) =>
                label === t.name.toLowerCase() ||
                label.startsWith(t.name.toLowerCase() + " "),
            );
            const line = match
              ? [
                  match.id,
                  ...s.trim().split(/\s+/).slice(match.name.split(" ").length),
                ].join(" ")
              : s.trim();
            s = "";
            pos = 0;
            h = -1;
            hidden = false;
            if (line.trim()) {
              const [name, ...args] = line.trim().split(/\s+/);
              if (isLesson(name)) {
                try {
                  const lesson = replay(
                    name,
                    args,
                    r.v.network ? "仮想ラボ" : undefined,
                  );
                  if (args[0] === "--mission") {
                    if (ref.current.openTool) ref.current.openTool(name);
                    else location.assign("/tools?tool=" + name);
                  }
                  if (lesson.frames.length && !ref.current.frame)
                    return play(line, lesson);
                } catch (e) {
                  if (ref.current.frame) {
                    submit(line);
                    return;
                  }
                  t.writeln((e as Error).message);
                  prompt(false);
                  return;
                }
              }
              submit(line);
            } else draw();
            return;
          }
          if (d === "\x1b[A" || d === "\x1b[B") {
            h = Math.max(
              -1,
              Math.min(r.v.history.length - 1, h + (d.endsWith("A") ? 1 : -1)),
            );
            s = h < 0 ? "" : r.v.history.at(-1 - h) || "";
            pos = s.length;
          } else if (d === "\x1b[D") pos = Math.max(0, pos - 1);
          else if (d === "\x1b[C") pos = Math.min(s.length, pos + 1);
          else if (d === "\x1b") hidden = true;
          else if (d === "\t") {
            s = ghost() && ghost().startsWith(s) ? ghost() : complete(r.v, s);
            pos = s.length;
          } else if (d === "\x03") {
            s = "";
            pos = 0;
            t.writeln("^C");
          } else if (d === "\x0c") t.clear();
          else if (d === "\x7f") {
            if (pos) {
              s = s.slice(0, pos - 1) + s.slice(pos);
              pos--;
            }
          } else if (d[0] >= " ") {
            const a = d
              .replace(/\u3000/g, " ")
              .replace(/[\x00-\x1f]/g, "")
              .slice(0, Math.max(0, 1024 - s.length));
            s = s.slice(0, pos) + a + s.slice(pos);
            pos += a.length;
          }
          draw();
        };
        inject.current = handleData;
        submitDirect.current = (rawLine: string) => {
          const cleaned = rawLine.replace(/\u3000/g, " ");
          s = cleaned;
          pos = cleaned.length;
          handleData("\r");
        };
        t.onData(handleData);
        t.attachCustomKeyEventHandler((e) => {
          if (e.ctrlKey && e.key === "c" && t.hasSelection()) {
            navigator.clipboard.writeText(t.getSelection());
            return false;
          }
          return true;
        });
      },
    );
    return () => {
      live = false;
      cleanup();
    };
  }, []);
  useEffect(() => {
    if (term.current) el.current?.dispatchEvent(new Event("result"));
  }, [props.r]);
  return (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        flex: 1,
        minHeight: 0,
        height: "100%",
        overflow: "hidden",
      }}
    >
      <small
        style={{
          color: "#74dfdb",
          padding: "2px 10px",
          background: "#0d2130",
          fontSize: 11,
        }}
      >
        教育用シミュレーター ・ 架空データのみ{" "}
        {props.launch && (
          <button
            style={{
              fontSize: 12,
              padding: "2px 8px",
              marginLeft: 8,
              color: "#67e8f9",
            }}
            onClick={props.launch}
          >
            処理を可視化
          </button>
        )}
      </small>
      <div
        className="term"
        ref={el}
        onWheel={(e) => {
          if (e.ctrlKey && term.current)
            term.current.options.fontSize = Math.min(
              26,
              Math.max(
                11,
                term.current.options.fontSize! - Math.sign(e.deltaY),
              ),
            );
        }}
      />
      {!props.frame && (
        <>
          <form
            className="mobile-cmd-bar"
            onSubmit={(e) => {
              e.preventDefault();
              const cmd = mobileInput.replace(/\u3000/g, " ");
              submitDirect.current(cmd);
              setMobileInput("");
              setMobileHistIdx(-1);
              mobileInputRef.current?.focus();
            }}
          >
            <span className="mobile-cmd-prompt" aria-hidden>
              $
            </span>
            <input
              ref={mobileInputRef}
              type="text"
              value={mobileInput}
              onChange={(e) => {
                setMobileInput(e.target.value.replace(/\u3000/g, " "));
                setMobileHistIdx(-1);
              }}
              placeholder="コマンドを入力（スペース入力OK）"
              autoCapitalize="off"
              autoCorrect="off"
              autoComplete="off"
              spellCheck={false}
              enterKeyHint="send"
              aria-label="モバイル用コマンド入力"
            />
            <button type="submit" className="primary">
              実行
            </button>
          </form>
          <div
            className="mobile-quick-keys"
            aria-label="スマホ用補助キー"
            onMouseDown={(e) => e.preventDefault()}
          >
            {[
              { label: "Space", kind: "insert" as const, data: " " },
              { label: "Tab", kind: "tab" as const, data: "\t" },
              { label: "↑", kind: "hist" as const, data: "up" },
              { label: "↓", kind: "hist" as const, data: "down" },
              { label: "|", kind: "insert" as const, data: " | " },
              { label: "-", kind: "insert" as const, data: "-" },
              { label: "/", kind: "insert" as const, data: "/" },
              { label: ">", kind: "insert" as const, data: " > " },
              { label: "&&", kind: "insert" as const, data: " && " },
              { label: ".", kind: "insert" as const, data: "." },
              { label: "ls -la", kind: "run" as const, data: "ls -la" },
              { label: "cat ", kind: "insert" as const, data: "cat " },
              { label: "grep ", kind: "insert" as const, data: "grep " },
              { label: "find .", kind: "run" as const, data: "find ." },
              { label: "cd ", kind: "insert" as const, data: "cd " },
              { label: "クリア", kind: "clear" as const, data: "" },
            ].map((k) => (
              <button
                key={k.label}
                type="button"
                onClick={() => {
                  if (k.kind === "insert") {
                    setMobileInput((prev) => prev + k.data);
                    mobileInputRef.current?.focus();
                  } else if (k.kind === "run") {
                    submitDirect.current(k.data);
                    setMobileInput("");
                    setMobileHistIdx(-1);
                  } else if (k.kind === "clear") {
                    setMobileInput("");
                    setMobileHistIdx(-1);
                    inject.current("\x03");
                    mobileInputRef.current?.focus();
                  } else if (k.kind === "tab") {
                    const completed =
                      props.ghost && props.ghost.startsWith(mobileInput)
                        ? props.ghost
                        : complete(props.r.v, mobileInput);
                    setMobileInput(completed);
                    mobileInputRef.current?.focus();
                  } else if (k.kind === "hist") {
                    const hist = props.r.v.history;
                    const nextIdx = Math.max(
                      -1,
                      Math.min(
                        hist.length - 1,
                        mobileHistIdx + (k.data === "up" ? 1 : -1),
                      ),
                    );
                    setMobileHistIdx(nextIdx);
                    setMobileInput(
                      nextIdx < 0 ? "" : hist.at(-1 - nextIdx) || "",
                    );
                    mobileInputRef.current?.focus();
                  }
                }}
              >
                {k.label}
              </button>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
