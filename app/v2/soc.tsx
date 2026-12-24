import { useState, useEffect } from "react";
import {
  assignments,
  business,
  orgs,
  nodes,
  incidents,
  initialRange,
  previewRange,
  diagnostics,
  services,
  topology,
} from "../../lib/v2/range";
import { drills, practical } from "../../lib/v2/practical";
import { paths } from "../../lib/v2/courses";
import { signals, causes, line } from "../../lib/v2/soc";
import { stamp, stories } from "../../lib/v2/cascade";
import type { View } from "../../lib/v2/engine";
import { ResponsePanel, type Controls } from "./response";

export default function Watch({
  org,
  select,
  openMap,
  launch,
  view,
  busy,
  operate,
}: Controls & {
  org: number;
  select: (n: number) => void;
  openMap: () => void;
  launch: (id: string) => void;
  view: View;
}) {
  const [time, tick] = useState(view.now);
  const [query, search] = useState("");
  const [picked, pick] = useState<string[]>([]);
  const [level, filter] = useState("");
  const base = view.state.ranges?.[org] ?? initialRange(org);
  const drill = drills.find((d) => d.org === org);
  const watching = Object.values(view.state.ranges ?? {}).some(
    (r) => r.cascade && !r.cascade.finish,
  );
  const live = !!base.cascade && !base.cascade.finish;
  useEffect(() => {
    if (!watching) return;
    const origin = view.receivedAt ?? performance.now();
    const timer = setInterval(
      () => tick(view.now + performance.now() - origin),
      500,
    );
    return () => clearInterval(timer);
  }, [watching, view.now, view.receivedAt]);
  const r = previewRange(org, base, Math.max(view.now, time)),
    c = r.cascade;
  const d = diagnostics(org, r),
    online = d.online(10);
  const events = c && online ? signals(org, incidents[org], c, r.opened) : [];
  const { ip } = topology(org);
  const visible = events.filter(
    (e) =>
      (!level || e.level === level) &&
      line(e, ip, services).toLowerCase().includes(query.toLowerCase().trim()),
  );
  const investigating = live && c?.soc?.identified === undefined;
  return (
    <section className="panel vsoc">
      <div className="vb">
        <b>SOC SIMULATOR　/　連鎖障害</b>
        <select
          aria-label="監視企業"
          disabled={busy}
          value={org}
          onChange={(e) => select(+e.target.value)}
        >
          {orgs.map((v, i) => (
            <option value={i} key={v}>
              {v} ・ {business[i]}{" "}
              {view.state.ranges?.[i]?.cascade?.finish
                ? "完了"
                : view.state.ranges?.[i]?.cascade
                  ? "監視中"
                  : ""}
            </option>
          ))}
        </select>
        <button disabled={busy} onClick={openMap}>
          構成図を開く
        </button>
        {assignments[org].map((id) => (
          <button disabled={busy} key={id} onClick={() => launch(id)}>
            {id} へ
          </button>
        ))}
      </div>
      {watching && (
        <div className="vb" aria-live="polite">
          {orgs.map((name, i) => {
            const other = view.state.ranges?.[i];
            if (!other?.cascade || other.cascade.finish || i === org)
              return null;
            const state = previewRange(i, other, Math.max(view.now, time));
            return (
              <button key={name} disabled={busy} onClick={() => select(i)}>
                {name} ・{" "}
                {diagnostics(i, state).online(10)
                  ? "未復旧 " + state.cascade!.pending.length + " 件（波及）"
                  : "受信停止"}
              </button>
            );
          })}
        </div>
      )}
      {drill && (
        <p>
          <b>{paths[drill.course]} 実技　</b>
          {drill.goal}　
          {c?.finish && c.soc?.required
            ? practical(org, c)
              ? "今回合格"
              : "今回は未達成"
            : view.state.practical?.[org]
              ? "合格記録あり"
              : ""}
        </p>
      )}
      {live && !c?.soc?.required && (
        <p>
          通常の連鎖障害を監視中です。実技に切り替える場合は「通常演習に戻る」後にSOC連携演習を開始してください。
        </p>
      )}
      {(!c || c.finish) && (
        <div className="vbrief">
          <h3>{stories[org].name}</h3>
          <p>
            監視当番として、初期警報と業務通信を照合し、原因を特定します。受付の判断、証拠保全、復旧後の安定性確認まで担当してください。画面を離れても時間は進みます。
          </p>
          <button
            className="primary"
            disabled={busy}
            onClick={() => {
              if (!c || confirm("今回の結果をリセットして開始しますか？"))
                operate(org, { op: "watch", node: 0, revision: r.revision });
            }}
          >
            SOC連携演習を開始
          </button>
        </div>
      )}
      {c && (
        <div className="vsocGrid">
          <div>
            <div className="vb">
              <strong>
                {!online ? "受信停止" : live ? "● LIVE" : "対応完了"}
              </strong>
              <code>
                {d.event}　T+{stamp(c.last)}
              </code>
            </div>
            <h3>アラート・通信ログ</h3>
            <p aria-live="polite">
              {online
                ? "HIGH " +
                  events.filter((e) => e.level === "HIGH").length +
                  " 件（累計）　/　" +
                  d.status
                : "監視経路が不通です。Monitoring と上流を復旧すると保留分を受信します。"}
            </p>
            <div className="vb">
              <input
                aria-label="ログ検索"
                placeholder="取引ID・IP・サービスで検索"
                value={query}
                onChange={(e) => search(e.target.value)}
              />
              <select
                aria-label="重要度"
                value={level}
                onChange={(e) => filter(e.target.value)}
              >
                {["", "HIGH", "WARN", "INFO"].map((t) => (
                  <option key={t} value={t}>
                    {t || "全重要度"}
                  </option>
                ))}
              </select>
            </div>
            <div className="vsocEvents">
              {visible.toReversed().map((s) => (
                <label key={s.id} data-level={s.level}>
                  {investigating && (
                    <input
                      type="checkbox"
                      aria-label={s.id + " " + s.detail}
                      disabled={
                        busy || (!picked.includes(s.id) && picked.length === 2)
                      }
                      checked={picked.includes(s.id)}
                      onChange={() =>
                        pick(
                          picked.includes(s.id)
                            ? picked.filter((id) => s.id !== id)
                            : [...picked, s.id],
                        )
                      }
                    />
                  )}
                  <span>
                    <code>
                      T+{stamp(s.at)}　{s.level}　{s.id}　{s.trace}
                    </code>
                    <br />
                    {s.detail}
                    <br />
                    <small>
                      {ip[s.from]}/{services[s.from]} → {ip[s.to]}/
                      {services[s.to]}
                    </small>
                  </span>
                </label>
              ))}
              {!visible.length && <p>表示できる記録がありません</p>}
            </div>
            {investigating && (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  const data = new FormData(e.currentTarget);
                  operate(org, {
                    op: "diagnose",
                    node: Number(data.get("host")),
                    cause: Number(data.get("cause")),
                    evidence: picked,
                    revision: r.revision,
                  });
                }}
              >
                <h3>原因の特定　{picked.length} / 2</h3>
                <p>
                  同じ取引IDの初期警報と失敗した通信を選び、警報の発信元と通信先を照合してください。二次障害と一時的な再試行を区別しましょう。
                </p>
                <div className="vb">
                  <select
                    aria-label="発端機器"
                    name="host"
                    required
                    defaultValue=""
                  >
                    <option value="">発端機器</option>
                    {nodes.map((v, i) => (
                      <option key={v} value={i}>
                        {v} / {services[i]}
                      </option>
                    ))}
                  </select>
                  <select
                    aria-label="推定原因"
                    name="cause"
                    required
                    defaultValue=""
                  >
                    <option value="">推定原因</option>
                    {causes
                      .map((name, i) => ({ name, i }))
                      .sort((a, b) => a.name.localeCompare(b.name, "ja"))
                      .map(({ name, i }) => (
                        <option key={i} value={i}>
                          {name}
                        </option>
                      ))}
                  </select>
                </div>
                <div className="vb">
                  <button type="button" onClick={() => pick([])}>
                    選択解除
                  </button>
                  <button
                    className="primary"
                    disabled={!online || busy || picked.length !== 2}
                  >
                    根拠を提出
                  </button>
                </div>
                <p role="status">{r.log[0]}</p>
              </form>
            )}
            {c.soc?.identified !== undefined && (
              <div className="vbrief">
                <b>原因特定済み ・ {causes[org]}</b>
                <p>
                  根拠　{c.soc.evidence?.join(" + ")}　/　特定まで{" "}
                  {stamp(c.soc.identified)}　/　再調査 {c.soc.misses} 回
                </p>
              </div>
            )}
            <details open>
              <summary>対応履歴</summary>
              <pre>{c.records.slice(0, 10).join("\n")}</pre>
            </details>
          </div>
          <ResponsePanel org={org} range={r} operate={operate} busy={busy} />
        </div>
      )}
    </section>
  );
}
