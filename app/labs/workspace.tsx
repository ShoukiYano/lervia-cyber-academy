import { health, status } from "../../lib/labs/operations";
import { SitePanel } from "./sites";
import { useState, useEffect, useRef } from "react";
import {
  ArrowLeft,
  ArrowRight,
  RefreshCw,
  Plus,
  Star,
  Globe,
  Server,
} from "lucide-react";
import { Desktop, Pane } from "../lab";
import { Console, BrowserReplay } from "../terminal";
import { commands } from "../../lib/shell";
import { guide } from "../../lib/manual";
import { type View, urlFor } from "../../lib/labs/model";
import type { Send } from "./machines";
const tab = () => ({ history: ["about:lab"], pos: 0 });
function Browser({ s, send, user }: { s: View; send: Send; user: string }) {
  const [tabs, T] = useState([tab()]),
    [i, I] = useState(0),
    [url, U] = useState("http://portal.lab.test"),
    [marks, M] = useState<string[]>([]);
  const services = s.investigation ? health(s.investigation) : [],
    known = s.investigation?.nodes.map((n) => n.host) ?? Object.keys(s.pages);
  const current = tabs[i],
    page = current.history[current.pos],
    host = known.find((k) => urlFor(k) === page),
    service = services.find((h) => h.host === host);
  function go(value: string, j?: number) {
    const target = value
      .trim()
      .replace(/\/$/, "")
      .replace(/^([a-z]+\.lab\.test)$/, "http://$1");
    const name = known.find((k) => urlFor(k) === target);
    if (name) send({ kind: "visit", value: name });
    U(target);
    T(
      tabs.map((t, n) =>
        i !== n
          ? t
          : j === undefined
            ? {
                history: [...t.history.slice(0, t.pos + 1), target],
                pos: t.pos + 1,
              }
            : { ...t, pos: j },
      ),
    );
  }
  return (
    <div>
      <div className="row wrap">
        {tabs.map((t, n) => (
          <button
            key={n}
            className={n === i ? "selected" : ""}
            onClick={() => {
              I(n);
              U(t.history[t.pos]);
            }}
          >
            Tab {n + 1}
          </button>
        ))}
        <button
          disabled={tabs.length >= 5}
          onClick={() => {
            T([...tabs, tab()]);
            I(tabs.length);
            U("http://portal.lab.test");
          }}
        >
          <Plus />
        </button>
      </div>
      <div className="row wrap my-2">
        <button
          aria-label="戻る"
          disabled={!current.pos}
          onClick={() => go(current.history[current.pos - 1], current.pos - 1)}
        >
          <ArrowLeft />
        </button>
        <button
          aria-label="進む"
          disabled={current.pos === current.history.length - 1}
          onClick={() => go(current.history[current.pos + 1], current.pos + 1)}
        >
          <ArrowRight />
        </button>
        <button aria-label="更新" onClick={() => go(page, current.pos)}>
          <RefreshCw />
        </button>
        <input
          aria-label="仮想URL"
          style={{ flex: 1, minWidth: 140 }}
          value={url}
          onChange={(e) => U(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") go(url);
          }}
        />
        <button onClick={() => go(url)}>移動</button>
        <button
          aria-label="ブックマーク"
          disabled={!host}
          onClick={() => M([...new Set([...marks, page])])}
        >
          <Star />
        </button>
      </div>
      {s.network !== "接続完了" ? (
        <p>未接続です。両方のマシンを起動してください。</p>
      ) : (
        <>
          {host ? (
            <article>
              <div className="row tag">
                <Globe /> {host.toUpperCase()} / LAB
              </div>
              <BrowserReplay
                context={{
                  r: s.r,
                  nodes: s.investigation?.nodes,
                  user,
                  lesson: s.roomData.title,
                  scope: "room-" + s.room + "-" + s.sessionId,
                  send: (value) => send({ kind: "command", value }),
                  typing: () => {},
                  ghost: "",
                }}
                url={page}
                service={service}
                body={s.pages[host] ?? "接続タイムアウト"}
              />
              {service && (
                <p>
                  {status(service)} ・ {service.ms} ms ・ {service.reason}
                </p>
              )}
              {s.pages[host] && (
                <>
                  <h3>{s.pages[host].split("｜")[0]}</h3>
                  <p>
                    {s.pages[host].split("｜").slice(1).join("｜") ||
                      s.pages[host]}
                  </p>
                  {service?.code !== 503 && (
                    <SitePanel
                      key={host}
                      s={s}
                      host={host}
                      go={go}
                      send={(value) => send({ kind: "command", value })}
                    />
                  )}
                  <pre>
                    {"GET / HTTP/1.1\nHost: " +
                      host +
                      ".lab.test\n\nHTTP/1.1 " +
                      (service ? status(service) : "200 OK") +
                      "\nContent-Type: text/plain" +
                      (service?.code === 503
                        ? ""
                        : "\nSet-Cookie: training=demo; HttpOnly; SameSite=Strict")}
                  </pre>
                </>
              )}
            </article>
          ) : page !== "about:lab" ? (
            <p className="badtext">
              未登録のURLです。外部への通信は行いません。
            </p>
          ) : null}
          <h3>教材サイト</h3>
          <div className="row wrap">
            {known.map((k) => (
              <button key={k} onClick={() => go(urlFor(k))}>
                {k}.lab.test
              </button>
            ))}
          </div>
          <details>
            <summary>ブックマーク・履歴</summary>
            {[...marks, ...current.history].map((x, j) => (
              <button key={j} onClick={() => go(x)}>
                {x}
              </button>
            ))}
          </details>
        </>
      )}
    </div>
  );
}
export type Mode =
  "investigate" | "room" | "split" | "terminal" | "fullscreen" | "floating";
