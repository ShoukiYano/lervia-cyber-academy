import { useState } from "react";
import type { View } from "../../lib/labs/model";
import type { Send } from "./machines";
import { Clock3, Archive, PhoneCall, ShieldCheck } from "lucide-react";
import "./dispatch.css";

export function DispatchBoard({
  s,
  send,
  busy,
  open,
}: {
  s: View;
  send: Send;
  busy: boolean;
  open: () => void;
}) {
  const d = s.dispatch!,
    c = s.investigation!,
    info = s.dispatchInfo!,
    online = s.network === "接続完了";
  const [choice, C] = useState<number>();
  const locked = busy || !online;
  const issue = (value: string) =>
    send({ kind: "dispatch", value, index: s.done });
  return (
    <div className="dispatch">
      <div className="row wrap">
        <b className="tag">自由調査　/　{d.turn} 手</b>
        <span className="push">証拠 {c.evidence.length} 件</span>
        <button onClick={open} disabled={!online}>
          調査デスク
        </button>
      </div>
      <h3>{s.roomData.title}</h3>
      <p>{s.roomData.description}</p>
      <small>
        調査デスクの「運用監視」からサービスの応答確認と復旧訓練ができます。
      </small>
      {info.link && (
        <div className="dispatch-update">
          {info.link.impact}
          <br />
          {info.link.hint}
        </div>
      )}
      <div className="dispatch-alert">
        <Clock3 size={16} />{" "}
        {d.decision !== undefined
          ? "対応確定 ・ 事後確認中"
          : d.turn >= 4
            ? "現場の期限を通過"
            : "現場の期限まで " + (4 - d.turn) + " 手"}
        <progress max={4} value={Math.min(4, d.turn)} />
      </div>
      <p>{s.roomData.tasks[s.done].question}</p>
      {!online && (
        <p role="alert">
          接続が切れています。上部のマシン画面から再接続してください。
        </p>
      )}
      {d.decision === undefined && (
        <>
          <small>
            観測・機器の起動停止・下の初動は各1手。4手目の操作で未保全の一時記録が消え、暫定措置がなければ現場に影響が出ます。サイト閲覧と観測済みの証拠の保全では手数が増えません。聞き取りと台帳の両方を残すと、初動後に現場と連携できる場合があります。
          </small>
          <div className="dispatch-actions">
            <button
              disabled={
                locked || d.sealed || d.turn >= 4 || !c.nodes[2].running
              }
              onClick={() => issue("seal")}
            >
              <Archive />
              {d.sealed
                ? "一時記録を保全済み"
                : d.turn >= 4
                  ? "一時記録は更新済み"
                  : "一時記録を退避"}
            </button>
            <button
              disabled={
                locked || d.protected || d.turn >= 4 || !c.nodes[0].running
              }
              onClick={() => issue("protect")}
            >
              <ShieldCheck />
              {d.protected ? "暫定措置を実施済み" : info.protect}
            </button>
            <button
              disabled={locked || d.contacted || !c.nodes[2].running}
              onClick={() => issue("call")}
            >
              <PhoneCall />
              {d.contacted ? "現場に確認済み" : "現場に聞き取る"}
            </button>
          </div>
        </>
      )}
      {info.update && <div className="dispatch-update">{info.update}</div>}
      {d.events.length > 0 && (
        <div className="dispatch-feed" aria-live="polite">
          {d.events
            .filter((x) => !info.update || !x.includes(info.update))
            .slice(-4)
            .reverse()
            .map((x, i) => (
              <div key={i}>{x}</div>
            ))}
        </div>
      )}
      {c.evidence.length > 0 && (
        <details open>
          <summary>保全済みの証拠</summary>
          {c.evidence.map((r, i) => (
            <p key={r.id}>
              <b>
                {r.id}　{r.host} ・ {c.sources?.[i]}
              </b>
              <br />
              {r.body}
            </p>
          ))}
        </details>
      )}
      {s.done === 2 && (
        <>
          <h3>対応を決める</h3>
          {info.choices.map((x, i) => (
            <button
              key={i}
              disabled={locked}
              className={choice === i ? "selected" : ""}
              aria-pressed={choice === i}
              onClick={() => C(i)}
            >
              {x}
            </button>
          ))}
          {!c.nodes.every((n) => n.running) && (
            <p>全機器を起動してから対応を確定してください。</p>
          )}
          <button
            className="lime"
            disabled={
              locked || choice === undefined || !c.nodes.every((n) => n.running)
            }
            onClick={() => issue("choose" + choice)}
          >
            対応を確定する
          </button>
        </>
      )}
      {s.done === 3 && (
        <>
          <p>
            受付機器 front
            の事後記録を確認してください。現場への報告で今回の結末が確定します。
          </p>
          {info.assist && (
            <button
              className="cyan"
              disabled={locked || !c.nodes.every((n) => n.running)}
              onClick={() => issue("assist")}
            >
              {info.assist}
            </button>
          )}
          {d.assisted && (
            <p className="ok">
              再対応を実施しました。再観測して「再対応確認」を保全してください。
            </p>
          )}
          <button
            className="lime"
            disabled={
              locked ||
              !c.evidence.some((x) => x.id === (d.assisted ? "FOLLOW" : "POST"))
            }
            onClick={() => issue("finish")}
          >
            結果を報告する
          </button>
        </>
      )}
      {d.previous.length > 0 && (
        <details>
          <summary>過去の結末 {d.previous.length} 件</summary>
          {d.previous.map((x, i) => (
            <p key={i}>{x}</p>
          ))}
        </details>
      )}
    </div>
  );
}
