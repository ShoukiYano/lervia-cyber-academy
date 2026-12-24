"use client";
import { useEffect, useState } from "react";
import dynamic from "next/dynamic";
import { get, set } from "idb-keyval";
import {
  Server,
  Star,
  Menu,
  Layers,
  Activity,
  Shield,
  Target,
  GraduationCap,
  Map,
  BookOpen,
  User,
  Settings,
} from "lucide-react";
import {
  observeAcademy,
  lessonXP,
  account,
  api,
  catalog,
  type Catalog,
} from "../labs/client";
import type { Item, View } from "../../lib/v2/engine";
import "./style.css";
import { dutyCourses, shifts, type ShiftAction } from "../../lib/v2/shift";
const DutyNotice = dynamic(() => import("./duty").then((m) => m.DutyNotice), {
  ssr: false,
});
const Duty = dynamic(() => import("./duty"), { ssr: false });
const Watch = dynamic(() => import("./soc"), { ssr: false });
const Operations = dynamic(() => import("./ops").then((m) => m.Operations), {
  ssr: false,
});
const Charts = dynamic(() => import("./ops").then((m) => m.Charts), {
  ssr: false,
});
const Career = dynamic(() => import("./ops").then((m) => m.Career), {
  ssr: false,
});
const Knowledge = dynamic(() => import("./knowledge"), { ssr: false });
const Planner = dynamic(() => import("./planner"), { ssr: false });
const Session = dynamic(() => import("./session"), { ssr: false });
const MapLab = dynamic(() => import("./map"), { ssr: false });
const Xray = dynamic(() => import("./xray"), { ssr: false });
const Community = dynamic(() => import("./community"), { ssr: false });
const Studio = dynamic(() => import("../studio").then((m) => m.Studio), {
  ssr: false,
});
const groups = [
  ["HOME", "Dashboard", "Cyber City"],
  ["LEARN", "Learning Paths", "Rooms"],
  [
    "PRACTICE",
    "Machines",
    "Cyber Range",
    "Network Lab",
    "Web Lab",
    "Virtual Desktop",
    "Sandbox",
  ],
  ["INVESTIGATE", "Cases", "SOC"],
  ["COMPETE", "CTF Arena", "Time Attack"],
  ["RESOURCES", "Knowledge Base", "Security Tools", "Command Wiki", "用語集"],
  ["COMMUNITY", "Teams", "Enterprise", "ランキング"],
  [
    "PROFILE",
    "Career",
    "Analytics",
    "Certification",
    "復習",
    "学習履歴",
    "設定",
  ],
  ["ADMIN", "Lab Creator", "ルーム管理"],
];
const links: Record<string, string> = {
  "Security Tools": "/tools",
  ルーム管理: "/admin/labs",
};
for (const [label, i] of Object.entries({
  "Virtual Desktop": 1,
  Sandbox: 5,
  "Command Wiki": 6,
  用語集: 15,
  ランキング: 10,
  設定: 12,
}))
  links[label] = "/?from=labs&section=" + i;