export function Workspace({
  mode,
  s,
  send,
  user,
}: {
  mode: Mode;
  s: View;
  send: Send;
  user: string;
}) {
  const [line, L] = useState("");
  const props = {
    r: s.r,
    nodes: s.investigation?.nodes,
    user,
    lesson: s.roomData.title,
    scope: "room-" + s.room + "-" + s.sessionId,
    send: (value: string) => send({ kind: "command", value }),
    typing: L,
    ghost: "",
  };
  function render(n: number) {
    if (n === 2) return <Browser s={s} send={send} user={user} />;
    if (n === 5)
      return (
        <>
          <h3>ログビューア</h3>
          {Object.entries(s.r.v.files)
            .filter(([k]) => k.endsWith(".log"))
            .map(([k, v]) => (
              <details key={k}>
                <summary>{k}</summary>
                <pre>{v}</pre>
              </details>
            ))}
        </>
      );
    if (n === 7)
      return (
        <>
          <Server />
          <pre>
            {s.box.virtualIpAddress +
              "\n　↓ " +
              s.network +
              "\n" +
              s.lab.virtualIpAddress +
              " " +
              s.lab.hostname}
          </pre>
          <pre>{s.events.join("\n")}</pre>
        </>
      );
    if (n === 6)
      return (
        <>
          {[s.box, s.lab].map((m) => (
            <article key={m.machineId}>
              <h3>{m.machineName}</h3>
              {m.operatingSystem} ・ {m.status}
              <pre>
                {[...m.virtualProcesses, ...m.virtualServices].join("\n")}
              </pre>
            </article>
          ))}
        </>
      );
    if (n === 4)
      return (
        <>
          {Object.entries(commands).map(([c, t]) => (
            <details key={c}>
              <summary>
                {c} ・ {t}
              </summary>
              <pre>{guide(c).example}</pre>
              {guide(c).read}
            </details>
          ))}
        </>
      );
    if (n === 13)
      return (
        <article>
          <h3>分析ツールの選び方</h3>
          <p>Wireshark ・ 保存済みの通信の流れを確認</p>
          <p>Wazuh ・ 設定変更と端末の通知を照合</p>
          <p>Autopsy ・ 記録されたファイルの時系列を整理</p>
        </article>
      );
    return (
      <Pane
        n={n}
        p={{ ...props, r: n === 0 ? props.r : s.r }}
        storage={"vl:note:" + user + ":" + s.room}
        line={line}
      />
    );
  }
  const float = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (mode === "terminal") float.current?.querySelector("textarea")?.focus();
  }, [mode]);
  return (
    <>
      <div
        ref={float}
        className="stack"
        style={{ display: mode === "terminal" ? "flex" : "none" }}
      >
        <div className="row terminal-head">
          <b>student@lervia</b>
          <code>{s.r.v.cwd}</code>
        </div>
        <Console {...props} />
        <div className="terminal-head">
          <code>{line.split(" ")[0]} </code>
          {commands[line.split(" ")[0]] || "help で一覧を表示"}
          <small className="push">　教材の場所　~/lab</small>
        </div>
      </div>
      <div
        style={{
          display: mode === "terminal" ? "none" : "flex",
          height: "100%",
        }}
      >
        <Desktop tools render={render} go={() => {}} />
      </div>
    </>
  );
}
