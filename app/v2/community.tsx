import { useEffect, useState } from "react";
import { observeAcademy, teamRanks, workspace } from "../labs/client";
import type { Item } from "../../lib/v2/engine";
function League({ sid }: { sid: string }) {
  const [period, P] = useState(7),
    [results, R] = useState<Awaited<ReturnType<typeof teamRanks>>>(),
    [error, E] = useState("");
  useEffect(() => {
    let live = true;
    teamRanks(sid, period)
      .then((data) => {
        if (live) {
          R(data);
          E("");
        }
      })
      .catch(() => {
        if (live) E("競技記録を取得できません。SQL 009 を確認してください");
      });
    return () => {
      live = false;
    };
  }, [sid, period]);
  return (
    <details>
      <summary>チーム内CTF順位</summary>
      <div className="vb">
        {[7, 28].map((n) => (
          <button
            key={n}
            aria-pressed={period === n}
            onClick={() => {
              R(undefined);
              P(n);
            }}
            disabled={period === n}
          >
            {n === 7 ? "今週" : "今季"}
          </button>
        ))}
      </div>
      {error ||
        (!results
          ? "集計中"
          : !results.length
            ? "記録なし"
            : results.map((v, i) => (
                <p key={v.player}>
                  {i + 1}位　{v.player.slice(0, 8)}　{v.solved}問　{v.points}{" "}
                  pt　{(v.elapsed_ms / 1000).toFixed(1)}秒
                </p>
              )))}
    </details>
  );
}
type Space = {
  spaces: { id: string; name: string }[];
  id?: string;
  role: string;
  name: string;
  invite?: string;
  task: string;
  members: { person: string; role: string; done: boolean; best?: number }[];
  notes: { person: string; body: string; created_at: string }[];
};
export default function Community({
  kind,
  items,
  user,
  launch,
}: {
  kind: string;
  items: Item[];
  user: string;
  launch: (id: string) => void;
}) {
  const [data, D] = useState<Space>(),
    [error, E] = useState(""),
    [busy, B] = useState(false);
  useEffect(() => {
    let live = true;
    if (user !== "guest")
      workspace({ mode: "read", category: kind })
        .then((v) => {
          if (live) D(v);
        })
        .catch((e) => E(e.message));
    return () => {
      live = false;
    };
  }, [user, kind]);
  const selected = data?.id;
  const [generation, bump] = useState(0);
  useEffect(() => {
    if (!selected || busy) return;
    let live = true,
      timer: ReturnType<typeof setTimeout>;
    const refresh = () => {
      clearTimeout(timer);
      timer = setTimeout(async () => {
        if (!live || document.hidden) return;
        try {
          const fresh = await workspace({
            mode: "read",
            category: kind,
            sid: selected,
          });
          if (live) {
            D(fresh);
            bump((n) => n + 1);
          }
        } catch {
          if (!live) return;
          D(undefined);
          E("所属情報が変更されました。再読み込みしてください。");
        }
      }, 300);
    };
    const disconnect = observeAcademy(user, "workspace", (_, marker) => {
      if (marker) refresh();
    });
    document.addEventListener("visibilitychange", refresh);
    return () => {
      live = false;
      clearTimeout(timer);
      disconnect();
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [user, kind, selected, busy]);
  if (user === "guest")
    return (
      <div className="panel">
        所属と権限の確認には会員ログインが必要です。
        <button onClick={() => location.assign("/")}>ログイン画面へ</button>
      </div>
    );
  async function send(
    mode: string,
    entry = "",
    sid = data?.id,
    target?: string,
  ) {
    B(true);
    E("");
    try {
      D(await workspace({ mode, category: kind, entry, sid, target }));
    } catch (e) {
      E((e as Error).message);
    } finally {
      B(false);
    }
  }
  const manage = data && ["Owner", "Leader"].includes(data.role);
  return (
    <fieldset disabled={busy || !data}>
      <p>
        Teamsでは初回CTFの期間内合計点・件数・時間も共有します。参加すると、割り当てられた課題の達成状況・最短時間と会員識別子が所属先で共有されます。
      </p>
      {error}
      {["create", "join"].map((mode, i) => (
        <form
          className="vb"
          key={mode}
          action={(form) => send(mode, String(form.get("entry")).trim())}
        >
          <input
            required
            name="entry"
            maxLength={64}
            placeholder={i ? "招待コード" : "名称"}
          />
          <button>{i ? "参加" : "作成"}</button>
        </form>
      ))}
      <div className="vb">
        {data?.spaces.map((s) => (
          <button key={s.id} onClick={() => send("read", "", s.id)}>
            {s.name}
          </button>
        ))}
      </div>
      {data?.id && (
        <>
          <h2>
            {data.name}　/　{data.role}
          </h2>
          {data.role === "Owner" ? (
            <button
              onClick={() => {
                if (
                  confirm(
                    "この組織をアーカイブし、全員のアクセスを停止しますか？",
                  )
                )
                  send("archive");
              }}
            >
              組織をアーカイブ
            </button>
          ) : (
            <button
              onClick={() => {
                if (confirm("自分の共有メモも削除されます。退会しますか？"))
                  send("leave");
              }}
            >
              退会
            </button>
          )}
          {data.invite && (
            <p>
              招待コード　{data.invite}
              <button onClick={() => send("rotate")}>招待コードを更新</button>
            </p>
          )}
          <div className="vb">
            {manage && (
              <select
                aria-label="課題を割り当て"
                value={data.task}
                onChange={(e) => send("assign", e.target.value)}
              >
                {items.map((x) => (
                  <option key={x.id} value={x.id}>
                    {x.title}
                  </option>
                ))}
              </select>
            )}
            {items.some((x) => x.id === data.task) && (
              <button onClick={() => launch(data.task)}>
                課題を開く　{items.find((x) => x.id === data.task)?.title}
              </button>
            )}
            <button onClick={() => send("read")}>進捗更新</button>
          </div>
          {data.members
            .toSorted((a, b) => (a.best ?? Infinity) - (b.best ?? Infinity))
            .map((m) => (
              <div key={m.person} className="vb">
                {m.person.slice(0, 8)}　{m.role}　
                {m.done ? "✓ " + (m.best || 0) / 1000 + "秒" : "未完了"}
                {data.role === "Owner" && m.role !== "Owner" && (
                  <>
                    <button
                      onClick={() => {
                        if (
                          confirm(
                            "対象者の共有メモも削除し、招待コードを更新します。メンバーを外しますか？",
                          )
                        )
                          send("remove", "", data.id, m.person);
                      }}
                    >
                      メンバーを外す
                    </button>
                    <select
                      value={m.role}
                      onChange={(e) =>
                        send("role", e.target.value, data.id, m.person)
                      }
                    >
                      <option>Leader</option>
                      <option>Member</option>
                      <option>Viewer</option>
                    </select>
                  </>
                )}
              </div>
            ))}
          {manage && (
            <a
              download="progress.csv"
              href={
                "data:text/csv;charset=utf-8," +
                encodeURIComponent(
                  [
                    "person,role,complete,ms",
                    ...data.members.map((m) =>
                      [m.person, m.role, m.done, m.best].join(","),
                    ),
                  ].join("\n"),
                )
              }
            >
              進捗CSV
            </a>
          )}
          {kind === "Teams" && (
            <League key={data.id + generation} sid={data.id} />
          )}
          <h3>共同調査ボード</h3>
          {data.role !== "Viewer" && (
            <form action={(form) => send("note", String(form.get("note")))}>
              <textarea name="note" required maxLength={800} />
              <button>共有メモを追加</button>
            </form>
          )}
          {data.notes.map((n, i) => (
            <p key={i}>
              {n.person.slice(0, 8)}　{new Date(n.created_at).toLocaleString()}
              　{n.body}
            </p>
          ))}
        </>
      )}
    </fieldset>
  );
}
