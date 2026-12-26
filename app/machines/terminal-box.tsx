"use client";
import { useEffect, useRef, useState } from "react";
import { Terminal } from "@xterm/xterm";
import { FitAddon } from "@xterm/addon-fit";

type ExecHandler = (
  command: string,
  cwd: string,
) => Promise<{ ok: boolean; output: string; cwd?: string; paths?: string[] }>;

export function MachineTerminal({
  slug,
  targetIp,
  running,
  wsUrl,
  onExec,
  onReconnectWs,
}: {
  slug: string;
  targetIp: string;
  running: boolean;
  wsUrl: string | null;
  onExec: ExecHandler;
  onReconnectWs: () => void;
}) {
  const hostRef = useRef<HTMLDivElement>(null);
  const termRef = useRef<Terminal | null>(null);
  const wsRef = useRef<WebSocket | null>(null);
  const cwdRef = useRef("/home/student");
  const lineRef = useRef("");
  const historyRef = useRef<string[]>([]);
  const histIdxRef = useRef(-1);
  const pathsRef = useRef<string[]>(["/home/student/README.txt"]);
  const busyRef = useRef(false);
  const [wsState, setWsState] = useState<"sim" | "connecting" | "open" | "closed">("sim");

  const promptText = () =>
    `\x1b[32mstudent@${slug}\x1b[0m:\x1b[36m${cwdRef.current}\x1b[0m$ `;

  useEffect(() => {
    const el = hostRef.current;
    if (!el) return;

    const term = new Terminal({
      cursorBlink: true,
      fontSize: 13,
      fontFamily: '"JetBrains Mono", Consolas, monospace',
      theme: {
        background: "#050b14",
        foreground: "#e2efff",
        cursor: "#41dfff",
        green: "#48f79a",
        cyan: "#41dfff",
      },
      rows: 22,
    });
    const fit = new FitAddon();
    term.loadAddon(fit);
    term.open(el);
    try {
      fit.fit();
    } catch {
      // ignore initial layout fit error
    }
    termRef.current = term;

    const onResize = () => {
      try {
        fit.fit();
        if (wsRef.current?.readyState === WebSocket.OPEN) {
          wsRef.current.send(`\u0000RESIZE:${term.cols}:${term.rows}`);
        }
      } catch {
        // ignore resize errors
      }
    };
    window.addEventListener("resize", onResize);

    if (!running) {
      term.writeln("\x1b[90m[*] 上の「マシンを起動」を押すと、ここに専用 Linux 端末が開きます。\x1b[0m");
      term.writeln("\x1b[90m[*] VPN 不要・ブラウザ内完結でそのまま操作できます。\x1b[0m");
    } else if (wsUrl) {
      setWsState("connecting");
      term.writeln(`\x1b[36m[*] Real Linux Container (WebSocket) へ接続中: ${targetIp} ...\x1b[0m`);
      const ws = new WebSocket(wsUrl);
      wsRef.current = ws;

      ws.onopen = () => {
        setWsState("open");
        term.writeln("\x1b[32m[+] 接続完了（本物の Linux bash シェル / VPN 不要）\x1b[0m\r\n");
        ws.send(`\u0000RESIZE:${term.cols}:${term.rows}`);
      };
      ws.onmessage = (ev) => {
        if (typeof ev.data === "string") {
          term.write(ev.data);
        }
      };
      ws.onerror = () => {
        setWsState("closed");
        term.writeln("\r\n\x1b[31m[!] WebSocket 接続エラーが発生しました。\x1b[0m");
      };
      ws.onclose = () => {
        setWsState("closed");
        term.writeln("\r\n\x1b[33m[*] コンテナ端末との接続が終了しました。\x1b[0m");
      };

      const disp = term.onData((data) => {
        if (ws.readyState === WebSocket.OPEN) {
          ws.send(data);
        }
      });

      return () => {
        disp.dispose();
        window.removeEventListener("resize", onResize);
        ws.close();
        wsRef.current = null;
        term.dispose();
        termRef.current = null;
      };
    } else {
      setWsState("sim");
      cwdRef.current = "/home/student";
      lineRef.current = "";
      term.writeln(`\x1b[32m[*] Connected to ${slug}.lab.internal (${targetIp})\x1b[0m`);
      term.writeln("\x1b[90m[*] Tab補完・↑↓履歴・cd・pwd・nmap・curl・sudo -l が使えます。まず 'help' を入力してください。\x1b[0m");
      term.write(promptText());

      const redrawLine = (nextLine: string) => {
        term.write("\r\x1b[2K" + promptText() + nextLine);
        lineRef.current = nextLine;
      };

      const disp = term.onData(async (data) => {
        if (busyRef.current) return;

        // Arrow Up / Down history
        if (data === "\x1b[A") {
          const hist = historyRef.current;
          if (!hist.length) return;
          const nextIdx =
            histIdxRef.current < 0
              ? hist.length - 1
              : Math.max(0, histIdxRef.current - 1);
          histIdxRef.current = nextIdx;
          redrawLine(hist[nextIdx]);
          return;
        }
        if (data === "\x1b[B") {
          const hist = historyRef.current;
          if (histIdxRef.current < 0) return;
          if (histIdxRef.current >= hist.length - 1) {
            histIdxRef.current = -1;
            redrawLine("");
          } else {
            histIdxRef.current += 1;
            redrawLine(hist[histIdxRef.current]);
          }
          return;
        }
        // Ctrl+C
        if (data === "\x03") {
          lineRef.current = "";
          histIdxRef.current = -1;
          term.write("^C\r\n" + promptText());
          return;
        }
        // Ctrl+L
        if (data === "\x0c") {
          term.clear();
          redrawLine(lineRef.current);
          return;
        }
        // Tab completion
        if (data === "\t") {
          const cur = lineRef.current;
          const parts = cur.split(/\s+/);
          const last = parts[parts.length - 1] || "";
          const candidates =
            parts.length <= 1
              ? ["help", "pwd", "cd", "ls", "cat", "grep", "find", "nmap", "curl", "id", "sudo", "ss", "ps", "env", "clear"]
              : pathsRef.current;
          const matches = candidates.filter((c) => c.startsWith(last));
          if (matches.length === 1) {
            parts[parts.length - 1] = matches[0];
            redrawLine(parts.join(" "));
          } else if (matches.length > 1) {
            term.write("\r\n" + matches.join("  ") + "\r\n");
            redrawLine(cur);
          }
          return;
        }
        // Enter
        if (data === "\r") {
          const raw = lineRef.current.trim();
          lineRef.current = "";
          histIdxRef.current = -1;
          term.write("\r\n");
          if (!raw) {
            term.write(promptText());
            return;
          }
          historyRef.current = [...historyRef.current.slice(-49), raw];
          if (raw === "clear") {
            term.clear();
            term.write(promptText());
            return;
          }
          busyRef.current = true;
          try {
            const res = await onExec(raw, cwdRef.current);
            if (res.cwd) cwdRef.current = res.cwd;
            if (res.paths) pathsRef.current = res.paths;
            if (res.output) {
              term.writeln(res.output.replaceAll("\n", "\r\n"));
            }
          } finally {
            busyRef.current = false;
            term.write(promptText());
          }
          return;
        }
        // Backspace
        if (data === "\x7f") {
          if (lineRef.current.length > 0) {
            lineRef.current = lineRef.current.slice(0, -1);
            term.write("\b \b");
          }
          return;
        }
        // Ignore other escape sequences
        if (data.startsWith("\x1b")) return;

        lineRef.current += data;
        term.write(data);
      });

      return () => {
        disp.dispose();
        window.removeEventListener("resize", onResize);
        term.dispose();
        termRef.current = null;
      };
    }

    return () => {
      window.removeEventListener("resize", onResize);
      term.dispose();
      termRef.current = null;
    };
  }, [slug, running, wsUrl, targetIp]);

  function sendQuickCommand(command: string) {
    if (!running || !termRef.current) return;
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(command + "\n");
      termRef.current.focus();
      return;
    }
    if (wsUrl) return;
    if (busyRef.current) return;
    lineRef.current = "";
    termRef.current.write(command + "\r\n");
    busyRef.current = true;
    void onExec(command, cwdRef.current).then((res) => {
      if (res.cwd) cwdRef.current = res.cwd;
      if (res.paths) pathsRef.current = res.paths;
      if (res.output) {
        termRef.current?.writeln(res.output.replaceAll("\n", "\r\n"));
      }
      busyRef.current = false;
      termRef.current?.write(promptText());
      termRef.current?.focus();
    });
  }

  return (
    <div style={{ display: "flex", flexDirection: "column", flex: 1 }}>
      <div
        className="row wrap"
        style={{
          padding: "6px 10px",
          background: "#0a1524",
          borderBottom: "1px solid #1c314d",
          gap: 6,
        }}
      >
        <small>
          モード:{" "}
          <code>
            {wsUrl
              ? wsState === "open"
                ? "REAL-CONTAINER (WebSocket)"
                : "WebSocket (" + wsState + ")"
              : "INTERACTIVE-SIM (xterm.js)"}
          </code>
        </small>
        <div className="push row wrap" style={{ gap: 6 }}>
          {running && (
            <>
              <button type="button" onClick={() => sendQuickCommand("help")}>
                help
              </button>
              <button type="button" onClick={() => sendQuickCommand(`nmap ${targetIp}`)}>
                nmap
              </button>
              <button type="button" onClick={() => sendQuickCommand("find")}>
                find
              </button>
              <button type="button" onClick={() => sendQuickCommand("sudo -l")}>
                sudo -l
              </button>
            </>
          )}
          {running && wsUrl && wsState === "closed" && (
            <button type="button" className="primary" onClick={onReconnectWs}>
              再接続
            </button>
          )}
        </div>
      </div>
      <div
        ref={hostRef}
        onClick={() => termRef.current?.focus()}
        style={{ flex: 1, minHeight: 380, padding: 8, background: "#050b14" }}
      />
    </div>
  );
}
