import { useState, useEffect } from "react";
import type { View } from "../../lib/v2/engine";
import { paths } from "../../lib/v2/courses";
import { CaseBoard } from "./case-board";
import { linkedChild } from "../../lib/v2/correlation";
import { dutyFleet } from "../../lib/v2/duty-fleet";
import { assignments, orgs, business, nodes } from "../../lib/v2/range";
import {
  dutyCourses,
  passedDuty,
  advanceShift,
  clock,
  deadline,
  feeds,
  penalty,
  priority,
  ranks,
  reasons,
  shifts,
  ticketId,
  type ShiftAction,
} from "../../lib/v2/shift";
import "./duty.css";

export function DutyNotice({
  view,
  show,
  user,
}: {
  view: View;
  show: () => void;
  user: string;
}) {
  const [time, tick] = useState(view.now);
  useEffect(() => {
    const start = view.receivedAt ?? performance.now();
    const t = setInterval(
      () => tick(view.now + performance.now() - start),
      1000,
    );
    return () => clearInterval(t);
  }, [view.now, view.receivedAt]);
  const key = "duty-muted:" + user;
  const [muted, setMuted] = useState(() => localStorage.getItem(key) === "yes");
  const shift = advanceShift(view.state.shift!, Math.max(time, view.now));
  return (
    <div className="vb">
      <button onClick={show}>SOC当番に戻る</button>
      {!muted && (
        <small role="status">
          {shifts[shift.index]}　{shift.log[0]}
        </small>
      )}
      <button
        aria-pressed={muted}
        onClick={() => {
          localStorage.setItem(key, muted ? "no" : "yes");
          setMuted(!muted);
        }}
      >
        {muted ? "当番通知を表示" : "当番通知を隠す"}
      </button>
    </div>
  );
}
export default function Duty({
  focusOrg,
  view,
  busy,
  submit,
  open,
  map,
  launch,
}: {
  focusOrg?: number;
  view: View;
  busy: boolean;
  submit: (cmd: ShiftAction) => void;
  map: (org: number) => void;
  launch: (id: string) => void;
  open: (org: number) => void;
}) {
  const source = view.state.shift;
  const [training, slow] = useState(source?.training ?? false);
  const [index, choose] = useState(() =>
    location.hash === "#soc-delivery" ? 3 : (source?.index ?? 0),
  );
  const [time, tick] = useState(view.now);
  const [selected, pick] = useState<number>(
    feeds[source?.index ?? 0].findIndex((a) => a.org === focusOrg),
  );
  const [only, filter] = useState(false);
  const [sort, order] = useState(false);
  const live = source && source.score === undefined;
  useEffect(() => {
    if (!live) return;
    const start = view.receivedAt ?? performance.now();
    const id = setInterval(
      () => tick(view.now + performance.now() - start),
      500,
    );
    return () => clearInterval(id);
  }, [live, view.now, view.receivedAt]);
  const s = source && advanceShift(source, Math.max(time, view.now)),
    feed = feeds[s?.index ?? index];
  const finished = s?.score !== undefined;
  const queue = s
    ? feed
        .map((a, i) => ({ a, i, t: s.tickets[i] }))
        .filter(
          ({ a, t }) => a.at <= s.elapsed && (!only || t.closed === undefined),
        )
    : [];
  if (sort)
    queue.sort(
      (x, y) =>
        ["HIGH", "WARN", "INFO"].indexOf(x.a.level) -
        ["HIGH", "WARN", "INFO"].indexOf(y.a.level),
    );
  const current =
    queue.find((x) => x.i === selected) ??
    queue.find((x) => x.t.closed === undefined && !x.t.until) ??
    queue[0];
  const fleet = s && current ? dutyFleet(s, current.i) : undefined;
  const assigned =
    s?.tickets.findIndex((t) => t.until !== undefined && t.rank !== 0) ?? -1;
  const closed = s?.tickets.filter((t) => t.closed !== undefined).length ?? 0;
  const pending =
    s?.tickets.filter(
      (t, i) => feed[i].at <= s.elapsed && t.closed === undefined,
    ).length ?? 0;
  function send(op: ShiftAction["op"], i = 0, rank?: number, reason?: number) {
    submit({
      op,
      index: i,
      version: view.state.version,
      rank,
      reason,
      training,
    });
  }
  return (
    <section className="panel duty">
      <small>SOC　/　TRIAGE DESK　・　架空の監視記録</small>
      <h2>{s ? shifts[s.index] : "同時多発アラート当番"}</h2>
      {(!s || finished) && (
        <>
          <p>
            6件の警報を担当します。検知器の重要度と実際の被害は異なる場合があります。業務記録を調べ、1班しかいない対応班をどこへ派遣するか決めてください。画面を離れても時計は進みます。
          </p>
          <p>
            各案件で「端末で手動対応」を選ぶと、ログ照合から隔離、復旧、再発防止まで自分で操作できます。
          </p>
          <label>
            <input
              type="checkbox"
              disabled={index === 3}
              checked={index === 3 || training}
              onChange={(e) => slow(e.target.checked)}
            />{" "}
            端末練習用に時計を遅くする（実時間4秒で演習1秒）
          </label>
          <div className="vb">
            <select
              aria-label="当番シナリオ"
              value={index}
              onChange={(e) => choose(+e.target.value)}
            >
              {shifts.map((v, i) => (
                <option key={v} value={i}>
                  {v}　
                  {view.state.dutyBest?.[i] !== undefined
                    ? "最高 " + view.state.dutyBest[i] + "点"
                    : "未記録"}
                </option>
              ))}
            </select>
            <button
              className="primary"
              disabled={busy}
              onClick={() => send("begin", index)}
            >
              当番を開始
            </button>
          </div>
        </>
      )}
      <p>
        実技 ・ {paths[dutyCourses[live && !finished ? s!.index : index].path]}
        　{dutyCourses[live && !finished ? s!.index : index].goal}
      </p>
      <div className="dRules">
        全体停止・誤配信は P1（90秒）、代替可能な部分障害は
        P2（150秒）、冗長性の低下は
        P3（210秒）。誤検知は240秒以内に確認します。期限は受信から対応完了までです。
      </div>
      {index === 3 && (!s || finished) && (
        <p>
          配送網の共同調査です。時計は自動で通常の1/4速になります。3台の相関を特定するまで派遣は保留します。
        </p>
      )}
      {s?.index === 3 && <CaseBoard s={s} launch={launch} busy={busy} />}
      {s && (
        <>
          <div className="dStats" aria-live="polite">
            <b>
              T+{clock(s.elapsed)}　{s.training ? "×0.25" : "×1"}
            </b>
            <b>未完了 {pending}</b>
            <b>完了 {closed} / 6</b>
            <b>
              {assigned < 0
                ? "対応班 ・ 待機中"
                : ticketId(assigned) +
                  " 対応中　残り " +
                  (s.tickets[assigned].until! - s.elapsed) +
                  "秒"}
            </b>
          </div>
          {finished ? (
            <div className="vbrief">
              <h2>当番終了　{s.score} / 100</h2>
              <p>
                再調査 {s.tickets.reduce((v, t) => v + t.misses, 0)}{" "}
                回　期限超過 {s.tickets.filter((t) => t.late).length}{" "}
                件　優先順位の逆転{" "}
                {s.tickets.filter((t) => t.outOfOrder).length} 件
              </p>
              <p>
                {paths[dutyCourses[s.index].path]}　
                {passedDuty(s) ? "今回合格" : "今回は未達成"} ・{" "}
                {dutyCourses[s.index].goal}
              </p>
              {source?.score === undefined ? (
                <button disabled={busy} onClick={() => send("review")}>
                  成績を保存
                </button>
              ) : (
                <b>成績を保存しました</b>
              )}
              {s.tickets.map((t, i) => (
                <div className="dReview" key={i}>
                  <b>
                    {ticketId(i)}　{feed[i].title} ・ {ranks[priority(feed[i])]}
                    　−{penalty(feed[i], t)}点
                  </b>
                  <p>{feed[i].proof}</p>
                  {t.manual && (
                    <p>
                      端末で証拠保全　
                      {t.manual.prevention !== undefined
                        ? "復旧・再発防止済み"
                        : ""}
                      　再発 {t.manual.relapses} 回
                    </p>
                  )}
                  <p>
                    直接影響を受けた機器　
                    {dutyFleet(s, i)
                      .exposed.map((n) => nodes[n])
                      .join(" → ") || "なし"}
                  </p>
                  <p>
                    経路不通のみ　
                    {dutyFleet(s, i)
                      .indirect.map((n) => nodes[n])
                      .join("、") || "なし"}
                  </p>
                  {t.trace?.valid && (
                    <small>
                      保全した経路　{nodes[t.trace.failed]} →{" "}
                      {nodes[t.trace.blocked]}
                    </small>
                  )}
                  <small>
                    完了 {clock(t.closed!)} ／ 期限 {clock(deadline(feed[i]))}
                    　再調査 {t.misses}回{" "}
                    {t.outOfOrder ? "・ P1を残して別件に出動" : ""}{" "}
                    {t.late
                      ? "・ " +
                        (priority(feed[i])
                          ? feed[i].effect
                          : "未判定のまま引き継ぎ")
                      : ""}
                  </small>
                  {priority(feed[i]) > 0 && (
                    <button onClick={() => open(feed[i].org)}>
                      {orgs[feed[i].org]} の企業別演習へ
                    </button>
                  )}
                </div>
              ))}
            </div>
          ) : (
            <>
              <div className="vb">
                <select
                  aria-label="再挑戦するシナリオ"
                  value={index}
                  onChange={(e) => choose(+e.target.value)}
                >
                  {shifts.map((v, i) => (
                    <option key={v} value={i}>
                      {v}
                    </option>
                  ))}
                </select>
                <button aria-pressed={only} onClick={() => filter(!only)}>
                  完了を隠す
                </button>
                <button aria-pressed={sort} onClick={() => order(!sort)}>
                  検知重要度順
                </button>
                <button disabled={busy} onClick={() => send("skip")}>
                  15秒進める
                </button>
                <button
                  disabled={busy}
                  onClick={() => {
                    if (
                      confirm(
                        "現在の当番の未完了記録を破棄し、最初からやり直しますか？",
                      )
                    )
                      send("begin", index);
                  }}
                >
                  {index === s.index ? "当番をやり直す" : "選択した当番に交代"}
                </button>
              </div>
              <div className="dGrid">
                <div>
                  {queue.map(({ a, i, t }) => (
                    <button
                      key={i}
                      className="dRow"
                      data-level={a.level}
                      aria-pressed={current?.i === i}
                      onClick={() => pick(i)}
                    >
                      <small>
                        {ticketId(i)}　{a.level}　{orgs[a.org]}
                      </small>
                      <b>{a.title}</b>
                      <small>影響 {dutyFleet(s, i).affected} 台</small>
                      <span>
                        {t.closed !== undefined
                          ? "完了 ・ " + ranks[t.rank!]
                          : t.until !== undefined
                            ? ranks[t.rank!] +
                              " 確認中 " +
                              (t.until - s.elapsed) +
                              "秒"
                            : t.misses
                              ? "再調査"
                              : t.manual?.identified !== undefined
                                ? "手動対応中"
                                : t.read !== undefined
                                  ? "調査中"
                                  : "未着手"}
                        　{t.late ? "期限超過　" : ""}
                        {clock((t.closed ?? s.elapsed) - a.at)}
                      </span>
                    </button>
                  ))}
                  {!queue.length && <p>次の警報を待っています。</p>}
                </div>
                {current && (
                  <article key={current.i}>
                    <small>
                      {ticketId(current.i)}　{business[current.a.org]}　受信{" "}
                      {clock(current.a.at)}
                    </small>
                    <h3>{current.a.title}</h3>
                    <pre>{current.a.signal}</pre>
                    {fleet && (
                      <div className="vbrief">
                        <b>
                          現在の影響 {fleet.affected} 台　/　{nodes[fleet.root]}
                          　{fleet.status[fleet.root]}
                        </b>
                        <p>
                          {fleet.isolated ? "一時隔離中　" : ""}波及先　
                          {fleet.impact.map((n) => nodes[n]).join(" → ") ||
                            "なし"}
                        </p>
                        <div className="vb">
                          <button
                            disabled={busy}
                            onClick={() => map(current.a.org)}
                          >
                            当番の構成図を開く
                          </button>
                          {current.t.closed === undefined &&
                            current.t.until === undefined && (
                              <button
                                className="primary"
                                disabled={busy}
                                onClick={() =>
                                  launch(assignments[current.a.org][0])
                                }
                              >
                                端末で手動対応
                              </button>
                            )}
                          {assignments[current.a.org].map((id) => (
                            <button
                              key={id}
                              disabled={busy}
                              onClick={() => launch(id)}
                            >
                              {id} で当番調査
                            </button>
                          ))}
                        </div>
                      </div>
                    )}
                    {s.index === 3 && s.linked === undefined ? (
                      <p>
                        端末で手動対応を開き、通信履歴と端末記録を保全してください。
                      </p>
                    ) : linkedChild(s, current.i) &&
                      current.t.closed === undefined ? (
                      <p>
                        波及先です。発端の復旧後に端末で cat receipt.log と soc
                        confirm 確認番号 を実行してください。
                      </p>
                    ) : current.t.read === undefined ? (
                      <button
                        className="primary"
                        disabled={busy}
                        onClick={() => send("inspect", current.i)}
                      >
                        業務記録を照合
                      </button>
                    ) : (
                      <>
                        <p>{current.a.proof}</p>
                        {current.t.closed !== undefined ? (
                          <p>対応完了　{reasons[current.t.reason!]}</p>
                        ) : current.t.manual?.identified !== undefined ||
                          (s.index === 3 && current.i === 2) ? (
                          <p>手動対応中です。端末で対応を続けてください。</p>
                        ) : current.t.until !== undefined ? (
                          <p>対応結果を確認中</p>
                        ) : (
                          <>
                            {current.t.misses > 0 && (
                              <p role="alert">
                                前回の判定を再検討してください。
                                {ranks[current.t.rank!]} ／{" "}
                                {reasons[current.t.reason!]}
                              </p>
                            )}
                            <Decision
                              busy={busy}
                              assigned={assigned}
                              decide={(rank, reason) =>
                                send("decide", current.i, rank, reason)
                              }
                            />
                          </>
                        )}
                      </>
                    )}
                  </article>
                )}
              </div>
            </>
          )}
          <h3>当番日誌</h3>
          <pre role="log">{s.log.join("\n")}</pre>
          <small>
            再調査ごとに5点、未解決のP1より他の案件を優先した場合は案件ごとに6点、期限超過はP1から順に15・8・4点、誤検知は3点減点します。
          </small>
        </>
      )}
    </section>
  );
}
function Decision({
  busy,
  assigned,
  decide,
}: {
  busy: boolean;
  assigned: number;
  decide: (rank: number, reason: number) => void;
}) {
  const [rank, setRank] = useState("");
  const [reason, setReason] = useState("");
  return (
    <>
      <label>
        対応方針
        <select
          aria-label="対応方針"
          value={rank}
          onChange={(e) => setRank(e.target.value)}
        >
          <option value="">優先度を選択</option>
          {ranks.map((v, i) => (
            <option key={v} value={i}>
              {v}
            </option>
          ))}
        </select>
      </label>
      <label>
        判断の根拠
        <select
          aria-label="判断の根拠"
          value={reason}
          onChange={(e) => setReason(e.target.value)}
        >
          <option value="">照合結果を選択</option>
          {reasons.map((v, i) => (
            <option key={v} value={i}>
              {v}
            </option>
          ))}
        </select>
      </label>
      <button
        className="primary"
        disabled={busy || !rank || !reason || (rank !== "0" && assigned >= 0)}
        onClick={() => decide(Number(rank), Number(reason))}
      >
        {rank === "0" ? "誤検知として確認（10秒）" : "対応班を派遣（20秒）"}
      </button>
      <p>出動中も他の警報を調査できます。誤検知の確認は対応班を使いません。</p>
    </>
  );
}
