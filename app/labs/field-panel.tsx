import { useState, useEffect, useEffectEvent } from "react";
import { Activity, RotateCw } from "lucide-react";
import { fieldFor, requiredTool } from "../../lib/labs/field";
import { toolkit, lookup } from "../../lib/toolkit";
import type { View } from "../../lib/labs/model";
import type { Send } from "./machines";

export function FieldPanel({
  s,
  send,
  busy,
}: {
  s: View;
  send: Send;
  busy: boolean;
}) {
  const c = s.investigation!,
    f = fieldFor(s.room),
    expected = requiredTool(s.room, s.done);
  const readings = c.readings || [],
    last = readings[0];
  const [tool, T] = useState(
    s.dispatch && !last
      ? ""
      : expected ||
          (last && (!f || f.tools.split(" ").includes(last.tool))
            ? last.tool
            : undefined) ||
          f?.tools.split(" ")[0] ||
          "nmap",
  );
  const [tick, P] = useState(0);
  const active = last?.tool === tool && c.fresh;
  const previous = readings.find(
    (x, i) => x.tool === tool && (!active || i > 0),
  );
  const rows = (s.observations || [])
    .filter((r) => active && last.ids.includes(r.id))
    .sort((a, b) => a.time.localeCompare(b.time));
  const description = lookup(tool);
  const ready = c.nodes.every((n) => n.running);
  const allowed = f?.tools.split(" ") || toolkit.map((x) => x.id);
  const measure = useEffectEvent(() =>
    send({ kind: "command", value: tool + " --sample" }),
  );
  useEffect(() => {
    if (!tick || busy) return;
    const handle = setTimeout(() => {
      if (tick >= 4) {
        P(0);
        measure();
      } else P(tick + 1);
    }, 300);
    return () => clearTimeout(handle);
  }, [tick, busy]);
  return (
    <div className="field-panel">
      <div className="row wrap">
        <Activity size={17} />
        <b>仮想ラボ観測</b>
        <small>
          {c.applied
            ? "変更済み"
            : s.done === 7 && f
              ? "適用待ち"
              : "記録の照合"}
        </small>
      </div>
      {expected && (
        <p>
          この設問では <b>{lookup(expected)?.name}</b> の出力を証拠に使います。
        </p>
      )}
      {f && s.done === 7 && !c.applied && (
        <div className="field-change">
          <p>
            対応方針が承認されました。全機器を起動してから変更を適用し、もう一度観測してください。
          </p>
          <button
            disabled={!ready || busy || !!tick}
            className="lime"
            onClick={() => send({ kind: "apply" })}
          >
            {f.change}
          </button>
        </div>
      )}
      <div className="row wrap">
        <select
          aria-label="観測ツール"
          value={tool}
          disabled={!!tick || busy}
          onChange={(e) => T(e.target.value)}
        >
          {s.dispatch && <option value="">観測ツールを選択</option>}
          {allowed.map((id) => (
            <option key={id} value={id}>
              {lookup(id)?.name}
            </option>
          ))}
        </select>
        <button
          className="cyan"
          disabled={!tool || !!tick || busy || !!s.dispatch?.ending}
          onClick={() => P(1)}
        >
          <RotateCw size={15} />
          観測を実行
        </button>
      </div>
      <small>
        {description ? (
          <>
            {description.goal}　・　端末でも <code>{tool} --sample</code>{" "}
            で確認できます。
          </>
        ) : (
          "観測したい内容を考えて選んでください。選択だけでは時間は進みません。"
        )}
      </small>
      {tick > 0 ? (
        <div role="status">
          <progress value={tick} max={4} />
          {
            [
              "",
              "接続状態を確認",
              "機器の記録を読み込み",
              "時系列を照合",
              "結果を整理",
            ][tick]
          }
        </div>
      ) : active ? (
        <div className="field-result">
          <b>
            {last.phase}　稼働 {last.online.length}/3　{rows.length} 件
          </b>
          {c.nodes
            .filter((n) => !n.running)
            .map((n) => (
              <div key={n.host}>{n.host} 停止中・記録なし</div>
            ))}
          {rows.map((r) => (
            <div
              key={r.id}
              data-record={r.id}
              className={"case-line" + (c.selected === r.id ? " picked" : "")}
            >
              <div className="row wrap">
                <strong>{r.id}</strong>
                <time>{r.time}</time>
                <b>{r.host}</b>
                <small>{r.trace}</small>
                {s.dispatch && !s.completedAt && (
                  <button
                    disabled={busy || c.evidence.some((x) => x.id === r.id)}
                    onClick={() =>
                      send({ kind: "select", index: s.done, value: r.id })
                    }
                  >
                    {c.evidence.some((x) => x.id === r.id)
                      ? "保全済み"
                      : "証拠を保全"}
                  </button>
                )}
                {(expected === tool ||
                  (!f &&
                    ["TEXT", "NUMBER"].includes(
                      s.roomData.tasks[s.done]?.type,
                    ))) && (
                  <button
                    className={c.selected === r.id ? "lime" : ""}
                    disabled={busy}
                    onClick={() =>
                      send({ kind: "select", index: s.done, value: r.id })
                    }
                  >
                    {c.selected === r.id ? "選択中" : "証拠に選択"}
                  </button>
                )}
              </div>
              <code>{r.body}</code>
            </div>
          ))}
          {!rows.length && (
            <p>
              このツールで読める記録がありません。機器と観測ツールを確認してください。
            </p>
          )}
        </div>
      ) : (
        <p>
          {last && !c.fresh
            ? "機器または課題の状態が変わりました。再観測が必要です。"
            : "観測すると稼働中の機器から該当する記録を表示します。"}
        </p>
      )}
      {previous && (
        <div className="field-diff">
          前回　{previous.phase} ・ {previous.online.length}台 ・{" "}
          {previous.ids.length}件
          {active && (
            <>
              　追加{" "}
              {last.ids.filter((x) => !previous.ids.includes(x)).join(" ") ||
                "なし"}
              　非表示{" "}
              {previous.ids.filter((x) => !last.ids.includes(x)).join(" ") ||
                "なし"}
            </>
          )}
        </div>
      )}
      {readings.length > 0 && (
        <details>
          <summary>観測履歴（直近16回）</summary>
          {readings.map((r, i) => (
            <div key={i}>
              {new Date(r.at).toISOString().slice(11, 19)} UTC　{r.tool}　
              {r.phase}　{r.ids.length}件
            </div>
          ))}
        </details>
      )}
    </div>
  );
}
