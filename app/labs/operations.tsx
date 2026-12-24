import { useState } from "react";
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  Clock,
  Radio,
} from "lucide-react";
import type { View } from "../../lib/labs/model";
import { health, inDrill, status } from "../../lib/labs/operations";
import type { Send } from "./machines";
import "./operations.css";

export function Operations({
  s,
  send,
  busy,
}: {
  s: View;
  send: Send;
  busy: boolean;
}) {
  const c = s.investigation!,
    op = c.ops,
    rows = health(c),
    active = inDrill(c),
    phase = op?.phase;
  const [host, H] = useState(""),
    [onlyErrors, E] = useState(false);
  const issue = (value: string) => send({ kind: "ops", value });
  const up = c.nodes.every((n) => n.running);
  const entries = (op?.samples ?? []).flatMap((x) =>
    x.rows
      .filter(
        (r) => (!host || r.host === host) && (!onlyErrors || r.code !== 200),
      )
      .map((r) => ({ ...x, r })),
  );
  const title = rows.some((h) => h.code !== 200)
    ? "障害を検知"
    : op?.pending
      ? "滞留分を処理中"
      : phase === "verified"
        ? "復旧確認済み"
        : "全サービス正常";
  return (
    <div className="op-desk">
      <div className="row wrap">
        <b>
          <Activity size={16} /> {title}
        </b>
        <button className="push" disabled={busy} onClick={() => issue("check")}>
          <Radio size={14} />
          応答を確認
        </button>
      </div>
      <div className="op-tiles">
        {[
          ["失敗 / 要求", (op?.errors ?? 0) + " / " + (op?.requests ?? 0)],
          ["最長待ち時間", Math.max(...rows.map((r) => r.ms)) + " ms"],
          ["更新待ち", (op?.pending ?? 0) + " 件"],
        ].map(([label, value]) => (
          <div key={label}>
            <small>{label}</small>
            <strong>{value}</strong>
          </div>
        ))}
      </div>
      {rows.map((h) => (
        <div
          className={
            "op-service " +
            (h.code !== 200 ? "op-error" : h.cached ? "op-warn" : "")
          }
          key={h.host}
        >
          <div className="row wrap">
            {h.code !== 200 ? (
              <AlertTriangle size={15} />
            ) : h.cached ? (
              <Clock size={15} />
            ) : (
              <CheckCircle2 size={15} />
            )}
            <b>{h.host}</b> <code>{status(h)}</code>
            <span className="push">{h.ms} ms</span>
          </div>
          <div className="op-track">
            <i style={{ width: Math.max(2, (100 * h.ms) / 3000) + "%" }} />
          </div>
          <small>{h.reason}</small>
        </div>
      ))}
      {!!op?.outcomes?.length && (
        <details open>
          <summary>復旧履歴 ・ 直近5回</summary>
          {op.outcomes.map((line, k) => (
            <p key={k}>{line}</p>
          ))}
        </details>
      )}
      {s.dispatch && !s.dispatch.ending && (
        <article>
          <div className="row wrap">
            <b>復旧訓練 ・ 台帳更新の遅延</b>
            <code className="push">T + {op?.elapsed ?? 0} s</code>
          </div>
          {!active ? (
            <>
              <p>
                {phase === "verified"
                  ? "ピーク時 " +
                    op?.peak +
                    " 件の滞留を解消しました。復旧結果は報告書に含まれます。"
                  : "受付・台帳・端末の3台を使います。稼働中の機器で障害が発生したとき、応答と更新待ちの推移を調べて復旧してください。"}
              </p>
              <button
                className="cyan"
                disabled={busy || !up || !s.done}
                onClick={() => issue("incident")}
              >
                {phase === "verified" ? "復旧訓練を再実施" : "障害訓練を開始"}
              </button>
              {!up && <p>開始には3台の起動が必要です。</p>}
            </>
          ) : (
            <>
              <p>
                {phase === "fault"
                  ? "利用者から「受付に失敗するのに端末には昨日の情報が出ている」と連絡がありました。3台の応答を確認してください。"
                  : phase === "starting"
                    ? "台帳サービスを起動しています。次の監視周期で受付を再開します。"
                    : op?.pending
                      ? "台帳の受付は再開しました。更新待ちがなくなるまで端末には古い情報が残ります。"
                      : "更新待ちはゼロです。全サービスの復旧を確認してください。"}
              </p>
              <div className="row wrap">
                <b>{op?.limited ? "優先受付中" : "通常受付中"}</b>再申請{" "}
                {op?.rejected ?? 0} 件
                <button
                  disabled={busy}
                  onClick={() => issue(op?.limited ? "release" : "limit")}
                >
                  {op?.limited ? "通常受付に戻す" : "優先受付に切替"}
                </button>
              </div>
              <p>
                優先受付は10秒ごとに重要な2件だけを受け付け、残る4件の利用者には再申請を依頼します。復旧確認の前に通常受付に戻してください。
              </p>
              <div className="op-chart" aria-label="滞留件数の推移">
                {[...(op?.samples ?? [])]
                  .slice(0, 20)
                  .reverse()
                  .map((x) => (
                    <i
                      key={x.id}
                      title={x.label + " ・ " + x.queue + "件"}
                      style={{
                        height:
                          Math.max(
                            4,
                            (100 * x.queue) / Math.max(1, op?.peak ?? 0),
                          ) + "%",
                      }}
                    />
                  ))}
              </div>
              <small>
                訓練時刻を10秒進めると6件到着します。全経路が稼働すると最大12件を処理します。訓練時計は事件の手数と独立しています。
              </small>
              <div className="row wrap">
                {phase === "fault" && (
                  <button
                    disabled={busy || !c.nodes[1].running}
                    onClick={() => issue("restore")}
                  >
                    台帳サービスを再起動
                  </button>
                )}
                <button disabled={busy} onClick={() => issue("tick")}>
                  10秒進める
                </button>
                <button
                  className="lime"
                  disabled={
                    busy ||
                    !up ||
                    phase !== "draining" ||
                    !!op?.pending ||
                    !!op?.limited
                  }
                  onClick={() => issue("verify")}
                >
                  復旧を確認
                </button>
                <button disabled={busy} onClick={() => issue("cancel")}>
                  訓練を中止
                </button>
              </div>
              {!up && (
                <p>
                  停止した機器があります。上部の機器一覧から起動してください。
                </p>
              )}
            </>
          )}
        </article>
      )}
      <h3>運用イベント ・ UTC</h3>
      <p>
        仮想端末でも <code>labstatus</code> で監視を実行し、<code>lablog</code>{" "}
        で直近12行を確認できます。待ち時間は教材値です。
      </p>
      <div className="row wrap">
        <select
          aria-label="運用ログの機器"
          value={host}
          onChange={(e) => H(e.target.value)}
        >
          <option value="">全機器</option>
          {rows.map((h) => (
            <option key={h.host}>{h.host}</option>
          ))}
        </select>
        <label>
          <input
            type="checkbox"
            checked={onlyErrors}
            onChange={(e) => E(e.target.checked)}
          />{" "}
          失敗のみ
        </label>
      </div>
      <div className="op-log">
        {entries.map(({ id, r, time, label, queue }) => (
          <div key={id + r.host}>
            <time>
              {new Date(time).toISOString().slice(11, 19)}　{id}
            </time>{" "}
            {label}
            <br />
            <code>
              {r.host}　{status(r)}　{r.ms} ms　queue={queue}
            </code>
          </div>
        ))}
        {!entries.length && "該当する記録はありません"}
      </div>
    </div>
  );
}
