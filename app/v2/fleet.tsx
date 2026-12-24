import type { Fleet } from "../../lib/v2/duty-fleet";
import type { ShiftAction, Shift } from "../../lib/v2/shift";
import { clock } from "../../lib/v2/shift";
import { nodes, orgs, services } from "../../lib/v2/range";

export type DutyControl = {
  source?: Shift;
  version: number;
  submit: (cmd: ShiftAction) => Promise<string | undefined>;
  back: (org: number) => void;
};
export function FleetPanel({
  fleet: f,
  control,
  busy,
}: {
  fleet: Fleet;
  control: DutyControl;
  busy: boolean;
}) {
  const time = f.range.cascade!.last / 1000;
  const send = (op: ShiftAction["op"]) =>
    control.submit({ op, index: f.i, version: control.version });
  return (
    <div className="vbrief">
      <small>
        SOC当番　/　{orgs[f.a.org]}　T+{clock(time)}
      </small>
      <h3>{f.summary}</h3>
      <p>
        現在の影響 {f.affected} 台　/　{nodes[f.root]}　{f.status[f.root]}
      </p>
      <code>{f.a.signal}</code>
      <p>波及先　{f.impact.map((n) => services[n]).join(" → ") || "なし"}</p>
      {f.t.read !== undefined && <p>{f.a.proof}</p>}
      {f.t.trace && (
        <p role="status">
          {f.t.trace.valid
            ? "経路の根拠を保全しました"
            : "停止と経路不通の組み合わせを再確認してください"}
          　{nodes[f.t.trace.failed]} → {nodes[f.t.trace.blocked]}
        </p>
      )}
      {f.status.includes("UNREACHABLE") && !f.t.trace?.valid && (
        <form
          className="vb"
          onSubmit={(e) => {
            e.preventDefault();
            const values = new FormData(e.currentTarget);
            control.submit({
              op: "trace",
              index: f.i,
              failed: Number(values.get("failed")),
              blocked: Number(values.get("blocked")),
              version: control.version,
            });
          }}
        >
          <p>
            構成図や route.log
            から、停止した上流機器とそのため到達できない機器を選んでください。
          </p>
          {["failed", "blocked"].map((name, i) => (
            <select
              aria-label={i ? "経路不通の機器" : "停止した上流機器"}
              name={name}
              required
              defaultValue=""
              key={name}
            >
              <option value="">
                {i ? "経路不通の機器" : "停止した上流機器"}
              </option>
              {nodes.map((label, n) => (
                <option key={label} value={n}>
                  {label}
                </option>
              ))}
            </select>
          ))}
          <button disabled={busy || !!f.t.until}>経路を照合して保全</button>
        </form>
      )}
      {f.t.closed === undefined && f.t.manual?.identified === undefined && (
        <>
          <p>
            {f.isolated
              ? "受付を隔離中　残り " + (f.t.contained! + 45 - time) + " 秒"
              : f.t.contained !== undefined
                ? "一時隔離は終了しました"
                : "一時隔離は受付を停止し、波及を45秒間抑えます。対応期限は延長されません。"}
          </p>
          <div className="vb">
            {f.t.read === undefined && (
              <button
                disabled={busy || !!f.t.until}
                onClick={() => send("inspect")}
              >
                業務記録を照合
              </button>
            )}
            {f.t.contained === undefined && (
              <button
                disabled={busy || !!f.t.until}
                onClick={() => send("contain")}
              >
                受付を45秒隔離
              </button>
            )}
            <button disabled={busy} onClick={() => send("skip")}>
              当番を15秒進める
            </button>
          </div>
        </>
      )}
      {f.t.closed === undefined && f.t.manual?.identified !== undefined && (
        <>
          <p>手動対応中 ・ Machines の当番端末で続行します。</p>
          <button disabled={busy} onClick={() => send("skip")}>
            当番を15秒進める
          </button>
        </>
      )}
      <button disabled={busy} onClick={() => control.back(f.a.org)}>
        当番の判定画面へ
      </button>
    </div>
  );
}
