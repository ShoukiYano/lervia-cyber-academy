import { feeds, incidentOrder, priority, ticketId, type Shift } from "./shift";
import { assignments } from "./range";

export const caseGuide = [
  "cat host.log  /  cat flow.log  /  cat clock.txt",
  "soc pin r番号 f番号　同じ local 番号の記録を保全",
  "cat case.log　他端末で保全した記録も確認",
  "soc link A-番号 A-番号 A-番号　発生順に3件を提出",
  "発端は通常の手動復旧。予防策を適用したら、波及順に cat receipt.log → soc confirm 確認番号。その後、発端で soc close。",
].join("\n");
const offsets = [-25, 4, 38, -10, 9, 15];
const details = [
  ["西倉庫 zone 更新後に照会失敗", "正常な東倉庫の照会"],
  ["保管ジョブ CHG-66 開始", "前日世代を確認"],
  ["署名済みの配布物を検査", "承認外の配送設定を公開"],
  ["旧監視点の集計が停止", "入金照合成功"],
  ["配送枠の試験照会に成功", "西倉庫の配送枠が消失"],
  ["待機系のディスク不足", "予約台帳の読取成功"],
];
const host = (i: number) => assignments[feeds[3][i].org][0];
function time(seconds: number) {
  return new Date((6 * 3600 + seconds) * 1000).toISOString().slice(11, 19);
}
export function records(start: number, i: number) {
  const salt = start % 631;
  const batch = "D" + (200 + salt);
  const primary = [0, 0, 1, 0, 1, 0][i];
  return [0, 1].map((row) => {
    const main = row === primary;
    const n = 100 + salt + i * 16 + row * 7;
    const r = "r" + n,
      f = "f" + (989 - n),
      local = "L" + (n + 25);
    const utc = main ? [22, 14, 10, 18, 29, 23][i] : [17, 21, 4, 22, 9, 5][i];
    const at = time(utc + offsets[i]);
    const pair = main
      ? [
          [batch + "x", batch + "y", "Mirage"],
          [batch + "x", "backup", "Vault"],
          ["release", batch + "x", "Echo"],
          ["ledger", "sample", "Monitor"],
          [batch + "y", "retry", "Queue"],
          ["clinic", "standby", "Replica"],
        ][i]
      : ["test-" + n, "ok", "Monitor"];
    const [incoming, outgoing, to] = pair;
    return {
      r,
      f,
      utc,
      incoming,
      outgoing,
      to,
      event:
        r +
        " " +
        at +
        " local=" +
        local +
        " in=" +
        incoming +
        " " +
        details[i][row],
      flow:
        f +
        " " +
        at +
        " local=" +
        local +
        " " +
        host(i) +
        " -> " +
        to +
        " out=" +
        outgoing,
    };
  });
}
export function caseBoard(s: Shift) {
  return Object.entries(s.pins ?? {})
    .map(([key, pin]) => {
      const i = Number(key),
        rec = records(s.start, i)[pin.row];
      return {
        ...rec,
        i,
        name: host(i),
        offset: offsets[i],
        stamp: time(rec.utc),
      };
    })
    .sort((a, b) => (s.linked === undefined ? a.i - b.i : a.utc - b.utc));
}
export function caseFiles(s: Shift, i: number) {
  const rows = records(s.start, i);
  return {
    "receipt.log": receipt(s, i).text,
    "host.log": rows.map((r) => r.event).join("\n"),
    "flow.log": rows
      .toReversed()
      .map((r) => r.flow)
      .join("\n"),
    "clock.txt":
      "host=" +
      host(i) +
      " local-minus-UTC=" +
      offsets[i] +
      "s\nUTC = local time - offset",
    "case.log":
      caseBoard(s)
        .map(
          (r) =>
            ticketId(r.i) +
            " " +
            r.name +
            " offset=" +
            r.offset +
            "s\n" +
            r.event +
            "\n" +
            r.flow,
        )
        .join("\n") || "未保全",
  };
}
export function correlate(s: Shift, i: number, op: string, args: string[]) {
  if (s.linked !== undefined) return "相関確定済み。記録は固定されています";
  if (op === "pin") {
    const row = records(s.start, i).findIndex(
      (r) => args.join(" ") === r.r + " " + r.f,
    );
    if (row < 0) return "保全不可 • 同じ端末で local 番号が一致する2行を選択";
    s.pins ??= {};
    s.pins[i] = { row, at: s.elapsed };
    return "相関証拠を保全 • " + host(i) + " / " + args.join(" ");
  }
  const board = caseBoard(s);
  const chosen = args.map((key) =>
    board.find((r) => ticketId(r.i).toLowerCase() === key),
  );
  if (args.length !== 3 || new Set(args).size !== 3 || chosen.some((r) => !r))
    return "未保全または重複 • 3台の異なる警報番号を指定";
  const chain = chosen.filter((r) => r !== undefined);
  if (chain.some((r, j) => j > 0 && r.utc <= chain[j - 1].utc))
    return "時系列が不一致 • clock.txt で各時計のずれを補正";
  if (
    chain.some(
      (r, j) =>
        j > 0 &&
        (r.incoming !== chain[j - 1].outgoing || r.name !== chain[j - 1].to),
    )
  )
    return "通信が不一致 • 送信先と out / in を両方確認";
  s.linked = s.elapsed;
  for (const r of chain) {
    const ticket = s.tickets[r.i];
    ticket.read ??= s.elapsed;
    ticket.manual = {
      saved: s.pins![r.i].at,
      relapses: 0,
      archive: caseFiles(s, r.i)["case.log"],
    };
  }
  return (
    "相関確定 • " + chain.map((r) => r.name).join(" → ") + " / 発端で原因を特定"
  );
}
export function linkedChild(s: Shift, i: number) {
  return s.linked !== undefined && incidentOrder.slice(1).includes(i);
}
export function receipt(s: Shift, i: number) {
  if (!linkedChild(s, i)) return { text: "復旧確認の対象拠点ではありません" };
  const fixed = s.tickets[incidentOrder[0]].manual?.prevention;
  if (fixed === undefined)
    return { text: "WAIT 発端の復旧と再発防止が未完了です" };
  const prev = incidentOrder[incidentOrder.indexOf(i) - 1];
  if (prev !== incidentOrder[0] && s.tickets[prev].closed === undefined)
    return { text: "WAIT " + host(prev) + " の復旧確認待ち" };
  const code = "ok" + (100 + (s.start % 600) + i * 31 + (fixed % 50));
  return {
    code,
    text:
      host(prev) +
      " -> " +
      host(i) +
      " / " +
      (i === 0 ? "宛先照会" : "配送枠取得") +
      " PASS / receipt=" +
      code,
  };
}
export function caseReport(s: Shift) {
  if (s.linked === undefined) return "";
  return [
    "夜明けの配送網　共同調査報告書",
    "演習用の架空記録",
    "",
    "発生順（UTC）",
    ...caseBoard(s)
      .filter((r) => incidentOrder.includes(r.i))
      .map((r) =>
        [
          r.stamp +
            " " +
            ticketId(r.i) +
            " " +
            r.name +
            " 時計差 " +
            r.offset +
            "秒",
          r.event,
          r.flow,
        ].join("\n"),
      ),
    "",
    "影響と対応",
    ...incidentOrder.map(
      (i) =>
        ticketId(i) +
        " " +
        feeds[3][i].proof +
        " / " +
        (s.tickets[i].closed !== undefined ? "確認済み" : "未完了"),
    ),
    ...incidentOrder.slice(1).map((i) => receipt(s, i).text),
    "",
    "個別に判定した警報",
    ...feeds[3].flatMap((a, i) =>
      incidentOrder.includes(i)
        ? []
        : [ticketId(i) + " " + a.title + " / " + a.proof],
    ),
    "",
    "当番日誌（演習開始からの経過）",
    ...s.log.toReversed(),
    "",
    "評価 " + (s.score ?? "進行中") + " / 100",
  ].join("\n");
}
export function confirmSite(s: Shift, i: number, arg: string) {
  if (s.tickets[incidentOrder[0]].manual?.prevention === undefined)
    return "発端の復旧と再発防止が未完了です";
  const check = receipt(s, i);
  if (!check.code) return check.text;
  if (arg !== check.code)
    return "確認番号が不一致 • cat receipt.log を確認してください";
  const t = s.tickets[i],
    a = feeds[s.index][i];
  t.rank = priority(a);
  t.reason = a.reason;
  t.closed = s.elapsed;
  return host(i) + " 業務再照合 OK • 滞留処理を解消";
}
