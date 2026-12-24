import { caseReport, caseBoard, caseGuide } from "../../lib/v2/correlation";
import { feeds, incidentOrder, ticketId, type Shift } from "../../lib/v2/shift";
import { assignments } from "../../lib/v2/range";
import "./case-board.css";

export function CaseBoard({
  s,
  busy,
  launch,
}: {
  s: Shift;
  busy: boolean;
  launch: (id: string) => void;
}) {
  const linked = s.linked !== undefined;
  const pins = caseBoard(s);
  return (
    <section className="vbrief caseBoard">
      <div className="vb">
        <b>共同調査　/　夜明けの配送網</b>
        <code>{linked ? "相関確定" : "保全 " + pins.length + " 台"}</code>
      </div>
      <p>
        {linked
          ? "発端の設定を復旧し、予防策を適用します。波及順に各端末で cat receipt.log を読み、soc confirm 確認番号 を実行したら、発端で soc close を入力してください。残る警報は個別に判定します。"
          : "早朝の共同配送システムで複数の警報を受信。3台の間で同じ処理が受け渡された経路を復元してください。受信順と発生順は異なります。"}
      </p>
      {linked && (
        <div className="caseRoute">
          {incidentOrder.map((i, n) => {
            const t = s.tickets[i];
            return (
              <div key={i}>
                <small>
                  {n === 0 ? "発端" : "波及 " + n}　{ticketId(i)}
                </small>
                <b>{assignments[feeds[3][i].org][0]}</b>
                <span>
                  {t.closed !== undefined
                    ? "復旧確認済み"
                    : n === 0
                      ? t.manual?.prevention !== undefined
                        ? "拠点確認待ち"
                        : t.manual?.isolation !== undefined
                          ? "隔離済み"
                          : "対応待ち"
                      : "確認待ち"}
                </span>
              </div>
            );
          })}
        </div>
      )}
      {s.score !== undefined && linked && (
        <a
          download="delivery-report.txt"
          href={
            "data:text/plain;charset=utf-8," + encodeURIComponent(caseReport(s))
          }
        >
          共同調査報告書を保存
        </a>
      )}
      {s.score === undefined && (
        <div className="vb">
          {feeds[3].map(
            (a, i) =>
              a.at <= s.elapsed && (
                <button
                  key={i}
                  disabled={busy}
                  onClick={() => launch(assignments[a.org][0])}
                >
                  {ticketId(i)} ・ {assignments[a.org][0]}
                </button>
              ),
          )}
        </div>
      )}
      {!linked && (
        <details open>
          <summary>証拠の突き合わせ方</summary>
          <p>
            各端末で cat host.log と cat flow.log を読み、local が一致する行を
            soc pin r番号 f番号
            で保全します。保全は1台1組で、確定前は差し替えられます。送信先と次の端末名、out
            と in の両方を照合します。現地時刻から時計のずれを引き、発生順に soc
            link A-番号 A-番号 A-番号 を入力します。
          </p>
        </details>
      )}
      {pins.length > 0 && (
        <div className="casePins">
          {pins.map((r) => (
            <div key={r.i}>
              {linked && !incidentOrder.includes(r.i) && (
                <small>関連対象外</small>
              )}
              <b>
                {ticketId(r.i)}　{r.name}
              </b>
              <small>
                {linked
                  ? r.stamp + " UTC"
                  : "時計差 " + (r.offset > 0 ? "+" : "") + r.offset + " 秒"}
              </small>
              <code>{r.event}</code>
              <code>{r.flow}</code>
            </div>
          ))}
        </div>
      )}
      {linked && (
        <details>
          <summary>端末コマンド</summary>
          <pre>{caseGuide}</pre>
        </details>
      )}
    </section>
  );
}
