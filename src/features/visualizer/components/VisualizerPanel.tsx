import {
  useEffect,
  useRef,
  useState,
  type ReactNode,
  type PointerEvent,
} from "react";
import { useVirtualizer } from "@tanstack/react-virtual";
import { createPortal } from "react-dom";
import {
  Activity,
  Pause,
  Play,
  StepBack,
  StepForward,
  Bookmark,
  X,
  Maximize2,
  Minimize2,
} from "lucide-react";
import type { Props, Frame } from "../../../../app/terminal";
import { lookup } from "../../../../lib/toolkit";
import { type Input, type Recording } from "../engine/events";
import { SimulationClock, frameAt } from "../engine/playback";
import { empty, restore, save, keep, logAnswer } from "../stores";
import { explain, remedy } from "../engine/explain";
import { Command, Inspector, Output, modes } from "./Inspectors";
import { Sequence } from "./Sequence";
import { Mission } from "./Mission";
import "./visualizer.css";

type PanelProps = {
  context: Props;
  input?: Input;
  close: () => void;
  terminal: (frame: Frame) => ReactNode;
};
export default function VisualizerPanel({
  context,
  input,
  close,
  terminal,
}: PanelProps) {
  const user = context.user || "guest",
    scope = "visual:" + user + ":" + (context.scope ?? "practice");
  const [r, R] = useState<Recording>(),
    [state, S] = useState(empty),
    [loadedScope, Ready] = useState(""),
    [playing, P] = useState(false),
    [mode, Mode] = useState("Live"),
    [note, N] = useState(""),
    [alert, A] = useState(""),
    [settings, G] = useState(false),
    [full, F] = useState(false),
    [max, M] = useState(""),
    [hidden, H] = useState<string[]>([]),
    [building, B] = useState(false);
  const saved = useRef("");
  const ready = loadedScope === scope;
  const dialog = useRef<HTMLDialogElement>(null),
    grid = useRef<HTMLDivElement>(null),
    last = useRef<Input | undefined>(undefined),
    rail = useRef<HTMLDivElement>(null);
  const { prefs, index: i, marks } = state,
    end = (r?.events.length ?? 1) - 1,
    frame = r && frameAt(r, i),
    e = frame?.event,
    tool = lookup(r?.cmd ?? "");
  const virtual = end > 40,
    vertical = prefs.layout === "イベントログ";
  const list = useVirtualizer({
    count: virtual ? end + 1 : 0,
    getScrollElement: () => rail.current,
    estimateSize: () => (vertical ? 36 : 190),
    horizontal: !vertical,
    overscan: 5,
  });
  const light =
    prefs.light || matchMedia("(prefers-reduced-motion:reduce)").matches;
  const patch = (change: Partial<typeof prefs>) =>
    S((s) => ({ ...s, prefs: { ...s.prefs, ...change } }));
  function seek(n: number) {
    N("");
    P(false);
    S((s) => ({ ...s, index: Math.min(end, Math.max(0, n)) }));
  }
  function toggle() {
    if (i === end) seek(0);
    P(!playing);
  }
  function reset() {
    P(false);
    R(undefined);
    N("");
    S((s) => ({ ...empty, prefs: s.prefs, answered: s.answered }));
    keep(scope).catch(() => A("記録を消去できません"));
  }
  useEffect(() => {
    const d = dialog.current!;
    d.showModal();
    return () => d.close();
  }, []);
  useEffect(() => {
    P(false);
    R(undefined);
    B(false);
    Ready("");
    let live = true;
    restore(scope, user)
      .then(({ state, rec }) => {
        if (!live) return;
        if (rec && rec.executionId === state.id && rec.events[state.index]) {
          R(rec);
          S(state);
        } else S({ ...empty, prefs: state.prefs, answered: state.answered });
      })
      .catch(() => A("保存記録を読み込めません"))
      .finally(() => {
        if (live) Ready(scope);
      });
    return () => {
      live = false;
    };
  }, [scope, user]);
  useEffect(() => {
    if (!ready || !input || last.current === input) return;
    P(false);
    B(true);
    N("");
    Mode("Live");
    const worker = new Worker(new URL("../engine/worker.ts", import.meta.url));
    worker.onerror = () => {
      A("処理記録を作成できません");
      B(false);
    };
    worker.onmessage = ({ data }: { data: Recording }) => {
      last.current = input;
      R(data);
      B(false);
      P(true);
      S((s) => ({ ...s, id: data.executionId, index: 0, marks: [] }));

      worker.terminate();
    };
    worker.postMessage({ input, id: crypto.randomUUID() });
    return () => worker.terminate();
  }, [input, ready, scope]);
  useEffect(() => {
    if (!ready) return;
    if (r && r.executionId !== state.id) return;
    if (r && r.executionId !== saved.current) {
      saved.current = r.executionId;
      keep(scope, r, state).catch(() => {
        saved.current = "";
        A("再生記録を保存できません");
      });
    } else
      save(scope, user, state).catch(() => A("端末内の設定を保存できません"));
    if (playing) return;
    const timer = setTimeout(
      () =>
        save(scope, user, state, true).catch(() =>
          A("端末内に保存済み ・ クラウド同期を確認してください"),
        ),
      1000,
    );
    return () => clearTimeout(timer);
  }, [scope, user, state, ready, playing, r]);
  const cursor = useRef(i);
  cursor.current = i;
  useEffect(() => {
    if (!playing || !r) return;
    return new SimulationClock().start(
      r.events,
      cursor.current,
      prefs.speed,
      prefs.step,
      (index, stop) => {
        S((s) => ({ ...s, index }));
        N("");
        if (stop) P(false);
      },
    );
  }, [playing, r, prefs.speed, prefs.step]);
  useEffect(() => {
    if (virtual) {
      list.scrollToIndex(i, { align: "center" });
      return;
    }
    const parent = rail.current,
      item = parent?.querySelector<HTMLElement>(".on");
    if (parent && item) {
      parent.scrollLeft = item.offsetLeft - parent.clientWidth / 3;
      parent.scrollTop = item.offsetTop - parent.clientHeight / 3;
    }
  }, [i, prefs.layout, virtual, list]);
  function resize(ev: PointerEvent<HTMLDivElement>, axis: "width" | "height") {
    const rect = grid.current!.getBoundingClientRect(),
      handle = ev.currentTarget;
    handle.setPointerCapture(ev.pointerId);
    handle.onpointermove = (a) =>
      patch({
        [axis]: Math.min(
          80,
          Math.max(
            20,
            100 *
              (axis === "width"
                ? (a.clientX - rect.left) / rect.width
                : (a.clientY - rect.top) / rect.height),
          ),
        ),
      });
    handle.onlostpointercapture = () => {
      handle.onpointermove = null;
    };
  }
  function panel(id: string, name: string, content: ReactNode) {
    const active = !hidden.includes(id) && (!max || id === max);
    if (!active && id !== "term") return null;
    return (
      <section
        className={"vx-panel " + id}
        style={{
          display: active ? "flex" : "none",
          gridArea: max ? "1 / 1 / -1 / -1" : id,
        }}
      >
        <div className="vx-row vx-heading">
          <b>{name}</b>
          <span style={{ flex: 1 }} />
          <button
            aria-label={name + "を最大化"}
            onClick={() => M(max ? "" : id)}
          >
            {max ? <Minimize2 /> : <Maximize2 />}
          </button>
          <button
            aria-label={name + "を折りたたむ"}
            onClick={() => {
              M("");
              H([...hidden, id]);
            }}
          >
            −
          </button>
        </div>
        <div className="vx-body">{content}</div>
      </section>
    );
  }
  const view = r && {
    r,
    i,
    seek,
    light,
    playing,
    explain: (text: string) => {
      N(text);
      P(false);
      H(hidden.filter((h) => h !== "notes"));
      M("");
    },
  };
  const left = hidden.includes("term")
    ? 0
    : hidden.includes("map") && hidden.includes("notes")
      ? 100
      : prefs.width;
  const top = hidden.includes("map")
    ? 0
    : hidden.includes("notes")
      ? 100
      : prefs.height;
  const current = {
    step: building
      ? "処理記録を作成中"
      : e
        ? "［" +
          (playing ? "再生中" : "一時停止") +
          "］ " +
          (i + 1) +
          " / " +
          (end + 1) +
          "　" +
          e.title
        : "準備中",
    line: r?.line ?? "",
    screen: e?.screen ?? "",
    cwd: frame?.vm.cwd ?? context.r.v.cwd,
    locked: !ready || building || playing || i < end,
    failed: e?.status === "FAILED",
    size: prefs.size,
    select: (text: string) => view?.explain(text + " ・ " + explain(text)),
  };
  const bookmark = () =>
    S((s) => ({
      ...s,
      marks: marks.includes(i) ? marks.filter((n) => n !== i) : [...marks, i],
    }));
  const elapsed = e?.timestamp ?? 0,
    total = r?.events[end].timestamp ?? 0;

  return createPortal(
    <dialog
      className={"vx" + (full ? " expanded" : "") + (light ? " light" : "")}
      ref={dialog}
      aria-label="リアルタイム処理可視化"
      onCancel={close}
    >
      <div className="vx-row vx-top">
        <Activity />
        <strong>リアルタイム処理可視化</strong>
        <span className="vx-name">{context.lesson ?? "自由練習"}</span>
        <b>{tool?.name ?? r?.cmd}</b>
        <span className={e?.status === "FAILED" ? "bad" : "good"}>
          {building
            ? "解析中"
            : !r
              ? "入力待ち"
              : playing
                ? "再生中"
                : i === end
                  ? "終了"
                  : "一時停止"}
        </span>
        <span>
          {(elapsed / 1000).toFixed(2)} s　{i + 1}/{end + 1}　
          {Math.round((elapsed * 100) / (total || 1))}%
        </span>
        <select
          aria-label="表示モード"
          value={mode}
          onChange={(a) => {
            Mode(a.target.value);
            H(hidden.filter((h) => h !== "map"));
            M("");
          }}
        >
          {modes.map((x) => (
            <option key={x} value={x}>
              {x}
              {x === "Mission"
                ? " ・ 確認問題"
                : modes.indexOf(x) < 9
                  ? " Visualizer"
                  : ""}
            </option>
          ))}
        </select>
        <button onClick={() => G(!settings)}>設定</button>
        <button onClick={() => F(!full)}>{full ? "標準表示" : "全画面"}</button>
        <button aria-label="可視化を閉じる" onClick={close}>
          <X />
        </button>
      </div>
      {settings && (
        <div className="vx-row">
          <label>
            文字サイズ
            <input
              aria-label="文字サイズ"
              type="range"
              min="11"
              max="24"
              value={prefs.size}
              onChange={(a) => patch({ size: +a.target.value })}
            />
          </label>
          <label>
            <input
              type="checkbox"
              checked={prefs.step}
              onChange={() => patch({ step: !prefs.step })}
            />
            各ステップで停止
          </label>
          <label>
            <input
              type="checkbox"
              checked={prefs.light}
              onChange={() => patch({ light: !prefs.light })}
            />
            軽量モード
          </label>
          <button disabled={building} onClick={reset}>
            再生記録を消去
          </button>
          <small>仮想環境と採点は変更しません</small>
        </div>
      )}
      {alert && <small role="alert">{alert}</small>}
      {!!hidden.length && (
        <div className="vx-row">
          {hidden.map((id) => (
            <button key={id} onClick={() => H(hidden.filter((h) => h !== id))}>
              ＋ {id === "term" ? "端末" : id === "map" ? "可視化" : "解説"}
            </button>
          ))}
        </div>
      )}
      <div
        className="vx-grid"
        ref={grid}
        style={{
          gridTemplateColumns: left + "% 6px minmax(0,1fr)",
          gridTemplateRows: top + "% 6px minmax(0,1fr)",
        }}
      >
        {panel(
          "term",
          "仮想ターミナル",
          <>
            <div className="vx-console">{terminal(current)}</div>
            {view && !hidden.includes("term") && (!max || max === "term") && (
              <Sequence {...view} />
            )}
            {view && frame?.event.stage && (
              <small>
                {frame.event.stage.command}　入力 {frame.event.stage.inputLines}{" "}
                行 → 出力 {frame.event.stage.outputLines} 行
              </small>
            )}
            <div className="vx-row">
              <b>出力を選択</b>
              <button
                disabled={!e?.screen}
                onClick={() =>
                  navigator.clipboard
                    .writeText(current.screen)
                    .then(() => N("表示中の出力をコピーしました"))
                    .catch(() => A("コピーできません"))
                }
              >
                コピー
              </button>
              {current.locked && (
                <button onClick={() => seek(end)}>入力に戻る</button>
              )}
            </div>
            <div className="vx-read">
              <Output
                screen={current.screen}
                explain={(text) => view?.explain(text)}
              />
            </div>
          </>,
        )}
        {!max && (
          <>
            <div
              className="vx-x"
              role="separator"
              onPointerDown={(a) => resize(a, "width")}
            />
            <div
              className="vx-y"
              role="separator"
              onPointerDown={(a) => resize(a, "height")}
            />
          </>
        )}
        {panel(
          "map",
          mode + " ・ 教材データ",
          view && r && e ? (
            <>
              {mode === "Mission" ? (
                <Mission
                  key={r.executionId}
                  {...view}
                  solved={state.answered}
                  pass={(key, title) => {
                    S((s) => ({ ...s, answered: [...s.answered, key] }));
                    logAnswer(
                      user,
                      scope + key,
                      title,
                      context.scope,
                      context.mission,
                    ).catch(() => A("履歴を保存できません"));
                  }}
                />
              ) : (
                <Inspector {...view} mode={mode} />
              )}
            </>
          ) : (
            <div className="vx-welcome">
              <h2>端末で実行して、流れを追う</h2>
              <p>左の端末に入力してください。選択すると例をコピーできます。</p>
              {[
                "cat application.log | grep ERROR | wc -l",
                "nmap --sample",
                "wireshark --sample",
                "burpsuite --sample",
                "touch memo.txt",
              ].map((x) => (
                <button
                  key={x}
                  onClick={() =>
                    navigator.clipboard
                      .writeText(x)
                      .catch(() => A("コピーできません"))
                  }
                >
                  {x}
                </button>
              ))}
            </div>
          ),
        )}
        {panel(
          "notes",
          "処理の解説",
          <>
            <div className="vx-row">
              <select
                aria-label="学習レベル"
                value={prefs.level}
                onChange={(a) => patch({ level: +a.target.value })}
              >
                {[
                  "完全初心者",
                  "基本操作",
                  "Linux 基礎",
                  "セキュリティ",
                  "自主学習",
                ].map((v, j) => (
                  <option key={v} value={j + 1}>
                    Lv.{j + 1} {v}
                  </option>
                ))}
              </select>
              <button
                onClick={() => patch({ level: prefs.level === 1 ? 5 : 1 })}
              >
                初心者モード {prefs.level === 1 ? "ON" : "OFF"}
              </button>
            </div>
            {note && (
              <p className="vx-note" role="status">
                {note}
              </p>
            )}
            {e && view && (
              <>
                <h3>{e.title}</h3>
                <p>{e.description}</p>
                {e.status === "FAILED" && r?.error && (
                  <p className="bad">
                    {r.cmd === "browser"
                      ? "機器の稼働とサービスの応答は別です。調査デスクの運用監視で依存先も確認しましょう。"
                      : remedy(r.error)}
                  </p>
                )}
                {prefs.level <= 4 && (
                  <p>
                    {tool?.defense ??
                      "仮想環境内の操作です。変更時は権限と影響範囲を確認します。"}
                  </p>
                )}
                {prefs.level <= 3 && <Command {...view} />}
                {prefs.level <= 2 && (
                  <p>
                    {tool?.term ??
                      "入力は受け取る情報、出力は処理で得られた情報です。"}{" "}
                    {tool?.caution}
                  </p>
                )}
                {prefs.level === 1 && (
                  <p>
                    目的 ・ {tool?.goal ?? "処理の順序と結果を確かめます。"}{" "}
                    {e.packet
                      ? "通信は宛名を付けて届ける手紙に似ています。"
                      : "パイプは次の担当者に結果を渡す仕組みです。"}
                    　→ {frame?.next ?? "処理終了"}
                  </p>
                )}
              </>
            )}
            <small>
              再生は記録表示のみ。通信経路と時刻は教材用です。巻き戻しても VM
              の状態は変わりません。
            </small>
          </>,
        )}
      </div>
      <div className="vx-row vx-controls">
        <button
          aria-label="最初から再生"
          disabled={!r}
          onClick={() => {
            seek(0);
            P(true);
          }}
        >
          ↻
        </button>
        <button aria-label="前へ" disabled={!i} onClick={() => seek(i - 1)}>
          <StepBack />
        </button>
        <button className="on" disabled={!r} onClick={toggle}>
          {playing ? <Pause /> : <Play />}
          {playing ? "一時停止" : i === end ? "リプレイ" : "再生"}
        </button>
        <button disabled={i === end} onClick={() => seek(i + 1)}>
          <StepForward />
          次へ
        </button>
        <button disabled={!r} onClick={() => seek(end)}>
          最後へ
        </button>
        <input
          aria-label="再生位置"
          type="range"
          min="0"
          max={end}
          value={i}
          onChange={(a) => seek(+a.target.value)}
        />
        <select
          aria-label="再生速度"
          value={prefs.speed}
          onChange={(a) => patch({ speed: +a.target.value })}
        >
          {[0.25, 0.5, 1, 1.5, 2, 3, 5].map((v) => (
            <option key={v} value={v}>
              {v}×
            </option>
          ))}
        </select>
        <button
          aria-label="しおり"
          disabled={!r}
          className={marks.includes(i) ? "on" : ""}
          onClick={bookmark}
        >
          <Bookmark />
        </button>
        <select
          aria-label="タイムライン形式"
          value={prefs.layout}
          onChange={(a) => patch({ layout: a.target.value })}
        >
          {["リスト", "ガント", "シーケンス", "イベントログ"].map((x) => (
            <option key={x}>{x}</option>
          ))}
        </select>
      </div>
      <div className="vx-rail" data-layout={prefs.layout} ref={rail}>
        {virtual && (
          <div
            aria-hidden
            style={
              vertical
                ? { height: list.getTotalSize() }
                : { minWidth: list.getTotalSize() }
            }
          />
        )}
        {r &&
          (virtual
            ? list.getVirtualItems().map((a) => r.events[a.index])
            : r.events
          )
            .filter(Boolean)
            .map((x) => {
              const n = x.sequence;
              return (
                <button
                  title={[x.title, x.source, x.destination, x.description]
                    .filter(Boolean)
                    .join(" ・ ")}
                  key={x.id}
                  className={n === i ? "on" : ""}
                  onClick={() => seek(n)}
                  style={{
                    ...(virtual
                      ? {
                          position: "absolute",
                          ...(vertical
                            ? { top: n * 36, height: 34 }
                            : { left: n * 190, width: 185 }),
                        }
                      : {}),
                    ...(!virtual && prefs.layout === "ガント"
                      ? { width: Math.max(118, x.duration / 4) }
                      : {}),
                    minWidth:
                      prefs.layout === "ガント" && !virtual
                        ? Math.max(118, x.duration / 4)
                        : undefined,
                  }}
                >
                  <small>
                    {marks.includes(n) ? "★ " : ""}
                    {n + 1}　{(x.timestamp / 1000).toFixed(2)}s　
                    {n > i
                      ? "待機"
                      : x.status === "RUNNING" && n < i
                        ? "完了"
                        : x.status}
                  </small>
                  <b>{x.title}</b>
                  <small>
                    {prefs.layout === "シーケンス"
                      ? (x.source ?? "端末") +
                        " → " +
                        (x.destination ?? "処理系")
                      : prefs.layout === "イベントログ"
                        ? x.description
                        : x.category + " ・ " + x.duration + "ms"}
                  </small>
                </button>
              );
            })}
      </div>
    </dialog>,
    document.body,
  );
}