import { assignments, orgFor, type Change } from "../../lib/v2/range";
import { drills } from "../../lib/v2/practical";
import { paths, modules, courseFor } from "../../lib/v2/courses";
const icons = [
  Layers,
  GraduationCap,
  Server,
  Shield,
  Target,
  BookOpen,
  Activity,
  User,
  Settings,
];
const day = (n: number) => new Date(n).toLocaleDateString("sv-SE");
async function call(
  user: string,
  id?: string,
  action = "sync",
  step?: number,
  answer?: string,
  report?: string,
  change?: Change,
  duty?: ShiftAction,
) {
  const run = async () => {
    const key = "academy-v2:" + user,
      old = await get(key);
    const view = await api<View>(
      {
        roomProof:
          user === "guest" && action === "start" && courseFor(id)
            ? (await get("vl:guest:" + courseFor(id)!.room))?.proof
            : undefined,
        id,
        change,
        duty,
        action,
        step,
        answer,
        report,
        ...old,
      },
      user,
      "/api/v2",
    );
    view.receivedAt = performance.now();
    await set(key, {
      earned: view.earned,
      proof: view.proof,
      version: view.state.version,
    });
    if (action !== "sync")
      localStorage.setItem(key + ":revision", String(view.state.version));
    return view;
  };
  return navigator.locks
    ? navigator.locks.request("academy-v2:" + user, run)
    : run();
}
function Creator({ user }: { user: string }) {
  const key = "v2:drafts:" + user;
  const [versions, setVersions] = useState<
    { at: number; data: import("../../lib/exercise").Exercise }[]
  >(() => JSON.parse(localStorage.getItem(key) || "[]"));
  const [selected, select] = useState(0);
  return (
    <>
      <p>
        このブラウザに最新20版を保存します。教材に反映すると新版ができます。
      </p>
      <div className="vb">
        {versions.map((v, i) => (
          <button
            key={v.at}
            aria-pressed={i === selected}
            onClick={() => select(i)}
          >
            {new Date(v.at).toLocaleString("ja-JP")}
          </button>
        ))}
      </div>
      <Studio
        key={versions[selected]?.at}
        value={versions[selected]?.data}
        save={(data) => {
          const next = [{ at: Date.now(), data }, ...versions].slice(0, 20);
          localStorage.setItem(key, JSON.stringify(next));
          setVersions(next);
          select(0);
        }}
      />
    </>
  );
}
export default function Portal() {
  const [focusOrg, focus] = useState<number>();
  const [dutyMode, setDutyMode] = useState(false);
  const [company, setCompany] = useState(0),
    [progress, stage] = useState(""),
    [lessonPoints, LP] = useState(0),
    [user, U] = useState(""),
    [view, V] = useState<View>(),
    [rooms, C] = useState<Catalog>(),
    [items, I] = useState<Item[]>([]),
    [page, G] = useState("Dashboard"),
    [item, F] = useState<Item>(),
    [collapsed, T] = useState(false),
    [search, Q] = useState(""),
    [error, E] = useState(""),
    [busy, B] = useState(false),
    [fav, H] = useState<string[]>([]),
    [recent, L] = useState<string[]>([]),
    [layout, D] = useState("カード"),
    [filter, W] = useState<string[]>([]),
    [path, P] = useState(0);
  useEffect(() => {
    account()
      .then(async (u) => {
        U(u);
        H(JSON.parse(localStorage.getItem("stars" + u) || "[]"));
        L(JSON.parse(localStorage.getItem("recent" + u) || "[]"));
        const data = await call(u);
        I(data.items!);
        V(data);
        const target = data.items?.find((a) => a.id === location.hash.slice(1));
        const route = /^#soc-live-([0-7])$/.exec(location.hash);
        if (
          location.hash === "#soc-duty" ||
          location.hash === "#soc-delivery"
        ) {
          G("SOC");
          setDutyMode(true);
        }
        if (route) {
          setCompany(Number(route[1]));
          G("SOC");
        }
        if (target) {
          V(await call(u, target.id));
          F(target);
          G(target.kind);
        }
        C(await catalog(u));
        LP(await lessonXP(u));
      })
      .catch((e) => E(e.message));
  }, []);
  const watching = item?.id;
  useEffect(() => {
    if (!user) return;
    let live = true;
    function refresh() {
      call(user, watching)
        .then((next) => {
          if (live)
            V((current) =>
              !current || next.state.version > current.state.version
                ? next
                : current,
            );
        })
        .catch(() => {
          if (live) E("別タブの更新を取得できません。再読み込みしてください。");
        });
    }
    function update(e: StorageEvent) {
      if (e.key === "academy-v2:" + user + ":revision") refresh();
    }
    const disconnect = observeAcademy(user, "progress", (version) => {
      if (!version) return;
      void get("academy-v2:" + user).then((cached) => {
        if (live && version > (cached?.version ?? 0)) refresh();
      });
    });
    const resume = () => {
      if (!document.hidden && user !== "guest") refresh();
    };
    document.addEventListener("visibilitychange", resume);
    window.addEventListener("storage", update);
    return () => {
      live = false;
      window.removeEventListener("storage", update);
      disconnect();
      document.removeEventListener("visibilitychange", resume);
    };
  }, [user, watching]);
  function go(p: string) {
    if (busy) return;
    const next = [p, ...recent.filter((x) => x !== p)].slice(0, 5);
    L(next);
    localStorage.setItem("recent" + user, JSON.stringify(next));
    if (links[p]) return location.assign(links[p]);
    history.replaceState(
      null,
      "",
      p === "SOC"
        ? dutyMode
          ? "/v2#soc-duty"
          : "/v2#soc-live-" + company
        : "/v2",
    );
    G(p);
    F(undefined);
    Q("");
    W([]);
    E("");
    window.scrollTo(0, 0);
  }
  const dutyControl = {
    source: view?.state.shift,
    version: view?.state.version ?? 0,
    submit: handleDuty,
    back: (org: number) => {
      focus(org);
      showDuty();
    },
  };
  function showDuty() {
    if (busy) return;
    go("SOC");
    setDutyMode(true);
    history.replaceState(null, "", "#soc-duty");
  }
  function selectSoc(org: number) {
    setDutyMode(false);
    setCompany(org);
    history.replaceState(null, "", "#soc-live-" + org);
  }
  function openSoc(org: number) {
    if (busy) return;
    go("SOC");
    selectSoc(org);
  }
  async function act(
    a: Item,
    action = "sync",
    answer?: string,
    report?: string,
  ) {
    if (busy) return;
    B(true);
    E("");
    try {
      const data = await call(
        user,
        a.id,
        action,
        view?.state.runs[a.id]?.step,
        answer,
        report,
      );
      V(data);
      F(a);
      G(a.kind);
      Q("");
      history.replaceState(null, "", "#" + a.id);
      if (action === "sync") window.scrollTo(0, 0);
    } catch (e) {
      E((e as Error).message);
    } finally {
      B(false);
    }
  }
  async function handleDuty(cmd: ShiftAction) {
    if (cmd.op === "begin") {
      focus(undefined);
      history.replaceState(null, "", "#soc-duty");
    }
    if (busy) return;
    B(true);
    E("");
    try {
      const result = await call(
        user,
        "soc1",
        "duty",
        undefined,
        undefined,
        undefined,
        undefined,
        cmd,
      );
      V(item ? { ...result, detail: view?.detail, message: "" } : result);
      return result.message;
    } catch {
      E(
        "当番記録を保存できません。別タブの更新を確認して再読み込みしてください。",
      );
    } finally {
      B(false);
    }
  }
  async function operate(org: number, change: Change) {
    if (busy) return;
    B(true);
    E("");
    try {
      const phases = {
        power: ["電源状態を変更中", "依存経路を再評価中"],
        preserve: ["監視記録を取得中", "保全コピーを作成中"],
        fix: ["変更内容を審査中", "適用条件を確認中"],
        probe: ["業務経路を確認中", "監視サーバーの受信状態を照合中"],
        reset: ["初期構成を復元中"],
        scenario: ["障害を再現中"],
        watch: ["監視を開始中"],
        diagnose: ["通信とアラートを照合中"],
        hold: ["業務受付を切り替え中"],
        repair: ["滞留処理を再照合中"],
        forward: [],
        divert: ["代行処理を切り替え中"],
        fallback: ["代替窓口へ引き継ぎ中"],
      };
      for (const text of phases[change.op]) {
        stage(text);
        await new Promise((resolve) => setTimeout(resolve, 350));
      }
      V(
        await call(
          user,
          item?.id ?? assignments[org][0],
          "range",
          undefined,
          undefined,
          undefined,
          change,
        ),
      );
    } catch {
      E("状態が変わりました。再読み込みして再試行してください。");
    } finally {
      stage("");
      B(false);
    }
  }
  function star(id: string) {
    const next = fav.includes(id) ? fav.filter((x) => x !== id) : [...fav, id];
    H(next);
    localStorage.setItem("stars" + user, JSON.stringify(next));
  }
  if (!view)
    return (
      <div className="vp">
        {error || "演習記録を読み込んでいます…"}
        {error && <button onClick={() => location.reload()}>再試行</button>}
      </div>
    );
  const { runs, history: events } = view.state,
    now = view.now;
  const done = items.filter((x) => runs[x.id]?.done),
    other =
      lessonPoints +
      Object.values(rooms?.scores ?? {}).reduce((n, x) => n + x.earned, 0),
    xp = view.earned + other,
    level = Math.floor(xp / 500) + 1;
  const complete = (id: string) =>
    !!runs[id]?.done ||
    !!rooms?.rooms.some(
      (r) => String(r.id) === id && rooms.scores[r.id]?.done >= r.tasks.length,
    );
  const due = items.filter((x) => (runs[x.id]?.due ?? Infinity) <= now);
  const days = new Set(events.map((e) => day(e.at)));
  let streak = 0;
  while (days.has(day(now - streak * 86400000))) streak++;
  const active = items.filter((x) => runs[x.id]?.end > now);
  const title = (id: string) =>
    items.find((x) => x.id === id)?.title ||
    rooms?.rooms.find((r) => String(r.id) === id)?.title ||
    id;
  function launch(id: string) {
    const a = items.find((x) => x.id === id);
    if (a) act(a);
    else location.assign("/labs?room=" + id);
  }
  const find = (s: string) => s.toLowerCase().includes(search.toLowerCase());
  const filtered = items.filter((x) =>
    search
      ? find([x.title, x.topic, x.story, x.kind].join(" "))
      : page === "復習"
        ? due.includes(x)
        : x.kind === page,
  );
  function tags(x: Item) {
    return [
      x.os,
      x.level,
      x.topic,
      complete(x.id) ? "攻略済み" : runs[x.id] ? "攻略中" : "未挑戦",
      fav.includes(x.id) ? "お気に入り" : "",
      x.minutes <= 15 ? "15分以内" : "16分以上",
    ];
  }
  const list = filtered.filter((x) =>
    filter.every((v, i) => !v || tags(x)[i] === v),
  );
  function cards(rows: Item[]) {
    return (
      <div
        className={
          layout === "カード"
            ? "vcards"
            : layout === "マップ"
              ? "vroute"
              : "vtable"
        }
      >
        {rows.map((x, i) => (
          <div key={x.id} className="vcard">
            <button className="vopen" disabled={busy} onClick={() => act(x)}>
              {layout === "マップ" ? i + 1 : <Server />}
              <span>
                {x.os}　/　{x.level}
              </span>
              <strong>{x.title}</strong>
              {view?.state.ranges?.[orgFor(x.id)]?.cascade && (
                <small>
                  ● 連鎖障害　
                  {view.state.ranges[orgFor(x.id)].cascade?.finish?.title ??
                    "対応中"}
                </small>
              )}
              <small>
                {x.topic} • {x.minutes}分
              </small>
              <b>
                {tags(x)[3]}　{x.xp} XP
              </b>
            </button>
            <button
              aria-label={x.title + " お気に入り"}
              onClick={() => star(x.id)}
            >
              <Star fill={fav.includes(x.id) ? "#ffb020" : "none"} />
            </button>
          </div>
        ))}
      </div>
    );
  }
  const feed = (
    <div className="panel">
      <h3>Activity　/　記録は最新300件</h3>
      {events.length === 0
        ? "演習を起動すると記録が残ります。"
        : events.slice(0, page === "Dashboard" ? 5 : 300).map((e, i) => (
            <button key={i} className="evidence" onClick={() => launch(e.id)}>
              {new Date(e.at).toLocaleString("ja-JP")}　{title(e.id)}　{e.event}
            </button>
          ))}
    </div>
  );
  const daily = Math.floor(now / 86400000);
  const attempts = events.filter((v) => /^(正解|不正解)/.test(v.event));
  const training = Math.floor(
    Object.values(runs).reduce(
      (n, r) =>
        n +
        r.elapsed +
        (r.end ? Math.max(0, Math.min(now, r.end) - r.start) : 0),
      0,
    ) / 60000,
  );
  const dashboard = (
    <>
      <div className="vhero">
        <small>FIELD OPERATIONS　 /　 LEVEL {level}</small>
        <h1>
          {localStorage.getItem(user + "name") || "student"}　•　
          {level < 3 ? "Trainee" : level < 8 ? "Analyst" : "Specialist"}
        </h1>
        <b>
          {xp} XP　次のレベルまで {500 - (xp % 500)} XP
        </b>
        <progress max={500} value={xp % 500} />
        <small>
          V2 {view.earned} XP　/　既存教材 {other} XP
        </small>
        <div className="vb">
          <button
            className="primary"
            onClick={() => launch(events[0]?.id || "Genesis")}
          >
            {events.length ? "前回の演習を開く" : "Genesis で始める"} →
          </button>
          <button onClick={() => go("Cyber City")}>
            <Map /> Cyber City
          </button>
        </div>
      </div>
      <div className="vstats">
        {[
          ["MACHINES", done.filter((x) => x.kind === "Machines").length],
          [
            "FLAGS",
            done.filter((x) => ["Machines", "CTF Arena"].includes(x.kind))
              .length,
          ],
          [
            "ROOMS",
            rooms?.rooms.filter((x) => complete(String(x.id))).length ?? "…",
          ],
          ["起動時間", training + "分"],
          ["連続学習", streak + "日"],
          ["復習", due.length],
        ].map(([a, b]) => (
          <div key={a}>
            <small>{a}</small>
            <h2>{b}</h2>
          </div>
        ))}
      </div>
      <h2>本日の挑戦　/　今週の事件</h2>
      {cards([
        items[10 + (daily % 30)],
        items[40 + (Math.floor(daily / 7) % 10)],
      ])}
      <h2>稼働中　{active.length}</h2>
      {cards(active)}
      {feed}
    </>
  );
  const roadmap = (
    <>
      <Planner
        user={user}
        launch={launch}
        complete={complete}
        items={items}
        rooms={rooms}
      />
      <div className="vb">
        <select value={path} onChange={(e) => P(+e.target.value)}>
          {paths.map((p, i) => (
            <option value={i} key={p}>
              {p}
            </option>
          ))}
        </select>
      </div>
      {[modules[path].split(" ")].map((ids) => (
        <div key={path} className="panel">
          <h2>{paths[path]}</h2>
          {path === 2 && (
            <button className="evidence" onClick={showDuty}>
              Linux Administrator ・ 当番で障害を手動復旧　
              {view.state.terminalPass ? "合格" : "未達成"}
            </button>
          )}
          {path === 3 && (
            <button className="evidence" onClick={showDuty}>
              追加実技 ・{" "}
              {view.state.networkPass ? "合格" : "始業前の医療・物流"}　A-106
              の経路を保全して当番を完了
            </button>
          )}
          {dutyCourses.map(
            (d, i) =>
              path === d.path && (
                <div key={i} className="vbrief">
                  <b>追加実技 ・ {shifts[i]}</b>
                  <p>{d.goal}</p>
                  <button onClick={showDuty}>
                    {view.state.dutyPass?.[i]
                      ? "合格済み ・ 再挑戦"
                      : "当番シナリオを選ぶ"}
                  </button>
                </div>
              ),
          )}
          {drills
            .filter((d) => d.course === path)
            .map((d) => (
              <div key={d.org} className="vbrief">
                <b>追加実技 ・ {assignments[d.org][0]}</b>
                <p>{d.goal}</p>
                <button onClick={() => openSoc(d.org)}>
                  {view.state.practical?.[d.org]
                    ? "合格済み ・ 再挑戦"
                    : "SOC実技を開く"}
                </button>
              </div>
            ))}
          <button
            disabled={!ids.every(complete)}
            onClick={() => launch("exam" + path)}
          >
            {ids.every(complete) ? "修了試験を受ける" : "全課題達成で試験解放"}
          </button>
          <progress value={ids.filter(complete).length} max={ids.length} />
          <p>
            {Math.round((ids.filter(complete).length * 100) / ids.length)}
            %　残り約{" "}
            {ids
              .filter((id) => !complete(id))
              .reduce(
                (n, id) =>
                  n +
                  (items.find((x) => x.id === id)?.minutes ||
                    rooms?.rooms.find((r) => String(r.id) === id)?.minutes ||
                    0),
                0,
              )}{" "}
            分　前の課題を完了すると次へ進めます。
          </p>
          <div className="vroute">
            {ids.map((id, i) => (
              <button
                key={id}
                disabled={!ids.slice(0, i).every(complete)}
                onClick={() => launch(id)}
              >
                {["基礎ルーム", "応用", "総合課題"][i]}　{title(id)}　
                {complete(id)
                  ? "✓ 完了"
                  : !ids.slice(0, i).every(complete)
                    ? "未解放"
                    : runs[id]
                      ? "学習中"
                      : "挑戦可能"}
              </button>
            ))}
          </div>
        </div>
      ))}
    </>
  );
  return (
    <div className={"vp " + (collapsed ? "fold" : "")}>
      <div className="vnav">
        <button onClick={() => T(!collapsed)}>
          <Menu />
          {collapsed ? "" : "LERVIA　/　V2"}
        </button>
        {!collapsed && (
          <>
            <button onClick={() => location.assign("/?from=labs")}>
              ← Academy
            </button>
            {groups.map(([name, ...pages], i) => {
              const Icon = icons[i];
              return (
                <div key={name}>
                  <small>
                    <Icon size={14} /> {name}
                  </small>
                  {pages
                    .filter((p) => p !== "ルーム管理" || rooms?.admin)
                    .map((p) => (
                      <button
                        key={p}
                        aria-pressed={page === p}
                        onClick={() => go(p)}
                      >
                        {p}
                      </button>
                    ))}
                </div>
              );
            })}
          </>
        )}
      </div>
      <div className="vmain">
        <div className="vb vtop">
          <button onClick={() => T(!collapsed)}>
            <Menu />
          </button>
          <input
            placeholder="教材・機能を横断検索"
            value={search}
            onChange={(e) => {
              Q(e.target.value);
              W([]);
            }}
          />
          <small>教育用シミュレーター • 架空環境</small>
          <b>
            LV {level}　{xp} XP
          </b>
        </div>
        {view.state.shift &&
          view.state.shift.score === undefined &&
          (page !== "SOC" || !dutyMode || item || search) && (
            <DutyNotice view={view} show={showDuty} user={user} />
          )}
        {error && <p role="alert">{error}</p>}
        {progress && (
          <div className="vsync" role="status">
            {progress}
            <progress />
          </div>
        )}
        {item && !search ? (
          <Session
            launch={launch}
            duty={dutyControl}
            openSoc={openSoc}
            openRange={(org) => {
              setCompany(org);
              go("Cyber Range");
            }}
            operate={operate}
            key={item.id + "-" + view.state.runs[item.id]?.start}
            item={item}
            user={user}
            view={view}
            busy={busy}
            act={(a, b, c) => act(item, a, b, c)}
            close={() => go(item.kind)}
          />
        ) : (
          <>
            <div className="vb">
              <h1>{search ? "検索結果" : page}</h1>
              <button
                aria-label="ページをお気に入り"
                onClick={() => star(page)}
              >
                <Star fill={fav.includes(page) ? "#ffb020" : "none"} />
              </button>
            </div>
            {search && (
              <div className="vb">
                {groups
                  .flatMap((g) => g.slice(1))
                  .filter(
                    (p) => find(p) && (p !== "ルーム管理" || rooms?.admin),
                  )
                  .map((p) => (
                    <button key={p} onClick={() => go(p)}>
                      {p}
                    </button>
                  ))}
              </div>
            )}
            {!search && page === "Dashboard" && (
              <>
                <div className="vb">
                  {[...new Set([...fav, ...recent])].map((p) => (
                    <button
                      key={p}
                      onClick={() =>
                        items.some((x) => x.id === p) ? launch(p) : go(p)
                      }
                    >
                      {fav.includes(p) ? "★ " : "↗ "}
                      {title(p)}
                    </button>
                  ))}
                </div>
                {dashboard}
              </>
            )}
            {!search && page === "Knowledge Base" && (
              <Knowledge user={user} launch={launch} />
            )}
            {!search && page === "Learning Paths" && roadmap}
            {(search || page === "Rooms") && (
              <div className="vcards">
                {rooms?.rooms
                  .filter((r) =>
                    find(
                      r.title +
                        r.description +
                        r.category +
                        r.tasks.map((t) => t.title + t.question).join(" "),
                    ),
                  )
                  .map((r) => (
                    <div className="panel" key={r.id}>
                      <small>
                        {r.category} • {r.minutes} 分
                      </small>
                      <p>{r.description}</p>
                      <details>
                        <summary>課題一覧</summary>
                        {r.tasks.map((t, i) => (
                          <p key={i}>
                            {i + 1}　{t.title}　{t.question}
                          </p>
                        ))}
                      </details>
                      <button
                        className="evidence"
                        disabled={
                          r.id >= 21 &&
                          r.id <= 23 &&
                          !complete(String(r.id - 1))
                        }
                        onClick={() => launch(String(r.id))}
                      >
                        {r.title}　{rooms.scores[r.id]?.done || 0}/
                        {r.tasks.length}　{r.xp} XP
                      </button>
                    </div>
                  ))}
              </div>
            )}
            {!search && ["Teams", "Enterprise"].includes(page) && (
              <Community
                key={page}
                items={items}
                user={user}
                kind={page}
                launch={launch}
              />
            )}
            {!search && page === "Time Attack" && (
              <div className="panel">
                <h2>初回CTF　タイムアタック</h2>
                <p>
                  開始から5分間。停止・初期化中も競技時間は進みます。500点から経過秒数、誤答1回50点、ヒント100点を引きます。時間超過は0点です。
                </p>
                {[7, 28].map((days) => {
                  const n = days * 86400000,
                    start = Math.floor((now - 345600000) / n) * n + 345600000;
                  const races = (view.state.races ?? []).filter(
                    (x) => x.at >= start,
                  );
                  return (
                    <div key={n}>
                      <h3>
                        {days === 7 ? "今週" : "シーズン（4週）"}　{day(start)}{" "}
                        〜　{races.reduce((n, x) => n + x.points, 0)} pt
                      </h3>
                    </div>
                  );
                })}
                {view.state.races?.map((x) => (
                  <p key={x.id}>
                    {title(x.id)}　{(x.ms / 1000).toFixed(1)} 秒　{x.points} pt
                  </p>
                ))}
                <h3>未クリアの問題</h3>
                {cards(
                  items.filter(
                    (x) => x.kind === "CTF Arena" && !complete(x.id),
                  ),
                )}
              </div>
            )}
            {!search && page === "SOC" && (
              <>
                <div className="vb">
                  <button
                    aria-pressed={!dutyMode}
                    onClick={() => selectSoc(company)}
                  >
                    企業別の監視
                  </button>
                  <button
                    aria-pressed={dutyMode}
                    onClick={() => {
                      setDutyMode(true);
                      history.replaceState(null, "", "#soc-duty");
                    }}
                  >
                    同時多発アラート当番
                  </button>
                </div>
                {dutyMode ? (
                  <Duty
                    key={view.state.shift?.start}
                    focusOrg={focusOrg}
                    view={view}
                    busy={busy}
                    map={(org) => {
                      setCompany(org);
                      go("Cyber Range");
                    }}
                    launch={launch}
                    submit={handleDuty}
                    open={selectSoc}
                  />
                ) : (
                  <>
                    <Watch
                      key={company + "-" + view.state.ranges?.[company]?.opened}
                      org={company}
                      select={selectSoc}
                      openMap={() => go("Cyber Range")}
                      launch={launch}
                      view={view}
                      busy={busy}
                      operate={operate}
                    />
                    <Operations
                      now={now}
                      items={items}
                      runs={runs}
                      launch={launch}
                    />
                  </>
                )}
              </>
            )}
            {!search && page === "Analytics" && (
              <Charts items={items} runs={runs} />
            )}
            {!search && page === "Analytics" && (
              <div className="panel">
                <h2>直近の判定　{attempts.length} 件</h2>
                <p>
                  正答率　
                  {attempts.length
                    ? Math.round(
                        (attempts.filter((x) => x.event.startsWith("正解"))
                          .length *
                          100) /
                          attempts.length,
                      ) + "%"
                    : "未計測"}
                  　｜　ヒント表示{" "}
                  {events.filter((x) => x.event.startsWith("ヒント")).length} 回
                </p>
                <div className="vb">
                  {Array.from({ length: 28 }, (_, i) =>
                    day(now - (27 - i) * 86400000),
                  ).map((d) => (
                    <span
                      key={d}
                      title={d}
                      style={{
                        padding: 5,
                        background: days.has(d) ? "#186a87" : "#152036",
                      }}
                    >
                      {d.slice(-2)}
                    </span>
                  ))}
                </div>
                {Array.from(new Set(items.map((v) => v.topic))).map((t) => (
                  <div key={t}>
                    {t}　{done.filter((x) => x.topic === t).length} /{" "}
                    {items.filter((x) => x.topic === t).length}
                    <progress
                      value={done.filter((x) => x.topic === t).length}
                      max={items.filter((x) => x.topic === t).length}
                    />
                  </div>
                ))}
              </div>
            )}
            {!search && page === "Certification" && (
              <div className="panel">
                <h2>コース別修了試験</h2>
                {paths.map((name, i) => {
                  const id = "exam" + i,
                    r = runs[id];
                  return (
                    <div key={name} className="vb">
                      <button
                        disabled={!modules[i].split(" ").every(complete)}
                        onClick={() => launch(id)}
                      >
                        {name}　{r?.certificate ? r.score + "点" : "受験"}
                      </button>
                      {r?.certificate && (
                        <a href={"/verify/" + r.certificate}>修了証・検証URL</a>
                      )}
                    </div>
                  );
                })}
                <h2>当番対応　実技評価</h2>
                <button className="evidence" onClick={showDuty}>
                  Linux Administrator　
                  {view.state.terminalPass ? "合格" : "未達成"}
                  　当番の仮想端末で1件を調査・復旧し、予防策を適用して完了
                </button>
                <button className="evidence" onClick={showDuty}>
                  Network Fundamentals　
                  {view.state.networkPass ? "合格" : "未達成"}
                  　始業前の医療・物流で A-106 の経路を保全して全件対応
                </button>
                {dutyCourses.map((d, i) => (
                  <button key={i} className="evidence" onClick={showDuty}>
                    {paths[d.path]}　{shifts[i]}　
                    {view.state.dutyPass?.[i] ? "合格" : "未達成"}
                    <br />
                    {d.goal}
                  </button>
                ))}
                <h2>連鎖障害　実技評価</h2>
                <p>
                  修了試験とは別に、SOC連携演習での操作から合否を判定します。
                </p>
                {drills.map((d) => (
                  <button
                    key={d.org}
                    className="evidence"
                    onClick={() => openSoc(d.org)}
                  >
                    {paths[d.course]}　
                    {view.state.practical?.[d.org]
                      ? "合格 ・ " + view.state.practical[d.org].event
                      : "未達成"}
                    <br />
                    {d.goal}
                  </button>
                ))}
                <h2>調査基礎　修了課題</h2>
                <p>
                  基礎演習と総合課題に合格すると個人用の学習証明を印刷できます。公的資格ではありません。
                </p>
                {["Genesis", "ctf1", "case1", "soc1", "Nightmare"].map((id) => (
                  <button
                    className="evidence"
                    key={id}
                    onClick={() => launch(id)}
                  >
                    {complete(id) ? "✓" : "○"}　{title(id)}
                  </button>
                ))}
                {["Genesis", "ctf1", "case1", "soc1", "Nightmare"].every(
                  complete,
                ) && (
                  <div className="vcert">
                    <h1>LERVIA　修了証</h1>
                    {localStorage.getItem(user + "name") || "student"}{" "}
                    様　調査基礎課程修了　
                    {day(
                      Math.max(
                        ...[
                          "Genesis",
                          "ctf1",
                          "case1",
                          "soc1",
                          "Nightmare",
                        ].map((id) => runs[id].done!),
                      ),
                    )}
                    <button onClick={() => window.print()}>印刷</button>
                  </div>
                )}
              </div>
            )}
            {!search && page === "学習履歴" && feed}
            {!search && page === "Career" && (
              <>
                <Career user={user} items={items} runs={runs} launch={launch} />
                <h3>職種別の達成度　/　全課題で認定バッジ</h3>
                {modules.map((m, i) => (
                  <button
                    className="evidence"
                    key={m}
                    onClick={() => {
                      P(i);
                      go("Learning Paths");
                    }}
                  >
                    {paths[i]}{" "}
                    <progress
                      value={m.split(" ").filter(complete).length}
                      max={3}
                    />
                    {m.split(" ").every(complete) ? "🏅" : "研修中"}
                  </button>
                ))}
                <h3>学習日</h3>
                {Array.from(days).join("　")}
              </>
            )}
            {!search &&
              ["Cyber City", "Cyber Range", "Network Lab"].includes(page) && (
                <MapLab
                  duty={page === "Cyber Range" ? dutyControl : undefined}
                  openSoc={openSoc}
                  now={view.now}
                  receivedAt={view.receivedAt}
                  initialOrg={page === "Cyber Range" ? company : 0}
                  ranges={view.state.ranges}
                  busy={busy}
                  operate={operate}
                  key={page}
                  page={page}
                  user={user}
                  items={items}
                  runs={runs}
                  launch={launch}
                />
              )}
            {!search && page === "Web Lab" && <Xray />}
            {!search && page === "Lab Creator" && <Creator user={user} />}
            {(search ||
              ["Machines", "SOC", "Cases", "CTF Arena", "復習"].includes(
                page,
              )) && (
              <>
                <div className="vb">
                  {["OS", "難易度", "分野", "進捗", "★", "時間"].map((v, i) => (
                    <select
                      key={v}
                      aria-label={v}
                      value={filter[i] || ""}
                      onChange={(e) => {
                        const next = filter.slice();
                        next[i] = e.target.value;
                        W(next);
                      }}
                    >
                      <option value="">{v}</option>
                      {Array.from(
                        new Set(
                          filtered.map((x) => tags(x)[i]).filter(Boolean),
                        ),
                      ).map((a) => (
                        <option key={a}>{a}</option>
                      ))}
                    </select>
                  ))}
                  <select value={layout} onChange={(e) => D(e.target.value)}>
                    <option>カード</option>
                    <option>テーブル</option>
                    <option>マップ</option>
                  </select>
                </div>
                {list.length ? cards(list) : <p>該当する演習はありません。</p>}
              </>
            )}
          </>
        )}
      </div>
    </div>
  );
}
