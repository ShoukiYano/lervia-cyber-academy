"use client";
import { useEffect, useState, useRef } from "react";
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock3,
  Columns2,
  ExternalLink,
  Maximize,
  Monitor,
  PanelsTopLeft,
  SquareTerminal,
  Timer,
  FlaskConical,
  Lock,
  GripHorizontal,
} from "lucide-react";
import { Brand } from "../home";
import {
  type Action,
  type View,
  type PublicRoom,
  online,
  formatTime,
  type Room,
} from "../../lib/labs/model";
import { account, catalog, type Catalog, run } from "./client";
import { MachinePanel, MachineArt } from "./machines";
import { Question } from "./question";
import { type Mode, Workspace } from "./workspace";
import "./labs.css";
import { Voyage } from "./voyage";
import { DispatchBoard } from "./dispatch-board";
import { Investigation, Report } from "./investigation";
import { computeVmDiff, type StateChange } from "../../lib/state-diff";
import { ChangeDiffCard, StudySlides } from "../lesson-slides";
import "./cases.css";
const jump = (path: string) => location.assign(path);
const back = () => jump("/?from=labs");
export default function Labs() {
  const [user, U] = useState(""),
    [id, I] = useState(0),
    [list, C] = useState<Catalog>(),
    [err, E] = useState(""),
    [query, Q] = useState(""),
    [filter, F] = useState("すべて");
  useEffect(() => {
    if (new URLSearchParams(location.search).has("cases")) F("事件調査");
    if (new URLSearchParams(location.search).has("field")) F("ツール実践");
    if (new URLSearchParams(location.search).has("stories")) F("分岐調査");
    if (new URLSearchParams(location.search).has("campaign")) F("長編調査");
    const which = Number(new URLSearchParams(location.search).get("room"));
    account()
      .then(async (user) => {
        U(user);
        I(which);
        if (!which) C(await catalog(user));
      })
      .catch((e) => E(e.message));
  }, []);
  if (user && id)
    return (
      <div className="cyber">
        <RoomView user={user} id={id} />
      </div>
    );
  return (
    <div className="cyber">
      <div className="barline">
        <Brand click={back} />
        <button onClick={back}>
          <ArrowLeft />
          ダッシュボード
        </button>
        <div className="push" />
        <button onClick={() => jump("/v2")}>Academy V2</button>
        <button onClick={() => jump("/tools")}>Tools Lab</button>
        {list?.admin && (
          <button onClick={() => jump("/admin/labs")}>教材管理</button>
        )}
        <code>
          {Object.values(list?.scores || {}).reduce(
            (sum, a) => sum + a.earned,
            0,
          )}{" "}
          LAB XP
        </code>
      </div>
      <div className="catalog">
        <div className="tag row">
          <FlaskConical size={17} /> HANDS-ON LEARNING
        </div>
        <h1>Virtual Cyber Lab</h1>
        <p>
          「分岐調査」では使うツールと初動を自分で選びます。証拠を残す順番と現場への指示によって結末が変わります。
        </p>
        <div className="row wrap" style={{ margin: "24px 0" }}>
          {[
            "すべて",
            "長編調査",
            "分岐調査",
            "ツール実践",
            "事件調査",
            "未着手",
            "進行中",
            "クリア",
          ].map((f) => (
            <button
              key={f}
              className={filter === f ? "selected" : ""}
              onClick={() => F(f)}
            >
              {f}
            </button>
          ))}
          <input
            aria-label="ルーム検索"
            placeholder="タイトル・分野で検索"
            value={query}
            onChange={(e) => Q(e.target.value)}
            className="push"
          />
        </div>
        {err && <p className="badtext">{err}</p>}
        {filter === "長編調査" && list && (
          <Voyage
            chapter={
              ([20, 21, 22, 23].find((id) => list.scores[id]?.done !== 4) ??
                24) - 19
            }
          />
        )}
        <div className="room-grid">
          {list?.rooms.map((r) => {
            const score = list.scores[r.id],
              locked =
                r.id >= 21 &&
                r.id <= 23 &&
                !score &&
                list.scores[r.id - 1]?.done !== 4,
              count = score?.done || 0,
              done = count === r.tasks.length,
              stage = done ? "クリア" : count ? "進行中" : "未着手";
            if (
              (filter === "長編調査" ||
              filter === "分岐調査" ||
              filter === "事件調査" ||
              filter === "ツール実践"
                ? r.category !== filter
                : filter !== "すべて" && filter !== stage) ||
              !(r.title + r.category + r.description)
                .toLowerCase()
                .includes(query.toLowerCase())
            )
              return null;
            return (
              <article key={r.id} className="room-tile">
                <div
                  className="room-art"
                  style={
                    {
                      "--glow": ["#155079", "#105851", "#483e78", "#284676"][
                        r.id % 4
                      ],
                    } as React.CSSProperties
                  }
                >
                  <div>
                    <div className="tag">ROOM</div>
                    <b>{String(r.id).padStart(2, "0")}</b>
                  </div>
                  <MachineArt server={r.id % 2 === 0} />
                </div>
                <div className="tile-body">
                  <div className="row wrap">
                    <small>
                      {r.category}　/　{r.level}
                    </small>
                    <small className="push">
                      {r.minutes ? r.minutes + " 分" : "時間制限なし"}
                    </small>
                  </div>
                  <h2 style={{ margin: "10px 0" }}>{r.title}</h2>
                  <p>{r.description}</p>
                  <div style={{ marginTop: "auto" }}>
                    <div className="row">
                      <small>
                        {count} / {r.tasks.length} タスク
                      </small>
                      <code className="push">{r.xp * r.tasks.length} XP</code>
                    </div>
                    <progress value={count} max={r.tasks.length} />
                    <button
                      className={done ? "selected" : count ? "lime" : "cyan"}
                      style={{ width: "100%", marginTop: 17 }}
                      disabled={locked}
                      onClick={() => jump("/labs?room=" + r.id)}
                    >
                      {locked
                        ? "前章の報告後に解放"
                        : done
                          ? "結果を見る"
                          : count
                            ? "続きから再開"
                            : "ルームを開く"}
                      <ArrowRight />
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      </div>
    </div>
  );
}
export function RoomView({
  id,
  user,
  preview,
}: {
  id: number;
  user: string;
  preview?: Room;
}) {
  const [s, S] = useState<View>(),
    [error, E] = useState(""),
    [busy, B] = useState(false),
    [now, N] = useState(0),
    [expanded, A] = useState<number[]>([0]),
    [mode, M] = useState<Mode>("room"),
    [width, W] = useState(55),
    [showSlides, setShowSlides] = useState(false),
    [labChanges, setLabChanges] = useState<StateChange[] | null>(null);
  const ref = useRef<View | null>(null),
    channel = useRef<BroadcastChannel | null>(null),
    pending = useRef<Action[]>([]),
    working = useRef(false),
    offset = useRef(0),
    float = useRef<HTMLDivElement>(null);
  function apply(v: View) {
    const last = ref.current;
    if (last && last.version > v.version) return;
    if (last && last.r.v.history.length !== v.r.v.history.length) {
      setLabChanges(computeVmDiff(last.r.v, v.r.v));
    }
    ref.current = v;
    offset.current = v.now - Date.now();
    N(v.now);
    S(v);
    if (!last || v.done !== last.done) {
      const next = Math.min(v.done, v.roomData.tasks.length - 1);
      A(v.done ? [next, Math.max(0, v.done - 1)] : [0]);
      if (v.investigation && v.done && (!last || v.done === 1 || v.done === 7))
        M("investigate");
      if (v.done === v.roomData.tasks.length) {
        M("room");
        setTimeout(
          () =>
            document
              .querySelector(".lesson-scroll")
              ?.scrollTo({ top: 0, behavior: "instant" }),
          50,
        );
      } else if (
        (v.investigation && v.done) ||
        (last && v.done > 1 && v.done > last.done)
      )
        setTimeout(
          () =>
            document
              .getElementById("task" + next)
              ?.scrollIntoView({ block: "start" }),
          120,
        );
    }
    if (!online(v.box)) M("room");
  }
  async function send(action: Action) {
    if (working.current) {
      if (action.kind === "start" || action.kind === "command")
        pending.current.push(action);
      return;
    }
    working.current = true;
    B(true);
    E("");
    try {
      let next: Action | undefined = action;
      while (next) {
        const view = await run(user, id, next, preview);
        apply(view);
        channel.current?.postMessage(view);
        next = pending.current.shift();
      }
    } catch (e) {
      E((e as Error).message);
    } finally {
      B(false);
      pending.current = [];
      working.current = false;
    }
  }
  function modeTo(m: Mode) {
    M(m);
    if (m === "split" || m === "terminal") W(m === "split" ? 55 : 60);
  }
  useEffect(() => {
    const ch = new BroadcastChannel(
      "vl:" + user + ":" + id + (preview ? ":preview" : ""),
    );
    channel.current = ch;
    ch.onmessage = (e) => apply(e.data);
    send({ kind: "sync" }).then(() => {
      if (
        new URLSearchParams(location.search).has("desktop") &&
        ref.current &&
        online(ref.current.box)
      )
        M("fullscreen");
    });
    const clock = setInterval(() => N(Date.now() + offset.current), 180);
    const check = () => {
      if (document.visibilityState === "visible") send({ kind: "sync" });
    };
    document.addEventListener("visibilitychange", check);
    return () => {
      clearInterval(clock);
      ch.close();
      document.removeEventListener("visibilitychange", check);
    };
  }, [id, user]);
  useEffect(() => {
    if (!s || error) return;
    const changing =
      [s.box, s.lab].some((m) =>
        ["BOOTING", "RESTARTING", "STOPPING"].includes(m.status),
      ) || s.network === "接続中";
    const period = changing
      ? Math.min(
          ...[s.box, s.lab].map((m) =>
            ["BOOTING", "RESTARTING"].includes(m.status)
              ? Math.max(60, 1080 - (s.now - m.updatedAt))
              : m.status === "STOPPING"
                ? 380
                : 5000,
          ),
          s.network === "接続中" ? 490 : 5000,
        )
      : s.expiresAt && s.network !== "タイムアウト"
        ? Math.max(100, s.expiresAt - s.now + 50)
        : 0;
    if (!period || busy) return;
    const timer = setTimeout(() => send({ kind: "sync" }), period);
    return () => clearTimeout(timer);
  }, [s, error, busy]);
  if (!s)
    return (
      <article>
        <button onClick={() => jump("/labs")}>ルーム一覧</button>
        {error && id >= 21 && id <= 23 && (
          <button onClick={() => jump("/labs?campaign=1")}>霧の群島へ</button>
        )}
        <p>{error || "セッションを読み込み中…"}</p>
        {error && (
          <button onClick={() => send({ kind: "sync" })}>再試行</button>
        )}
      </article>
    );
  const r = s.roomData,
    n = r.tasks.length,
    done = s.done === n,
    ready = online(s.box),
    remaining = Math.max(0, Math.ceil((s.expiresAt - now) / 1000)),
    expired = s.network === "タイムアウト",
    visible = mode !== "room" && ready,
    split = mode === "investigate" || mode === "split" || mode === "terminal";
  const modes: [Mode, string, typeof Monitor][] = [
    ["room", "教材", PanelsTopLeft],
    ["split", "分割表示", Columns2],
    ["terminal", "端末", SquareTerminal],
    ["fullscreen", "全画面", Maximize],
    ["floating", "ウィンドウ", Monitor],
  ];
  if (s.investigation)
    modes.splice(1, 0, ["investigate", "調査デスク", FlaskConical]);
  return (
    <div className="vroom">
      <div className="barline">
        <button onClick={() => jump("/labs")}>
          <ArrowLeft />
          ルーム一覧
        </button>
        <div className="tray">
          {modes.map(([m, label, Icon]) => (
            <button
              key={m}
              disabled={m !== "room" && !ready}
              onClick={() => modeTo(m)}
              className={mode === m ? "selected" : ""}
            >
              <Icon />
              {label}
            </button>
          ))}
          <button
            disabled={!ready || !!preview}
            onClick={() =>
              window.open(
                "/labs?room=" + id + "&desktop=1",
                "_blank",
                "noopener",
              )
            }
          >
            <ExternalLink />
            別タブ
          </button>
        </div>
        <span className="push" />
        <button
          type="button"
          className={showSlides ? "selected" : ""}
          onClick={() => setShowSlides((v) => !v)}
        >
          解説スライド
        </button>
        <button
          title="マシン管理"
          onClick={() => {
            A([...new Set([0, ...expanded])]);
            M("room");
            document.querySelector(".lesson-scroll")?.scrollTo({ top: 0 });
          }}
        >
          <Monitor />
          マシン
        </button>
        <span
          className="hide"
          style={{ color: s.network === "接続完了" ? "#a3e635" : "#a8b6cc" }}
        >
          {s.network}
        </span>
        <div className="row timer">
          <Clock3 size={17} />
          {!r.minutes
            ? "制限なし"
            : formatTime(s.startedAt ? remaining : r.minutes * 60)}
        </div>
        {expired ? (
          <button className="lime" onClick={() => send({ kind: "resume" })}>
            セッション再開
          </button>
        ) : (
          !!r.minutes && (
            <button
              disabled={!s.startedAt || busy}
              onClick={() => send({ kind: "extend" })}
            >
              +30分延長
            </button>
          )
        )}
      </div>
      {s.expiresAt > 0 && remaining <= 600 && (
        <div className="vnotice" role="status">
          {expired || !remaining
            ? "利用時間終了。進捗は保存されています。"
            : "残り" +
              (remaining <= 60 ? 1 : remaining <= 300 ? 5 : 10) +
              "分以内です。必要なら延長してください。"}
        </div>
      )}
      {error && (
        <div className="vnotice row">
          {error}
          <button onClick={() => send({ kind: "sync" })}>再読込</button>
        </div>
      )}
      <div className="vwork">
        <div className="lesson-scroll">
          <div className="room-sheet">
            <Heading r={r} s={s} />
            {showSlides && (
              <StudySlides
                compact
                onStart={() => setShowSlides(false)}
                slides={[
                  {
                    badge: "SLIDE 1 / 3 ・ このルームのテーマ",
                    heading: r.title,
                    body: (
                      <>
                        <p>{r.description}</p>
                        <p>
                          対象環境: <code>{r.template}</code> ・ 難易度:{" "}
                          <code>{r.level}</code> ・ 全 {n} タスク
                        </p>
                      </>
                    ),
                  },
                  {
                    badge: "SLIDE 2 / 3 ・ 2台構成の進め方",
                    heading: "Study Box → Lab Machine の流れ",
                    body: (
                      <>
                        <p>
                          1. まず「操作用マシン（Study Box）」と「ラボマシン（Lab Machine）」を起動します。
                        </p>
                        <p>
                          2. 仮想ネットワーク接続が完了したら、上部の「分割表示」や「端末」から調査コマンドを実行します。
                        </p>
                      </>
                    ),
                  },
                  {
                    badge: "SLIDE 3 / 3 ・ 最初の目標",
                    heading: r.tasks[0]?.title || "Task 01 を確認しよう",
                    body: (
                      <p>
                        {r.tasks[0]?.question ||
                          "操作用マシンと演習用マシンを起動し、最初のタスクから順番に回答しましょう。"}
                      </p>
                    ),
                  },
                ]}
              />
            )}
            {labChanges !== null && (
              <ChangeDiffCard
                changes={labChanges}
                title="端末コマンドによる変化（BEFORE → AFTER）"
              />
            )}
            {id >= 20 && id <= 23 && (
              <Voyage chapter={done && id === 23 ? 5 : id - 19} s={s} />
            )}
            {done && (
              <article
                style={{
                  borderColor: "#a3e635",
                  marginBottom: 20,
                  background: "linear-gradient(120deg,#163631,#122237)",
                }}
              >
                <div className="row">
                  <CheckCircle2 className="ok" />
                  <div className="tag">ROOM COMPLETE</div>
                </div>
                <h2>
                  {s.dispatch
                    ? "結末 ・ " + s.dispatch.ending
                    : "全タスクをクリアしました"}
                </h2>
                <p>{s.explanations[n - 1]}</p>
                {s.summary && <Report s={s} />}
                <p>
                  獲得済み {s.earned} XP ・ ヒント{" "}
                  {s.hints.flat().filter(Boolean).length} 回
                </p>
                <div className="row wrap">
                  <button onClick={() => send({ kind: "retry" })}>
                    {id >= 21 && id <= 23
                      ? "前章の最新報告で再挑戦（追加XPなし）"
                      : "再挑戦（追加XPなし）"}
                  </button>
                  <button
                    className="lime"
                    onClick={() =>
                      jump(
                        id < 23
                          ? "/labs?room=" + (id + 1)
                          : id === 23
                            ? "/labs?campaign=1"
                            : "/labs",
                      )
                    }
                  >
                    {id < 23
                      ? id >= 20
                        ? "次の章へ"
                        : "次のルーム"
                      : "一覧に戻る"}
                    <ArrowRight />
                  </button>
                </div>
              </article>
            )}
            {r.tasks.map((t, i) => {
              const opened = expanded.includes(i);
              return (
                <section
                  key={s.sessionId + i}
                  className={
                    "task " +
                    (s.done > i ? "solved" : s.done === i ? "current" : "")
                  }
                  id={"task" + i}
                >
                  <button
                    className="task-title"
                    aria-expanded={opened}
                    onClick={() =>
                      A(
                        opened
                          ? expanded.filter((x) => x !== i)
                          : [...expanded, i],
                      )
                    }
                  >
                    <b>Task {String(i + 1).padStart(2, "0")}</b>
                    {s.done > i ? (
                      <CheckCircle2 size={17} className="ok" />
                    ) : s.done < i ? (
                      <Lock size={15} />
                    ) : null}
                    {t.title}
                    <span className="push" />
                    {opened ? <ChevronUp /> : <ChevronDown />}
                  </button>
                  <div className="task-content" hidden={!opened}>
                    {!i ? (
                      <MachinePanel
                        s={s}
                        now={now}
                        send={send}
                        open={() => modeTo("split")}
                      />
                    ) : s.dispatch ? (
                      i === s.done ? (
                        <DispatchBoard
                          s={s}
                          send={send}
                          busy={busy}
                          open={() => modeTo("investigate")}
                        />
                      ) : (
                        <p>{s.explanations[i] || t.question}</p>
                      )
                    ) : (
                      <>
                        <div className="tag">
                          {r.category} / {t.type}
                        </div>
                        <p>
                          {t.type === "FILE_STATE"
                            ? "仮想ファイルの状態を自動で確認します。"
                            : t.type === "NO_ANSWER"
                              ? "指定された操作を行うと自動で完了します。"
                              : "資料を確認し、根拠のある回答を提出しましょう。"}
                          　
                          {s.investigation ? (
                            <>
                              通信記録 <code>/evidence</code>
                            </>
                          ) : (
                            <>
                              教材フォルダ <code>~/lab</code>
                            </>
                          )}
                        </p>
                        {i === s.done && s.investigation && (
                          <>
                            <button
                              className="cyan"
                              disabled={!ready}
                              onClick={() => modeTo("investigate")}
                            >
                              調査デスクを開く
                            </button>
                            {["NUMBER", "TEXT"].includes(t.type) && (
                              <p className="ok">
                                {s.investigation.selected
                                  ? "選択中の証拠　" + s.investigation.selected
                                  : r.category === "ツール実践"
                                    ? "調査デスクの「ツール」で観測して証拠を選んでください。"
                                    : "通信ログから証拠を1件選んで回答してください。"}
                              </p>
                            )}
                          </>
                        )}
                        {i === s.done && (
                          <div className="row wrap">
                            <button
                              disabled={!ready}
                              onClick={() => modeTo("terminal")}
                            >
                              <SquareTerminal />
                              端末を開く
                            </button>
                            <button
                              disabled={!ready}
                              onClick={() => modeTo("split")}
                            >
                              <Monitor />
                              デスクトップ
                            </button>
                          </div>
                        )}
                      </>
                    )}
                    {(!s.dispatch || !i) && (
                      <Question s={s} i={i} send={send} busy={busy} />
                    )}
                  </div>
                </section>
              );
            })}
          </div>
        </div>
        {visible && split && (
          <div
            className="vdivider"
            onPointerDown={(e) =>
              e.currentTarget.setPointerCapture(e.pointerId)
            }
            onPointerMove={(e) => {
              if (e.buttons)
                W(
                  Math.min(
                    75,
                    Math.max(32, 100 - (e.clientX / innerWidth) * 100),
                  ),
                );
            }}
          />
        )}
        <div
          ref={float}
          className={"training " + mode}
          style={{
            display: visible ? "flex" : "none",
            width: split ? width + "%" : undefined,
            left:
              mode === "floating"
                ? undefined
                : mode === "fullscreen"
                  ? 0
                  : "auto",
            top:
              mode === "floating"
                ? undefined
                : mode === "fullscreen"
                  ? 0
                  : "auto",
          }}
        >
          {mode === "floating" && (
            <div
              className="row terminal-head"
              style={{ cursor: "move", touchAction: "none" }}
              onPointerDown={(e) => {
                e.currentTarget.setPointerCapture(e.pointerId);
              }}
              onPointerMove={(e) => {
                const node = float.current;
                if (!node || !e.buttons) return;
                node.style.left =
                  Math.min(
                    innerWidth - 130,
                    Math.max(0, node.offsetLeft + e.movementX),
                  ) + "px";
                node.style.top =
                  Math.min(
                    innerHeight - 160,
                    Math.max(0, node.offsetTop + e.movementY),
                  ) + "px";
              }}
            >
              <GripHorizontal />
              Study Box
            </div>
          )}
          {ready && mode === "investigate" && s.investigation && (
            <Investigation
              key={s.sessionId + (s.done >= 7 ? "-after" : "")}
              s={s}
              send={send}
              busy={busy}
            />
          )}
          {ready && (
            <div
              style={{ display: mode === "investigate" ? "none" : "contents" }}
            >
              <Workspace
                key={s.sessionId}
                s={s}
                send={send}
                mode={mode}
                user={user}
              />
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
function Heading({ s, r }: { s: View; r: PublicRoom }) {
  return (
    <div className="vheading">
      <div className="tag">
        ROOM {String(r.id).padStart(2, "0")}　/　{r.category}
      </div>
      <h1>{r.title}</h1>
      <p>{r.description}</p>
      <div className="row">
        <strong>{r.level}</strong>
        <small className="row">
          <Timer size={14} />
          {r.minutes || "制限なし"}
          {r.minutes ? " 分" : ""}
        </small>
        <small>{r.template}</small>
        <small>
          前提　
          {r.id === 1 ? "なし" : r.id < 4 ? "端末の基本" : "ファイルの読み方"}
        </small>
        <span className="push" />
        <small>
          {s.done} / {r.tasks.length} 完了（
          {Math.floor((100 * s.done) / r.tasks.length)}%）
        </small>
        <b className="ok">
          {s.earned} / {r.tasks.length * r.xp} XP
        </b>
      </div>
      <progress style={{ marginTop: 10 }} value={s.done} max={r.tasks.length} />
    </div>
  );
}
