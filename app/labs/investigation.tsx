import { Operations } from "./operations";
import { health, inDrill, logLines, status } from "../../lib/labs/operations";
import { FieldPanel } from "./field-panel";
import { fieldFor, requiredTool } from "../../lib/labs/field";
import { useState } from "react";
import { Server, Power, FileDown } from "lucide-react";
import type { View, Observation } from "../../lib/labs/model";
import type { Send } from "./machines";
const timeline = (rows: Observation[]) =>
  [...rows].sort((a, b) => a.time.localeCompare(b.time));
export function Report({ s }: { s: View }) {
  const c = s.investigation!;
  function download() {
    const lines = [
      s.roomData.title,
      s.roomData.description,
      "",
      s.summary,
      ...(s.trail ?? []).flatMap((l) => [
        l.title + " ・ " + l.decision + " ・ " + l.ending,
        ...l.records.map((r) => [r.id, r.tool, r.body].join(" / ")),
      ]),
      ...(s.dispatch?.events || []),
      "",
      "証拠一覧（基準時刻順）",
      ...timeline(c.evidence).map((r) =>
        [r.id, r.time, r.host, "端末 " + r.stamp, r.trace, r.body].join("  "),
      ),
      "",
      ...s.explanations,
      "",
      ...(c.sources?.map((tool, i) => c.evidence[i].id + " ・ " + tool) || []),
      ...(c.applied ? ["適用済み　" + fieldFor(s.room)?.change] : []),
      ...(c.readings || []).map(
        (r) => r.phase + "　" + r.tool + "　" + r.ids.join(" "),
      ),
      "運用監視 ・ UTC",
      ...(c.ops?.outcomes ?? []),
      ...logLines(c),
      "調査メモ",
      c.note,
    ];
    const link = document.createElement("a");
    link.href = URL.createObjectURL(
      new Blob(["\uFEFF" + lines.join("\r\n")], {
        type: "text/plain;charset=utf-8",
      }),
    );
    link.download = "LERVIA-case-" + s.room + ".txt";
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 3000);
  }
  return (
    <section>
      <h3>{s.dispatch ? "振り返り" : "事件解決"}</h3>
      {s.dispatch && (
        <>
          <p>
            {s.dispatch.turn}手 ・ 一時記録{" "}
            {s.dispatch.sealed ? "保全済み" : "未保全"} ・ 暫定措置{" "}
            {s.dispatch.protected ? "実施" : "なし"}
          </p>
          <details>
            <summary>判断の履歴と過去の結末</summary>
            {[...s.dispatch.events, ...s.dispatch.previous].map((x, i) => (
              <div key={i}>{x}</div>
            ))}
          </details>
        </>
      )}
      <p>{s.summary}</p>
      <button className="cyan" onClick={download}>
        <FileDown />
        調査報告書を保存
      </button>
    </section>
  );
}
export function Investigation({
  s,
  send,
  busy,
}: {
  s: View;
  send: Send;
  busy: boolean;
}) {
  const c = s.investigation!,
    task = s.roomData.tasks[s.done];
  const field = fieldFor(s.room);
  const [manualTab, T] = useState<{ step: number; tab: number }>();
  const tab =
    manualTab && (!field || manualTab.step === s.done)
      ? manualTab.tab
      : s.dispatch
        ? 4
        : task?.type === "NO_ANSWER"
          ? 0
          : !field
            ? 1
            : requiredTool(s.room, s.done)
              ? 4
              : s.done === 6 && field
                ? 2
                : 1;
  const [site, S] = useState(field ? s.visited.at(-1) || "" : ""),
    [host, H] = useState(""),
    [query, Q] = useState(""),
    [corrected, C] = useState(true),
    [note, N] = useState(c.note);
  const rows = timeline(s.observations || []).filter(
    (r) =>
      (!host || host === r.host) &&
      Object.values(r)
        .join(" ")
        .toLowerCase()
        .includes(query.toLowerCase().trim()),
  );
  const [title, ...detail] = s.pages[site]?.split("｜") || [],
    body = detail.join("｜");
  const response = health(c).find((h) => h.host === site);
  const selectable = task && ["NUMBER", "TEXT"].includes(task.type);
  if (s.network !== "接続完了")
    return <p>ラボマシンとの接続を待っています。</p>;
  return (
    <section className="investigation">
      <div className="tag">
        CASE {s.room}　/　{c.nodes.filter((n) => n.running).length} OF 3 ONLINE
      </div>
      <div className="case-nodes">
        {c.nodes.map((n) => (
          <div key={n.host} className={n.running ? "active" : ""}>
            <b>
              <Server size={15} /> {n.host}
            </b>
            <small>{n.role}</small>
            <code>{n.ip}</code>
            <button
              disabled={busy || !!s.dispatch?.ending}
              aria-label={n.host + (n.running ? "を停止" : "を起動")}
              onClick={() => send({ kind: "node", value: n.host })}
            >
              <Power size={13} />
              {n.running ? "停止" : "起動"}
            </button>
          </div>
        ))}
      </div>
      <div className="row wrap case-tabs">
        {[
          "サイト",
          "通信ログ",
          "証拠 " + c.evidence.length,
          "メモ",
          "ツール",
          "運用監視",
        ].map((label, i) => (
          <button
            key={i}
            className={tab === i ? "selected" : ""}
            onClick={(e) => {
              T({ step: s.done, tab: i });
              e.currentTarget.closest(".investigation")?.scrollTo({ top: 0 });
            }}
          >
            {label}
          </button>
        ))}
      </div>
      {tab === 5 ? (
        <Operations s={s} send={send} busy={busy} />
      ) : inDrill(c) ? (
        <button className="cyan" onClick={() => T({ step: s.done, tab: 5 })}>
          復旧訓練中 ・ 監視画面に戻る
        </button>
      ) : null}
      {tab === 4 && site && body && (
        <details open className="field-brief">
          <summary>
            {title} ・ {site}.lab.test
          </summary>
          {body}
        </details>
      )}
      {tab === 4 && <FieldPanel key={s.done} s={s} send={send} busy={busy} />}
      {tab === 0 && (
        <>
          <p>調査先を選ぶと仮想サイトの資料を開きます。</p>
          <div className="row wrap">
            {c.nodes.map((n) => (
              <button
                className={site === n.host ? "cyan" : ""}
                disabled={busy || !n.running}
                key={n.host}
                onClick={() => {
                  S(n.host);
                  send({ kind: "visit", value: n.host });
                }}
              >
                {n.host}.lab.test
              </button>
            ))}
          </div>
          {title ? (
            <article>
              <div className="tag">
                HTTP　/　{site}.lab.test　{" "}
                {response ? status(response) : "200 OK"} ・ {response?.ms} ms
              </div>
              <h2>{title}</h2>
              <p>{body}</p>
              <button
                onClick={() => {
                  T({ step: s.done, tab: 1 });
                  H(site);
                  Q("");
                }}
              >
                この機器のログを調べる
              </button>
            </article>
          ) : (
            <article>
              <h3>{site ? "機器が停止中です" : s.roomData.title}</h3>
              <p>{s.roomData.description}</p>
            </article>
          )}
        </>
      )}
      {tab === 1 && (
        <>
          <div className="case-tools">
            <input
              placeholder="追跡ID・IP・本文を検索"
              aria-label="ログ検索"
              type="search"
              value={query}
              onChange={(e) => Q(e.target.value)}
            />
            <select
              aria-label="機器"
              value={host}
              onChange={(e) => H(e.target.value)}
            >
              <option value="">全機器</option>
              {c.nodes.map((n) => (
                <option key={n.host}>{n.host}</option>
              ))}
            </select>
            <button
              onClick={() => {
                Q("");
                H("");
              }}
            >
              解除
            </button>
          </div>
          <div className="row wrap">
            <button onClick={() => C(!corrected)}>
              {corrected ? "基準時刻" : "端末時刻"}
            </button>
            <small>
              {rows.length} 件 ・ 基準時刻順　追跡IDを押して全機器を検索
            </small>
          </div>
          {s.done === 7 && (!field || c.applied) && (
            <p className="ok">
              対応後の記録が追加されました。末尾を確認しましょう。
            </p>
          )}
          {!rows.length && (
            <p>
              該当する記録がありません。検索条件や機器の稼働状態を確認してください。
            </p>
          )}
        </>
      )}
      {tab === 2 && (
        <p>回答の根拠として確認できた記録を基準時刻順に保管しています。</p>
      )}
      {(tab === 1 ? rows : tab === 2 ? timeline(c.evidence) : []).map((r) => {
        const selected = c.selected === r.id,
          skew = c.nodes.find((n) => n.host === r.host)!.skew;
        return (
          <div
            className={"case-line" + (selected ? " picked" : "")}
            key={r.id}
            data-record={r.id}
          >
            <div className="row wrap">
              <strong>{r.id}</strong>
              <time>{corrected || tab === 2 ? r.time : r.stamp}</time>
              <b>{r.host}</b>
              {!!skew && (
                <small>
                  時計 {skew > 0 ? "+" : ""}
                  {skew}秒
                </small>
              )}
              <button
                onClick={() => {
                  T({ step: s.done, tab: 1 });
                  H("");
                  Q(r.trace);
                }}
              >
                {r.trace}
              </button>
              {tab === 1 && selectable && !field && (
                <button
                  className={selected ? "lime" : ""}
                  disabled={busy}
                  onClick={() =>
                    send({ kind: "select", index: s.done, value: r.id })
                  }
                >
                  {selected ? "選択中" : "証拠に選択"}
                </button>
              )}
            </div>
            <code>{r.body}</code>
          </div>
        );
      })}
      {tab === 3 && (
        <>
          <p>保存したメモは解決後の調査報告書にも含まれます。</p>
          <textarea
            aria-label="調査メモ"
            rows={9}
            maxLength={1000}
            value={note}
            onChange={(e) => N(e.target.value)}
          />
          <button
            disabled={busy || note === c.note}
            onClick={() => send({ kind: "note", value: note })}
          >
            {note === c.note ? "保存済み" : "メモを保存"}
          </button>
        </>
      )}
    </section>
  );
}
