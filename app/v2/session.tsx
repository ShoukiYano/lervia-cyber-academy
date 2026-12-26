import {
  orgFor,
  services,
  mountedFiles,
  initialRange,
  previewRange,
  requiredEvidence,
} from "../../lib/v2/range";
import { caseFiles, caseGuide, linkedChild } from "../../lib/v2/correlation";
import { CaseBoard } from "./case-board";
import { evidence, guide } from "../../lib/v2/manual";
import { fleetAt, dutyFiles } from "../../lib/v2/duty-fleet";
import { FleetPanel, type DutyControl } from "./fleet";
import { ResponsePanel, type Controls } from "./response";
import dynamic from "next/dynamic";
import { useState, useEffect } from "react";
import type { Item, View } from "../../lib/v2/engine";
import { StudySlides } from "../lesson-slides";
const Board = dynamic(() => import("./ops").then((m) => m.Board), {
  ssr: false,
});
const Desk = dynamic(() => import("./desk"), { ssr: false });
export default function Session({
  item,
  launch,
  duty,
  operate,
  openSoc,
  openRange,
  view,
  user,
  act,
  close,
  busy,
}: {
  duty: DutyControl;
  launch: (id: string) => void;
  openRange: (org: number) => void;
  item: Item;
  view: View;
  user: string;
  act: (action: string, answer?: string, report?: string) => void;
  close: () => void;
  busy: boolean;
} & Controls) {
  const [time, tick] = useState(view.now),
    [answer, A] = useState(""),
    [report, R] = useState(""),
    [speed, S] = useState(1),
    [pos, P] = useState(0),
    [showSlides, setShowSlides] = useState(false);
  const [standard, normal] = useState(
    () =>
      duty.source?.score !== undefined ||
      !fleetAt(duty.source, orgFor(item.id), view.now),
  );
  const org = orgFor(item.id),
    fleet =
      org >= 0
        ? fleetAt(duty.source, org, Math.max(time, view.now))
        : undefined,
    region =
      org >= 0
        ? previewRange(
            org,
            view.state.ranges?.[org] ?? initialRange(org),
            Math.max(time, view.now),
          )
        : undefined;
  const note = "notes:" + user + item.id,
    [memo, N] = useState(() => localStorage.getItem(note) || "");
  const { detail: d, message, state } = view,
    r = state.runs[item.id],
    step = r?.step || 0,
    active = r?.end > time,
    done = step === item.count,
    machine = item.kind === "Machines",
    soc = item.kind === "SOC",
    board = item.kind === "Cases" && !step;
  useEffect(() => {
    const origin = view.receivedAt ?? performance.now();
    const t = setInterval(
      () => tick(view.now + performance.now() - origin),
      500,
    );
    return () => clearInterval(t);
  }, [view.now, view.receivedAt]);
  useEffect(() => {
    if (!soc || !speed || !active || pos >= 3) return;
    const t = setInterval(() => P((x) => x + 1), 2000 / speed);
    return () => clearInterval(t);
  }, [pos, speed, soc, active]);
  if (fleet && !standard) {
    const source = duty.source!;
    const m = fleet.t.manual;
    const records = evidence(
      source.start,
      source.index,
      fleet.i,
      services[fleet.root],
    );
    const elapsed = fleet.range.cascade!.last / 1000;
    const joint = source.index === 3;
    const step =
      fleet.t.closed !== undefined
        ? "対応完了"
        : joint && source.linked === undefined
          ? "3台の相関調査"
          : linkedChild(source, fleet.i)
            ? "拠点の復旧確認"
            : !m
              ? "ログ照合と証拠保全"
              : m.identified === undefined
                ? "原因・優先度の判定"
                : m.isolation === undefined
                  ? "発端サービスの隔離"
                  : m.repair === undefined
                    ? "復旧策の選択"
                    : m.verified === undefined
                      ? "疎通と滞留処理の検証"
                      : m.prevention === undefined
                        ? "再発防止策の選択"
                        : "完了報告";
    return (
      <>
        <div className="vb">
          <button disabled={busy} onClick={close}>
            ← Machines
          </button>
          <button disabled={busy} onClick={() => normal(true)}>
            通常のマシン演習へ
          </button>
          <button disabled={busy} onClick={() => openRange(org)}>
            当番の構成図を開く
          </button>
        </div>
        <h1>{item.id}　/　当番調査</h1>
        {joint && (
          <CaseBoard s={{ ...source, elapsed }} busy={busy} launch={launch} />
        )}
        <div className="vsplit">
          <div className="panel">
            <p>
              cat duty.log　/　cat route.log　/　cat fleet/
              {services[fleet.root]}/status.log
            </p>
            <p>
              {joint && source.linked === undefined
                ? "cat host.log と cat flow.log から調査を開始します。"
                : "手動対応は cat sensor.log と cat business.log から開始します。共通の TX を探し、soc help で操作を確認してください。"}
            </p>
            <Desk
              respond={async (line) => {
                const terminal = line.trim().toLowerCase().replace(/\s+/g, " ");
                if (terminal === "soc" || terminal === "soc help")
                  return joint ? caseGuide + "\n" + guide : guide;
                if (terminal === "soc status") return fleet.report.join("\n");
                if (
                  !/^soc (pin|link|confirm|preserve|diagnose|dismiss|isolate|repair|reconcile|verify|prevent|close)( [a-z0-9-]+)*$/.test(
                    terminal,
                  ) ||
                  terminal.length > 96
                )
                  return "教材用の操作だけを指定してください。soc help";
                if (fleet.t.closed !== undefined || fleet.t.until !== undefined)
                  return "対応済み、または派遣中です";
                return (
                  (await duty.submit({
                    op: "terminal",
                    terminal,
                    index: fleet.i,
                    version: duty.version,
                  })) ??
                  "送信できませんでした。状態を確認して再試行してください。"
                );
              }}
              key={duty.source?.start}
              host={item.id}
              user={user}
              file="duty.log"
              data={fleet.report}
              extra={{
                ...dutyFiles(fleet),
                ...records.files,
                ...(joint ? caseFiles(source, fleet.i) : {}),
              }}
            />
          </div>
          <div className="panel">
            <div className="vbrief">
              <b>手動対応　/　{step}</b>
              <p>
                {source.training ? "演習時計 ×0.25" : "演習時計 ×1"}　再発{" "}
                {m?.relapses ?? 0} 回
              </p>
              {m?.repair !== undefined && m.prevention === undefined && (
                <p role="status">
                  {elapsed < m.repair + 6
                    ? "起動完了まで " + (m.repair + 6 - elapsed) + " 秒"
                    : "再発まで " + (m.repair + 66 - elapsed) + " 秒"}
                </p>
              )}
              {m && <p>保全記録　cat evidence.txt</p>}
              {m?.repair !== undefined &&
                m.verified === undefined &&
                fleet.impact.length > (m.reconciled ?? 0) && (
                  <p>
                    滞留処理を順番に再照合　
                    {fleet.impact
                      .slice(m.reconciled ?? 0)
                      .map((n) => services[n])
                      .join(" → ")}
                  </p>
                )}
              <details open>
                <summary>操作ガイド</summary>
                <pre>{joint ? caseGuide + "\n" + guide : guide}</pre>
              </details>
              <details>
                <summary>復旧・再発防止の候補</summary>
                <pre>{records.files["runbook.txt"]}</pre>
              </details>
              <p>
                全体停止・誤配信は p1、部分障害は p2、冗長性低下は
                p3。原因の確定後は端末で完了まで担当します。
              </p>
            </div>
            <FleetPanel fleet={fleet} control={duty} busy={busy} />
            <pre>{fleet.report.join("\n")}</pre>
          </div>
        </div>
      </>
    );
  }
  return (
    <>
      {fleet && <button onClick={() => normal(false)}>当番の端末に戻る</button>}
      <div className="vb">
        <button onClick={close}>← {item.kind}</button>
        <b>
          {item.level}　/　{item.topic}
        </b>
        <span>+{item.xp} XP</span>
      </div>
      <h1>{item.title}</h1>
      <p>{item.story}</p>
      {item.kind === "Certification" && (
        <p>合格は70点以上。誤答とヒントは各10点減点です。</p>
      )}
      {item.kind === "CTF Arena" && !r?.done && (
        <p>
          初回競技　
          {r?.raceStart
            ? Math.max(0, 300 - Math.floor((time - r.raceStart) / 1000)) + "秒"
            : "5分"}
          　停止中も計時します。誤答 −50、ヒント −100 pt
        </p>
      )}
      <div className="vb">
        <strong>
          {active
            ? "● ONLINE　残り " + Math.ceil((r.end - time) / 1000) + " 秒"
            : done
              ? "✓ COMPLETE"
              : "○ OFFLINE"}
        </strong>
        {!active ? (
          <button
            className="primary"
            disabled={busy}
            onClick={() => act("start")}
          >
            {done ? "再挑戦" : step ? "再開" : "起動"}
          </button>
        ) : (
          <>
            <button disabled={busy} onClick={() => act("stop")}>
              停止
            </button>
            <button
              disabled={busy}
              hidden={item.kind === "Certification"}
              onClick={() => act("restart")}
            >
              再起動
            </button>
          </>
        )}
        {r && (
          <button
            disabled={busy}
            onClick={() => {
              if (
                confirm(
                  "今回の解答進捗を初期化します。獲得済みXPは保持します。",
                )
              )
                act("reset");
            }}
          >
            初期化
          </button>
        )}
        {r?.best !== undefined && (
          <span>自己ベスト {(r.best / 1000).toFixed(1)} 秒</span>
        )}
        <button type="button" onClick={() => setShowSlides((v) => !v)}>
          {showSlides ? "解説スライドを閉じる" : "事前解説スライド"}
        </button>
      </div>
      {showSlides && (
        <StudySlides
          compact
          onStart={() => setShowSlides(false)}
          slides={[
            {
              badge: "SLIDE 1 / 3 ・ シナリオ概要",
              heading: `${item.title}（${item.kind} / ${item.os}）`,
              body: (
                <>
                  <p>
                    種別: <code>{item.kind}</code> ・ 目安時間:{" "}
                    <code>{item.minutes} 分</code> ・ 獲得上限:{" "}
                    <code>{item.xp} XP</code>
                  </p>
                  <p>
                    実務に近いログ・構成図・端末記録を読み解きながら段階的に原因と対策を特定します。
                  </p>
                </>
              ),
            },
            {
              badge: "SLIDE 2 / 3 ・ 調査と操作の流れ",
              heading: "端末・構成図の使い方",
              body: (
                <p>
                  「起動」を押してセッションを開始したら、仮想端末で <code>cat</code> や{" "}
                  <code>grep</code> を使って資料を確認します。コマンド実行後は端末下部の{" "}
                  <strong>「直前の変化（BEFORE → AFTER）」</strong> で状態変化も確認できます。
                </p>
              ),
            },
            {
              badge: "SLIDE 3 / 3 ・ 完了条件",
              heading: `全 ${item.count} 段階をクリアしよう`,
              body: (
                <p>
                  各段階の質問に回答し、最後に発行される FLAG（<code>STUDY&#123;...&#125;</code>）や調査報告を提出すると完了です。
                </p>
              ),
            },
          ]}
        />
      )}
      <div className="vsplit">
        <div className="panel">
          <h3>
            {item.os}　/　{item.minutes} min
          </h3>
          {machine && (
            <>
              <code>
                host={item.id} • LAN / 192.0.2.{item.xp / 10} • auditd
              </code>
              <button disabled={busy} onClick={() => openRange(org)}>
                連携企業の構成図を開く →
              </button>
              <p>
                前提　ファイルの読み方　｜　環境確認 → 証拠収集 → 原因特定 →
                改善策 → FLAG・報告
              </p>
            </>
          )}
          {d && (active || done) ? (
            <>
              {soc && (
                <div className="vb">
                  <div className="panel" style={{ width: "100%" }}>
                    <small>
                      監視キュー　/　{done ? "対応済み" : "未対応"}　　{r.miss}{" "}
                      誤判定
                    </small>
                    <progress value={done ? 3 : pos} max={3} />
                    {["OK", "FAIL"].map((label) => (
                      <span key={label}>
                        AUTH {label}　
                        {d.data
                          .slice(0, done ? 3 : pos)
                          .reduce(
                            (sum, v) =>
                              sum +
                              (v.includes("AUTH " + label)
                                ? Number(v.split("×")[1])
                                : 0),
                            0,
                          )}
                        　
                      </span>
                    ))}
                  </div>
                  {[0, 1, 2].map((n) => (
                    <button
                      key={n}
                      aria-pressed={n === speed}
                      onClick={() => S(n)}
                    >
                      {n ? n + "×" : "一時停止"}
                    </button>
                  ))}
                  <b>受信 {done ? 3 : Math.min(pos, 3)} / 3</b>
                </div>
              )}
              {machine && active ? (
                <>
                  <p>
                    報告前に対象機器の記録を保全し、機器を復旧して対策を適用し、業務疎通テストで確認します。
                  </p>
                  <p>ls -a で資料を探し、cat {d.file} で内容を確認します。</p>
                  <p>
                    連携資料　cat incident.log　/　cat route.log　/　ls
                    fleet　/　cat monitor.log
                  </p>
                  <Desk
                    extra={region ? mountedFiles(org, region) : {}}
                    key={r.start}
                    file={d.file}
                    data={d.data}
                    host={item.id}
                    user={user}
                  />
                </>
              ) : (
                d.data.slice(0, soc && !done ? pos : undefined).map((v, i) => (
                  <button
                    className="evidence"
                    key={v}
                    disabled={!board || answer.includes("ABC"[i])}
                    onClick={() => A(answer + "ABC"[i])}
                  >
                    {"ABC"[i]}　{v}
                  </button>
                ))
              )}
              {item.kind === "Cases" && (
                <Board
                  data={d.data}
                  storage={"v2:board:" + user + ":" + item.id}
                />
              )}
              {board && (
                <div className="vb">
                  <b>{answer.split("").join(" → ") || "証拠を選択"}</b>
                  <button onClick={() => A(answer.slice(0, -1))}>戻す</button>
                </div>
              )}
            </>
          ) : (
            <p>
              起動すると演習資料が表示されます。
              {machine ? "停止すると作業端末の一時変更は破棄されます。" : ""}
            </p>
          )}
          {done && (
            <>
              <h2>調査完了</h2>
              {r.certificate && (
                <a href={"/verify/" + r.certificate}>
                  修了証を確認　最高 {r.score} 点
                </a>
              )}
              {d?.why.map((v) => (
                <p key={v}>{v}</p>
              ))}
              <p>{r.report}</p>
              <p>
                誤答 {r.miss}　ヒント {r.hints.length}
              </p>
            </>
          )}
        </div>
        <div className="panel">
          <b>
            OBJECTIVE　{step} / {item.count}
          </b>
          <progress max={item.count} value={step} />
          {machine && active && region && (
            <ResponsePanel
              openSoc={openSoc}
              org={org}
              range={region}
              operate={operate}
              busy={busy}
            />
          )}
          <p role="status">{message}</p>
          {active && d && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                act("answer", answer, report);
                A("");
              }}
            >
              <h3>{d.prompt}</h3>
              {r.flag && <pre>{r.flag}</pre>}
              {r.flag && region?.cascade && (
                <div className="vbrief">
                  <p>
                    調査報告に事件番号、発端と波及先のサービス名を含めてください。cat
                    impact.log と cat incident.log を参照。
                  </p>
                  {requiredEvidence(org, region).map((id) => (
                    <div key={id}>
                      {report
                        .toLowerCase()
                        .split(/[^a-z0-9-]+/)
                        .includes(id.toLowerCase())
                        ? "✓"
                        : "○"}{" "}
                      {id}
                    </div>
                  ))}
                </div>
              )}
              {d.options
                ? d.options.map((v) => (
                    <button
                      type="button"
                      key={v}
                      className="evidence"
                      aria-pressed={answer === v}
                      onClick={() => A(v)}
                    >
                      {v}
                    </button>
                  ))
                : !board && (
                    <input
                      value={answer}
                      placeholder="回答"
                      onChange={(e) => A(e.target.value)}
                    />
                  )}
              {item.kind !== "Certification" &&
                item.count > 1 &&
                step === item.count - 1 && (
                  <textarea
                    required
                    minLength={12}
                    maxLength={1500}
                    placeholder="調査報告　根拠・影響・対応（12文字以上）"
                    value={report}
                    onChange={(e) => R(e.target.value)}
                  />
                )}
              <div className="vb">
                <button
                  className="primary"
                  disabled={busy || !answer || (soc && pos < 3)}
                >
                  提出
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => act("hint")}
                >
                  ヒント
                </button>
              </div>
              <p>{d.hint}</p>
            </form>
          )}
          <textarea
            placeholder="学習メモ（この端末に保存）"
            value={memo}
            onChange={(e) => {
              N(e.target.value);
              localStorage.setItem(note, e.target.value);
            }}
          />
        </div>
      </div>
    </>
  );
}
