import {
  definition,
  type Session,
  type Observation,
  type Action,
} from "./model";
import { voyage, briefing, finale, epilogues } from "./voyage";
export type Scenario = {
  broad?: number;
  id: number;
  title: string;
  story: string;
  roles: string[];
  pages: string[];
  trace: string;
  clues: string[];
  response: string[];
  result: string[];
  focused: number;
  call: string;
  delay: string;
  protect: string;
  ending: string;
  assist: string;
  update: [string, string];
  ledger: string[];
  identity: string;
};
const stories: Scenario[] = [
  {
    id: 17,
    ledger: ["lynis", "sqlmap", "autopsy"],
    identity: "窓口の認証監査は規程内。仮押さえの件数は対象外。",
    update: [
      "葵から続報。窓口に列ができ、次便の乗客も並び始めた。",
      "葵から続報。順番券で列が分かれ、次便の乗客を案内できた。",
    ],
    title: "最終フェリーの空席",
    story:
      "出航前の港。満席のはずの最終便に空席が並び、窓口には待機客が集まった。港務長の葵から、二重発券を防ぎながら乗船を再開してほしいと連絡が入る。",
    roles: ["乗船受付", "予約台帳", "桟橋端末"],
    pages: [
      "最終便 F8 は120席。表示は残席0、乗船済みは96名。",
      "確定済み予約を優先。仮押さえは期限経過で解除する規程。",
      "変更票 M4 は旧桟橋の廃止。新桟橋の受付は稼働中。",
    ],
    trace: "F8",
    clues: [
      "桟橋の一時記録　旧端末が仮押さえ24席を保持",
      "予約台帳　確定96席・仮押さえ24席・重複決済0",
      "受付の同期先は旧桟橋。期限解除の通知が未着",
      "受付画面　空席0を表示。台帳の確定数は未照合",
      "点検記録　新桟橋の表示灯を交換",
      "別便 F7 の乗船照合は正常",
    ],
    response: [
      "全便の発券を止めて一斉点検",
      "期限切れの仮押さえだけを照合して解除",
      "表示だけを空席24に変更",
    ],
    focused: 1,
    result: [
      "全便の受付停止。二重発券は回避したが次便も運休",
      "台帳と桟橋で照合完了。確定96席・販売可能24席",
      "表示24席、台帳の販売可能数は0。窓口の混乱が再発",
    ],
    call: "葵が旧端末の受付票を確保。24席は確定予約ではなく期限切れの仮押さえ。",
    delay: "待機客の一部が別の港へ移動した。",
    protect: "窓口に臨時の順番券を配る",
    ending: "待機客24人を案内し、最終便は定刻に離岸した。",
    assist: "葵と乗船名簿を手作業で照合して窓口を再開",
  },
  {
    id: 18,
    ledger: ["gobuster", "zap", "burpsuite"],
    identity: "映写担当の認証記録に変更なし。配信権は別管理。",
    update: [
      "律から続報。ロビーの扉がまもなく開きます。映像はまだ表示中です。",
      "律から続報。案内用の静止画を確認。本編の入場準備を続けます。",
    ],
    assist: "律と現地で承認済みの配信表を再適用",
    title: "消えない試写会",
    story:
      "映画祭の開幕直前。取り下げたはずの試写映像がロビーの案内板だけで再生されている。映写担当の律は、本編の上映を守りながら配信を止めたい。",
    roles: ["上映受付", "配信承認簿", "ロビー表示機"],
    pages: [
      "作品 L9 は公開取り下げ済み。ほかの上映は許諾期間内。",
      "承認済みの配信表は版32。旧版の利用は禁止。",
      "表示機は通信断の間、最後に受信した配信表を保持する。",
    ],
    trace: "L9",
    clues: [
      "表示機の一時記録　配信表31をメモリに保持",
      "承認簿　版32で L9 を除外済み。配信元の削除完了",
      "版32の受領記録は本館のみ。ロビー側の確認応答なし",
      "ロビーの表示履歴　L9 再生継続",
      "別作品 L8 字幕の校正記録",
      "本館の上映権は有効",
    ],
    response: [
      "公開一覧の見出しだけを削除",
      "全作品を一時配信停止",
      "ロビーの旧配信表を破棄し承認版に更新",
    ],
    focused: 2,
    result: [
      "見出しは消えたがロビーで L9 の再生が継続",
      "上映停止。L9 の露出は止まったが本編も中断",
      "ロビーが版32を受領。L9 の再生0件、本編の上映継続",
    ],
    call: "律が現地で表示機の版31を確認。再生元はロビーの保存済み配信表だった。",
    delay: "開場に間に合わず、来場者の目に旧映像が触れた。",
    protect: "ロビーを案内用の静止画に切り替える",
    ending: "開場前に映像を差し替え、律は予定どおり本編の上映を始めた。",
  },
  {
    id: 19,
    ledger: ["wazuh", "zeek", "sqlmap"],
    identity: "仕分け端末の認証成功は1件。集荷指示の数とは一致しない。",
    update: [
      "澪から続報。同じ伝票を持つ作業員が別々のレーンに到着。",
      "澪から続報。対象の伝票を預かり、残りのレーンで出庫を続けています。",
    ],
    assist: "澪と出庫票を照合し旧端末の同期を解除",
    title: "二つの集荷指示",
    story:
      "共同配送所で、同じ荷札の集荷指示が何度も届く。責任者の澪から、荷物が二重に出庫される前に事実を確認し、ほかの便への影響を抑えてほしいと依頼された。",
    roles: ["出庫受付", "荷札台帳", "仕分け端末"],
    pages: [
      "荷札 P6 の通知が3件。荷物の実数と指示数を区別すること。",
      "確定済みの出庫は台帳番号で管理。同じ依頼番号は一度だけ扱う。",
      "端末更新後も旧同期処理が残っている可能性がある。",
    ],
    trace: "P6",
    clues: [
      "端末の一時記録　同じ依頼 P6 の同期処理が二重に稼働",
      "台帳　P6 の出庫確定は1件、追加承認なし",
      "受付記録　受領確認の遅延で同一依頼を再通知",
      "同一荷札の通知3件。出庫完了の記録は含まない",
      "隣のレーンの読み取り機を定期交換",
      "別荷札の通知は正常",
    ],
    response: [
      "重複同期を止め依頼番号別に照合する",
      "通知をすべて既読にする",
      "配送所全体の出庫を停止",
    ],
    focused: 0,
    result: [
      "P6 の確定1件を維持。重複通知0、他便の出庫継続",
      "通知画面は空になったが同じ指示が再発",
      "重複出庫は抑えたが、他便も出発できず滞留",
    ],
    call: "澪が仕分け端末の控えを確認。同一依頼で旧同期と新同期が並行していた。",
    delay: "一部の配送車が確認待ちで出発時刻を過ぎた。",
    protect: "該当する荷札だけを手動確認に回す",
    ending: "澪は荷札を照合して重複出庫を防ぎ、ほかの便も定刻に送り出した。",
  },
  ...voyage,
];
const hosts = ["front", "ledger", "edge"];
export const scenario = (id: number) => stories.find((x) => x.id === id);
export function dispatchNodes(id: number) {
  return hosts.map((host, i) => ({
    host,
    role: scenario(id)!.roles[i],
    ip: "192.0.2." + (120 + i),
    skew: 0,
    running: true,
  }));
}
export type Run = {
  turn: number;
  sealed: boolean;
  protected: boolean;
  contacted: boolean;
  decision?: number;
  assisted?: boolean;
  events: string[];
  ending?: string;
  localEnding?: string;
  previous: string[];
};
export function newRun(previous: string[] = []): Run {
  return {
    turn: 0,
    sealed: false,
    protected: false,
    contacted: false,
    events: [],
    previous,
  };
}
export const dispatchRooms = stories.map((f) =>
  definition.parse({
    id: f.id,
    title: f.title,
    description: f.story,
    category: f.id >= 20 ? "長編調査" : "分岐調査",
    template: "Incident Investigation Server",
    level: "Expert",
    minutes: 60,
    xp: 100,
    published: true,
    files: { "brief.txt": f.story },
    pages: Object.fromEntries(
      hosts.map((h, i) => [h, f.roles[i] + "｜" + f.pages[i]]),
    ),
    tasks: [
      "当直を開始",
      "調査方針を立てる",
      "現場に対応を指示",
      "再観測して引き継ぐ",
    ].map((title, i) => ({
      title,
      type: i ? "NO_ANSWER" : "AUTO_CHECK",
      answer: i ? "dispatch" : "connected",
      options: [],
      question: [
        "両方のマシンを起動してください。",
        "ツールを自分で選び、異なる機器の証拠を2件以上保全してください。",
        "追加調査も可能です。対応を一つ選んで確定すると元に戻せません。",
        "対応後の記録を再観測して保全し、現場に結果を報告してください。",
      ][i],
      why: [
        "現場に接続しました。",
        "複数の機器から記録を保全しました。",
        "現場に指示が届きました。",
        "事後確認を完了しました。",
      ][i],
      hints: Array(5).fill("資料を照合してください。"),
    })),
  }),
);
export function dispatchInfo(s: Session) {
  const f = scenario(s.room),
    d = s.dispatch;
  if (!f || !d) return;
  const link = briefing(s);
  return {
    link,
    assist:
      d.decision !== undefined &&
      d.decision !== f.focused &&
      d.decision !== 3 &&
      !d.assisted &&
      ["POST", "E02", "E07"].every((id) =>
        s.investigation?.evidence.some((r) => r.id === id),
      )
        ? f.assist
        : undefined,
    update:
      d.turn >= 2 && d.decision === undefined
        ? f.update[d.protected ? 1 : 0]
        : undefined,
    protect: f.protect,
    choices: link?.ready ? f.response : f.response.slice(0, 3),
    result: d.assisted
      ? f.result[f.focused]
      : d.decision === undefined
        ? undefined
        : f.result[d.decision],
  };
}
export function dispatchRows(s: Session): Observation[] {
  const f = scenario(s.room)!,
    d = s.dispatch!;
  const data = f.clues.map((body, i) => ({
    body,
    node: [2, 1, 0, 2, 1, 0][i],
  }));
  const link = briefing(s);
  if (link) data[2].body += " ／ " + link.impact;
  if (d.contacted) data.push({ body: f.call, node: 2 });
  data.push({ body: f.identity, node: 1 });
  if (d.turn >= 2) data.push({ body: f.update[d.protected ? 1 : 0], node: 0 });
  if (d.decision !== undefined)
    data.push({ body: "事後確認　" + f.result[d.decision], node: 0 });
  if (d.assisted)
    data.push({ body: "再対応確認　" + f.result[f.focused], node: 0 });
  return data.flatMap(({ node, body }, i) => {
    if (i === 0 && !d.sealed && d.turn >= 4) return [];
    const time = "16:" + String(20 + i).padStart(2, "0") + ":00";
    const post = body.startsWith("事後確認");
    return [
      {
        id:
          body === f.identity
            ? "AUTH"
            : f.update.includes(body)
              ? "NEWS"
              : body.startsWith("再対応確認")
                ? "FOLLOW"
                : post
                  ? "POST"
                  : "E0" + (i + 1),
        host: hosts[node],
        trace: i === 4 || i === 5 ? "OTHER" : f.trace,
        body,
        stamp: time,
        time,
      },
    ];
  });
}
const groups: Record<string, string> = {
  "volatility autopsy ghidra yara": "E01 E05 E07",
  "lynis sqlmap gobuster": "E05",
  "john hashcat hydra": "AUTH",
  "wireshark tcpdump zeek suricata netcat": "E03 E06",
  "burpsuite ffuf zap nikto": "E04 E06",
  "wazuh nmap metasploit": "E04 E05 E07",
};
export function matchesTool(room: number, tool: string, id: string) {
  if (id === "E02") return scenario(room)!.ledger.includes(tool);
  if (id === "NEWS")
    return ["wazuh", "zeek", "burpsuite", "autopsy"].includes(tool);
  return (
    id === "FOLLOW" ||
    id === "POST" ||
    Object.entries(groups).some(
      ([names, ids]) =>
        names.split(" ").includes(tool) && ids.split(" ").includes(id),
    )
  );
}
function event(d: Run, text: string) {
  d.events = [...d.events, "T" + d.turn + "　" + text].slice(-40);
}
export function spend(s: Session, label: string) {
  const d = s.dispatch!,
    f = scenario(s.room)!;
  if (d.ending) return;
  if (d.decision === undefined) d.turn++;
  event(d, label);
  if (d.turn === 2 && d.decision === undefined)
    event(d, f.update[d.protected ? 1 : 0]);
  if (d.turn === 4 && d.decision === undefined) {
    if (!d.sealed) event(d, "一時記録が更新され、元の記録は取得できません。");
    if (!d.protected) event(d, f.delay);
  }
}
export function playDispatch(s: Session, a: Action, now: number) {
  const d = s.dispatch!,
    f = scenario(s.room)!,
    c = s.investigation!,
    value = a.value || "";
  if (s.network !== "接続完了" || !s.done || d.ending) return;
  function advance(text: string) {
    s.explanations[s.done++] = text;
    s.earned = Math.max(s.earned, 100 * s.done);
  }
  if (a.kind === "select" && a.index === s.done) {
    const last = c.readings?.[0],
      row = dispatchRows(s).find((x) => x.id === value);
    if (
      !c.fresh ||
      !row ||
      !last?.ids.includes(value) ||
      !c.nodes.some((n) => n.running && n.host === row.host) ||
      c.evidence.some((x) => x.id === value)
    )
      return;
    c.evidence.push(row);
    (c.sources ??= []).push(last.tool);
    if (value === "E01") d.sealed = true;
    event(d, "保全 " + value + " / " + last.tool);
    if (s.done === 1 && new Set(c.evidence.map((x) => x.host)).size >= 2)
      advance("異なる機器の記録を保全しました。追加の調査も可能です。");
  }
  if (a.kind !== "dispatch" || a.index !== s.done) return;
  if (
    value === "assist" &&
    dispatchInfo(s)?.assist &&
    c.nodes.every((n) => n.running)
  ) {
    d.assisted = true;
    c.fresh = false;
    event(d, "再対応 ・ " + f.assist);
    return;
  }
  if (
    value === "finish" &&
    s.done === 3 &&
    c.evidence.some((x) => x.id === (d.assisted ? "FOLLOW" : "POST"))
  ) {
    const ids = c.evidence.map((x) => x.id);
    const backed =
      ids.includes("E02") &&
      (ids.includes("E03") || ids.includes("E01") || ids.includes("E07"));
    const broad = f.broad ?? [0, 1, 2][s.room - 17];
    const end = d.assisted
      ? "現場連携"
      : d.decision === broad
        ? "全体停止"
        : d.decision !== f.focused && d.decision !== 3
          ? "再発"
          : !backed
            ? "根拠不足"
            : !d.protected && d.turn >= 4
              ? "対応遅延"
              : !d.sealed
                ? "記録欠落"
                : "両立";
    d.localEnding = end;
    d.ending = finale(s, end);
    advance("事後確認を現場へ報告しました。");
    s.completedAt = now;
    event(d, "報告完了 ・ " + d.ending);
    return;
  }
  if (d.decision !== undefined) return;
  if (value === "seal" && !d.sealed && d.turn < 4 && c.nodes[2].running) {
    d.sealed = true;
    spend(s, "一時記録を保全しました。");
  } else if (
    value === "protect" &&
    !d.protected &&
    d.turn < 4 &&
    c.nodes[0].running
  ) {
    d.protected = true;
    spend(s, f.protect + "。現場への影響を抑えました。");
    if (d.turn > 2) event(d, f.update[1]);
  } else if (value === "call" && !d.contacted && c.nodes[2].running) {
    d.contacted = true;
    spend(s, f.call);
  } else if (
    s.done === 2 &&
    /^choose[0-3]$/.test(value) &&
    dispatchInfo(s)?.choices[Number(value.slice(-1))] &&
    c.nodes.every((n) => n.running)
  ) {
    d.decision = Number(value.slice(-1));
    event(d, "対応確定 ・ " + f.response[d.decision]);
    advance(f.response[d.decision] + "。別の観測で結果を確かめてください。");
  } else return;
  c.fresh = false;
}
export function dispatchSummary(s: Session) {
  const d = s.dispatch!,
    f = scenario(s.room)!;
  if (!d.ending) return;
  const why: Record<string, string> = {
    全体停止:
      "影響を抑えた一方、正常な業務にも停止が広がりました。限定した対応を検討しましょう。",
    再発: "表示上の変化と原因の解消は別です。処理元の記録と台帳を再確認しましょう。",
    根拠不足:
      "復旧しましたが、原因の裏付けが足りず追加監査になりました。台帳と同期・一時記録を照合しましょう。",
    対応遅延: f.delay + " 暫定措置を早める余地がありました。",
    記録欠落:
      "業務は復旧しましたが、一時記録を残さず原因の再検証ができません。",
    現場連携:
      "初動の影響は残りましたが、聞き取りと台帳を根拠に方針を修正しました。" +
      f.result[f.focused] +
      "。",
    両立: f.ending,
  };
  return (
    f.result[d.decision!] +
    "。" +
    (s.room === 23 && d.localEnding
      ? " 終章の対応 ・ " + d.localEnding + "。" + why[d.localEnding] + " "
      : "") +
    (epilogues[d.ending] ?? why[d.ending]) +
    (!d.protected && d.turn >= 4 && (d.localEnding ?? d.ending) !== "対応遅延"
      ? " " + f.delay
      : "")
  );
}
