import { stories, stamp, nextWave, chain, reserve } from "../../lib/v2/cascade";
import { useState } from "react";
import {
  diagnostics,
  nodes,
  orgs,
  incidents,
  remediations,
  type Change,
  type Range,
} from "../../lib/v2/range";
export type Controls = {
  openSoc?: (org: number) => void;
  operate: (org: number, c: Change) => void;
  busy: boolean;
};
export function ResponsePanel({
  org,
  range: r,
  operate,
  busy,
  openSoc,
  selected,
}: { org: number; range: Range; selected?: number } & Controls) {
  const { snapshot, ready, online, status } = diagnostics(org, r),
    target = incidents[org];
  const [node, N] = useState(target);
  const n = selected ?? node,
    c = r.cascade,
    story = stories[org],
    due = nextWave(r);
  const start = () => {
    if (!c || confirm("現在の連鎖障害の記録を初期化して再挑戦しますか？"))
      send(c?.soc?.required ? "watch" : "scenario");
  };
  const send = (op: Change["op"], j = n) =>
    operate(org, { op, node: j, revision: r.revision });
  return (
    <div className="vresponse">
      <small>CYBER RANGE　/　{orgs[org]}</small>
      {openSoc && (
        <button disabled={busy} onClick={() => openSoc(org)}>
          SOCで調査する
        </button>
      )}
      {c?.soc?.required && !c.finish && (
        <div className="vbrief" role="status">
          {c.soc.identified === undefined
            ? "SOCで警報と通信を照合し原因を確定してください"
            : c.soc.stable === undefined
              ? "原因確定済み • 復旧後に疎通を2回確認します"
              : c.last - c.soc.stable >= 10000
                ? "安定性確認 • 業務疎通テストを再実行してください"
                : "安定稼働を監視中　残り " +
                  Math.ceil((10000 - (c.last - c.soc.stable)) / 1000) +
                  " 秒"}
        </div>
      )}
      {!c ? (
        <div className="vbrief">
          <small>連鎖障害演習　/　{story.name}</small>
          <p>{story.dispatch}</p>
          <button className="primary" disabled={busy} onClick={start}>
            連鎖障害を開始
          </button>
          <small>
            通常の構成は退避します。開始後は画面を離れても時間が進みます。
          </small>
        </div>
      ) : (
        <div className="vbrief">
          <div className="vb">
            <b>{story.name}</b>
            <code>T+{stamp(c.last)}</code>
          </div>
          <p>{story.dispatch}</p>
          {c.finish ? (
            <div className="vend">
              <small>対応評価　{c.finish.score} / 100</small>
              <h3>{c.finish.title}</h3>
              <p>{c.finish.review}</p>
              <button disabled={busy} onClick={start}>
                同じ障害に再挑戦
              </button>
            </div>
          ) : (
            <>
              <div className="vwave">
                {due === null
                  ? r.fixed
                    ? "発端の対策完了"
                    : c.held
                      ? "受付保留 • 波及を抑制中"
                      : "全段階に波及"
                  : "次の波及まで " + Math.ceil(due / 1000) + " 秒"}
              </div>
              <p>
                受付を保留すると波及が止まります。保留せず発端機器を起動すると猶予が15秒、対策を間違えると30秒短くなります。
              </p>
              <div className="vb">
                <button
                  disabled={busy}
                  aria-pressed={c.held}
                  onClick={() => send("hold")}
                >
                  {c.held ? "通常受付を再開" : story.hold}
                </button>
                <button disabled={busy} onClick={() => send("forward")}>
                  30秒進める
                </button>
              </div>
              {!r.fixed && !c.impact.length && !c.diverted && (
                <>
                  <button disabled={busy} onClick={() => send("divert")}>
                    {nodes[reserve[org][0]]} に迂回
                  </button>
                  <p>
                    初回のみ20秒の猶予が増えます。対策が遅れると、迂回先が最初に停止します。
                  </p>
                </>
              )}
              {c.diverted && <small>迂回先　{nodes[reserve[org][0]]}</small>}
              {c.held && (
                <>
                  <small>
                    {c.breached
                      ? "受付期限超過"
                      : c.fallback
                        ? "代替窓口で受付中"
                        : "保留限度まで " +
                          Math.ceil((120000 - c.heldMs) / 1000) +
                          "秒　保全後に代替窓口を開けます。"}
                  </small>
                  {!c.fallback && (
                    <button
                      disabled={!r.archive || busy}
                      onClick={() => send("fallback")}
                    >
                      代替窓口を開く
                    </button>
                  )}
                </>
              )}
              {Object.entries(c.boot).map(([k, until]) => (
                <div key={k}>
                  {nodes[+k]} 起動中　{Math.ceil((until - c.last) / 1000)}秒
                </div>
              ))}
            </>
          )}
          <ol className="vwaves">
            {chain(org, c).map(([j, text]) => (
              <li
                key={j}
                data-state={
                  c.pending.includes(j)
                    ? "stalled"
                    : c.impact.includes(j)
                      ? "recovered"
                      : "clear"
                }
              >
                <b>{nodes[j]}</b>　
                {c.pending.includes(j)
                  ? "業務停止"
                  : c.impact.includes(j)
                    ? "復旧済み"
                    : "影響なし"}
                {c.impact.includes(j) && <div>{text}</div>}
                {c.pending[0] === j && r.fixed && (
                  <button disabled={busy} onClick={() => send("repair", j)}>
                    滞留処理を再照合
                  </button>
                )}
              </li>
            ))}
          </ol>
          {!c.finish && (
            <p>
              {!r.archive
                ? "監視側で障害記録を保全してください。"
                : !online(target)
                  ? "発端機器と上流の経路を復旧します。"
                  : !r.fixed
                    ? "業務に合う復旧対応を選択します。"
                    : c.pending.length
                      ? "波及した順に滞留処理を再照合します。"
                      : c.held
                        ? "受付を再開して業務を確認します。"
                        : "業務疎通テストで復旧を確認します。"}
            </p>
          )}
          <details>
            <summary>対応履歴　{c.records.length} 件</summary>
            <pre>{c.records.toReversed().join("\n")}</pre>
          </details>
          <p>cat soc.log　/　cat timeline.log　/　cat impact.log</p>
          {selected === undefined && (
            <button
              disabled={busy}
              onClick={() => {
                if (
                  confirm(
                    "今回の連鎖障害を終了し、退避した通常構成に戻りますか？",
                  )
                )
                  send("reset");
              }}
            >
              通常演習に戻る
            </button>
          )}
        </div>
      )}
      <h3>
        {c?.soc?.required && c.soc.identified === undefined
          ? snapshot.split(" ")[0]
          : snapshot}
      </h3>
      <div className="vb">
        {[
          ["証拠保全", !!r.archive],
          ["応答", online(target)],
          ["対策適用", r.fixed],
          ["監視確認", ready],
        ].map(([text, ok]) => (
          <span
            key={String(text)}
            style={{ color: ok ? "#9fef00" : "#ffb020" }}
          >
            {ok ? "✓" : "○"} {text}
          </span>
        ))}
      </div>
      <p>
        業務　{status}　/　監視　{online(10) ? "稼働" : "停止・経路不通"}
      </p>
      <fieldset
        disabled={busy || !!c?.finish}
        style={{ border: 0, padding: 0, minWidth: 0 }}
      >
        <div className="vb">
          {selected === undefined && (
            <select
              aria-label="対象機器"
              value={n}
              onChange={(e) => N(+e.target.value)}
            >
              {nodes.map((v, i) => (
                <option value={i} key={v}>
                  {v} {r.off.includes(i) ? "OFF" : online(i) ? "ON" : "不通"}
                </option>
              ))}
            </select>
          )}
          <button onClick={() => send("preserve")}>障害記録を保全</button>
          {selected === undefined && (
            <button disabled={!!c?.boot[n]} onClick={() => send("power")}>
              {nodes[n]} を{r.off.includes(n) ? "起動" : "停止"}
            </button>
          )}
        </div>
        <form
          className="vb"
          action={(data) => send("fix", Number(data.get("fix")))}
        >
          <select name="fix" aria-label="復旧対応" required defaultValue="">
            <option value="">復旧対応を選択</option>
            {remediations
              .map((v, i) => (
                <option key={v} value={i}>
                  {v}
                </option>
              ))
              .sort((a, b) => String(a.key).localeCompare(String(b.key), "ja"))}
          </select>
          <button disabled={c?.soc?.required && c.soc.identified === undefined}>
            対策を適用
          </button>
        </form>
        {selected === undefined && (
          <button onClick={() => send("probe")}>業務疎通テスト</button>
        )}
      </fieldset>
      <p role="status">{r.log[0]}</p>
      {r.archive && (
        <details>
          <summary>保全した記録</summary>
          <pre>{r.archive}</pre>
        </details>
      )}
    </div>
  );
}
