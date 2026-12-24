export const shifts = [
  "月末の決済窓口",
  "始業前の医療・物流",
  "年度末の一斉更新",
  "夜明けの配送網",
];
export const dutyCourses = [
  { path: 5, goal: "80点以上で誤検知の2件を初回に正しく判定" },
  { path: 13, goal: "80点以上でP1をすべて期限内に復旧、優先順位の逆転なし" },
  { path: 14, goal: "90点以上で全件を期限内に完了" },
  {
    path: 9,
    goal: "3台の証拠を時系列で結び、発端と両拠点の復旧を確認して80点以上",
  },
];
export function passedDuty(s: Shift) {
  if (s.score === undefined) return false;
  if (s.index === 3)
    return (
      s.score >= 80 &&
      s.linked !== undefined &&
      s.tickets[2].manual?.prevention !== undefined &&
      s.tickets.every((t) => t.closed !== undefined)
    );
  if (s.index === 0)
    return (
      s.score >= 80 &&
      s.tickets.every((t, i) => priority(feeds[0][i]) !== 0 || !t.misses)
    );
  if (s.index === 1)
    return (
      s.score >= 80 &&
      s.tickets.every(
        (t, i) => !t.outOfOrder && (!t.late || priority(feeds[1][i]) !== 1),
      )
    );
  return s.score >= 90 && s.tickets.every((t) => !t.late);
}
export const ranks = ["誤検知", "P1", "P2", "P3"] as const;
export const reasons = [
  "変更申請と対象・時間が一致",
  "別の監視点では正常、実被害なし",
  "全体停止または情報の誤配信",
  "一部の利用者に影響、代替手段あり",
  "冗長性が低下、業務は継続",
];
export type Alert = {
  org: number;
  at: number;
  level: string;
  title: string;
  signal: string;
  proof: string;
  reason: number;
  effect: string;
};
function row(
  org: number,
  at: number,
  level: string,
  title: string,
  signal: string,
  proof: string,
  reason: number,
  effect: string,
): Alert {
  return { org, at, level, title, signal, proof, reason, effect };
}
export const feeds: Alert[][] = [
  [
    row(
      7,
      0,
      "HIGH",
      "大量のファイル読み出し",
      "share → jobs / 46GB / job=G8",
      "CHG-812 承認済み。G8 の全量検証。送信先と時間帯が一致。",
      0,
      "バックアップ検証を不要に中断",
    ),
    row(
      0,
      0,
      "WARN",
      "台帳への書き込み再試行",
      "orders → postgres / COMMIT retry=4",
      "全窓口の決済完了が0件。未照合の入金が継続している。",
      2,
      "再送が滞留し全支店で手動照合が必要",
    ),
    row(
      3,
      0,
      "HIGH",
      "配送伝票の発行遅延",
      "tracking → resolver / timeout=32%",
      "西倉庫のみ名前解決に失敗。紙伝票へ切り替え済み。",
      3,
      "西倉庫の当日便が遅延",
    ),
    row(
      6,
      0,
      "WARN",
      "履修サイト応答なし",
      "probe=A / HTTP timeout",
      "別拠点の監視と実際の登録は正常。監視端末Aだけが切断。",
      1,
      "教務担当者が不要な切り分けに拘束",
    ),
    row(
      5,
      25,
      "INFO",
      "集計ノードの片系停止",
      "jobs / replica B offline",
      "A系で全計測値を受信。待機系Bだけが停止。",
      4,
      "次の保守枠まで予備系なし",
    ),
    row(
      1,
      55,
      "WARN",
      "会員ページの応答再利用",
      "https cache=HIT / session mismatch",
      "別の購入者の明細が表示されたことをサポートが確認。",
      2,
      "誤配信の対象が追加の会員に拡大",
    ),
  ],
  [
    row(
      4,
      0,
      "WARN",
      "予約権限の照合失敗",
      "identity / role sync stalled",
      "全診療科で受付停止。紙の受付票も発行できない。",
      2,
      "全科で診療開始が遅延",
    ),
    row(
      2,
      0,
      "HIGH",
      "配布物の一斉変更",
      "jobs / revision=R12",
      "変更票CHG-59と署名済み配布物R12の時間・対象が一致。",
      0,
      "正規更新の配布を中断",
    ),
    row(
      7,
      0,
      "WARN",
      "保管領域の冗長性低下",
      "share / mirror=lag",
      "副系のみ同期遅延。主系の書込と読出しは全件成功。",
      4,
      "世代復元の余裕が減少",
    ),
    row(
      0,
      0,
      "HIGH",
      "決済APIの停止通知",
      "probe=old / requests=0",
      "旧監視点が廃止済み。新監視点の試験決済と入金は正常。",
      1,
      "不要な決済保留が発生",
    ),
    row(
      3,
      20,
      "HIGH",
      "配送ラベルの宛先不一致",
      "label / hub=E / mismatch",
      "東拠点の1ラインで印字不能。予備プリンタで処理継続。",
      3,
      "東拠点で積み残しが発生",
    ),
    row(
      5,
      45,
      "WARN",
      "指示ファイルの転送停止",
      "bridge → jobs / queued=93",
      "全ライン停止。代替の指示経路も使用不能。",
      2,
      "製造計画の再編が必要",
    ),
  ],
  [
    row(
      6,
      0,
      "HIGH",
      "異動者の認証エラー",
      "directory → identity / denied",
      "1学部の夜間登録だけが停止。窓口で代理登録可能。",
      3,
      "特定学部の締切を延長",
    ),
    row(
      1,
      0,
      "HIGH",
      "会員データの一括転送",
      "orders / export=E72",
      "承認票CHG-72の会計照合。転送先・対象・実行時間が一致。",
      0,
      "締め処理を中断",
    ),
    row(
      2,
      0,
      "WARN",
      "配布設定の差分",
      "jobs → share / extra=internal.conf",
      "全利用者向け配布物に社内設定が混入。配布を継続中。",
      2,
      "回収対象が全拠点に拡大",
    ),
    row(
      4,
      0,
      "INFO",
      "予約DBの待機系警報",
      "postgres standby / disk full",
      "待機系が同期停止。主系で全予約が完了。",
      4,
      "次回障害時の代替経路を喪失",
    ),
    row(
      0,
      15,
      "HIGH",
      "決済件数の急落",
      "collector / events=0",
      "監視集計の時差。窓口・照合先とも全件一致。",
      1,
      "不要な入金調査が発生",
    ),
    row(
      7,
      40,
      "HIGH",
      "保管データ検証失敗",
      "share / verify failed",
      "全顧客で復元処理を停止。代替世代も未検証。",
      2,
      "復元待ちの案件が全社に拡大",
    ),
  ],
  [
    row(
      3,
      0,
      "HIGH",
      "配送ラベルの照会遅延",
      "resolver / zone mismatch",
      "西倉庫だけで宛先照会に失敗。紙伝票を使用中。",
      3,
      "出荷便の積み残し",
    ),
    row(
      7,
      0,
      "HIGH",
      "早朝の大量転送",
      "share / batch archive",
      "CHG-66 に一致する承認済みの保管処理。",
      0,
      "保管作業の中断",
    ),
    row(
      2,
      0,
      "WARN",
      "配布物の世代差分",
      "jobs / release drift",
      "全提携先へ承認外の設定を配信中。公開を停止する必要あり。",
      2,
      "誤設定が次の配送区域に拡大",
    ),
    row(
      0,
      0,
      "HIGH",
      "決済数の欠落",
      "collector / missing samples",
      "旧監視点だけが欠測。入金照合と別監視点は正常。",
      1,
      "窓口で不要な照合",
    ),
    row(
      1,
      12,
      "WARN",
      "注文の発送枠が空欄",
      "orders / no slots",
      "一部の注文画面で配送枠を取得できない。電話受付あり。",
      3,
      "注文の失効",
    ),
    row(
      4,
      20,
      "INFO",
      "予約待機系の容量警報",
      "postgres / standby full",
      "予約主系の全件処理は正常。待機系だけが同期停止。",
      4,
      "予備系の喪失",
    ),
  ],
];
export const incidentOrder = [2, 0, 4];
export type Manual = {
  saved: number;
  identified?: number;
  isolation?: number;
  repair?: number;
  verified?: number;
  prevention?: number;
  relapses: number;
  archive?: string;
  reconciled?: number;
  holds?: [number, number][];
};
export type Ticket = {
  manual?: Manual;
  read?: number;
  trace?: { failed: number; blocked: number; at: number; valid: boolean };
  contained?: number;
  delayed?: number;
  interrupted?: number;
  missedAt?: number;
  rank?: number;
  reason?: number;
  until?: number;
  closed?: number;
  misses: number;
  outOfOrder?: boolean;
  late?: boolean;
};
export type Shift = {
  pins?: Record<number, { row: number; at: number }>;
  linked?: number;
  training?: boolean;
  index: number;
  start: number;
  elapsed: number;
  offset: number;
  tickets: Ticket[];
  log: string[];
  score?: number;
};
export type ShiftAction = {
  terminal?: string;
  training?: boolean;
  op:
    | "terminal"
    | "begin"
    | "inspect"
    | "decide"
    | "skip"
    | "review"
    | "contain"
    | "trace";
  failed?: number;
  blocked?: number;
  index: number;
  rank?: number;
  reason?: number;
  version: number;
};
export function priority(a: Alert) {
  return Math.max(0, a.reason - 1);
}
export function deadline(a: Alert) {
  return a.at + [240, 90, 150, 210][priority(a)];
}
export function clock(t: number) {
  return (
    String(Math.floor(t / 60)).padStart(2, "0") +
    ":" +
    String(t % 60).padStart(2, "0")
  );
}
export const ticketId = (i: number) => "A-" + (101 + i);
export function note(s: Shift, t: number, message: string) {
  s.log.unshift(clock(t) + "　" + message);
  s.log.length = Math.min(s.log.length, 60);
}
export function advanceShift(source: Shift, now: number) {
  if (source.score !== undefined) return source;
  const s = structuredClone(source),
    feed = feeds[s.index];
  const end = Math.max(
    s.elapsed,
    Math.floor((now - s.start) / (s.training ? 4000 : 1000)) + s.offset,
  );
  const events = feed.flatMap((a, i) => [
    a.at,
    deadline(a),
    s.tickets[i].until ?? Infinity,
    (s.tickets[i].manual?.repair ?? Infinity) + 66,
  ]);
  for (const at of [...new Set(events)]
    .filter((t) => t > s.elapsed && t <= end)
    .sort((a, b) => a - b)) {
    feed.forEach((a, i) => {
      const ticket = s.tickets[i],
        id = ticketId(i);
      if (a.at === at) note(s, at, id + " 受信 • " + a.title);
      if (ticket.closed !== undefined) return;
      const m = ticket.manual;
      if (
        m?.repair !== undefined &&
        m.repair + 66 === at &&
        m.prevention === undefined
      ) {
        (m.holds ??= []).push([m.isolation ?? at, at]);
        delete m.reconciled;
        delete m.repair;
        delete m.verified;
        delete m.isolation;
        m.relapses++;
        ticket.misses++;
        note(s, at, id + " 再発 • 予防策未適用。再隔離が必要");
      }
      if (ticket.until === at) {
        delete ticket.until;
        if (ticket.rank === priority(a) && ticket.reason === a.reason) {
          ticket.closed = at;
          note(
            s,
            at,
            id + (ticket.rank === 0 ? " 誤検知を確認" : " 復旧確認済み"),
          );
        } else {
          ticket.misses++;
          if (ticket.rank === 0 && priority(a)) ticket.missedAt ??= at;
          note(
            s,
            at,
            id +
              " 再調査 • " +
              (ticket.rank === priority(a)
                ? "判定根拠が記録と不一致"
                : ticket.rank === 0
                  ? "再通報を受信。実被害あり"
                  : !priority(a)
                    ? a.effect
                    : "影響範囲と優先度が不一致"),
          );
        }
      }
      if (deadline(a) === at && ticket.closed === undefined) {
        ticket.late = true;
        note(
          s,
          at,
          id +
            " 期限超過 • " +
            (priority(a) ? a.effect : "未判定のまま引き継ぎが必要"),
        );
      }
    });
    if (finishShift(s, at)) return s;
  }
  s.elapsed = end;
  return s;
}
export function finishShift(s: Shift, at: number) {
  if (!s.tickets.every((t) => t.closed !== undefined)) return false;
  s.elapsed = at;
  s.score = Math.max(
    0,
    100 -
      s.tickets.reduce((sum, t, i) => sum + penalty(feeds[s.index][i], t), 0),
  );
  note(s, at, "全件対応完了 • " + s.score + "点");
  return true;
}
export function penalty(a: Alert, t: Ticket) {
  return (
    (t.late ? [3, 15, 8, 4][priority(a)] : 0) +
    t.misses * 5 +
    (t.outOfOrder ? 6 : 0)
  );
}
export function updateShift(
  old: Shift | undefined,
  cmd: ShiftAction,
  now: number,
) {
  const i = cmd.index;
  if (cmd.op === "begin") {
    if (!feeds[i]) throw Error();
    return advanceShift(
      {
        index: i,
        training: i === 3 ? true : cmd.training,
        start: now,
        elapsed: -1,
        offset: 0,
        tickets: feeds[i].map(() => ({ misses: 0 })),
        log: [],
      },
      now,
    );
  }
  if (!old || old.score !== undefined) throw Error();
  const s = advanceShift(old, now);
  if (s.score !== undefined) return s;
  if (cmd.op === "terminal" || cmd.op === "review" || cmd.op === "trace")
    throw Error();
  if (cmd.op === "skip") {
    s.offset += 15;
    return advanceShift(s, now);
  }
  const feed = feeds[s.index],
    a = feed[i],
    t = s.tickets[i];
  if (!a || s.elapsed < a.at || t.closed !== undefined || t.until !== undefined)
    throw Error();
  if (t.manual?.identified !== undefined) throw Error();
  if (
    s.index === 3 &&
    cmd.op === "decide" &&
    (s.linked === undefined || incidentOrder.includes(i))
  )
    throw Error();
  if (cmd.op === "contain") {
    if (t.contained !== undefined) throw Error();
    t.contained = s.elapsed;
    note(s, s.elapsed, ticketId(i) + " 受付を45秒隔離 • 新規処理を保留");
  } else if (cmd.op === "inspect") {
    if (t.read !== undefined) throw Error();
    t.read = s.elapsed;
    note(s, s.elapsed, ticketId(i) + " 照合記録を取得");
  } else {
    const { rank, reason } = cmd;
    if (t.read === undefined || rank === undefined || reason === undefined)
      throw Error();
    if (
      rank !== 0 &&
      s.tickets.some((x) => x.until !== undefined && x.rank !== 0)
    )
      throw Error();
    if (rank !== 0 && !priority(a)) t.interrupted ??= s.elapsed;
    t.rank = rank;
    t.reason = reason;
    t.until = s.elapsed + (rank === 0 ? 10 : 20);
    prioritize(s, i, rank);
    note(
      s,
      s.elapsed,
      ticketId(i) + " " + ranks[rank] + " • " + reasons[reason],
    );
  }
  return s;
}
export function prioritize(s: Shift, i: number, rank: number) {
  const feed = feeds[s.index],
    a = feed[i],
    t = s.tickets[i];
  if (
    rank !== 0 &&
    priority(a) !== 1 &&
    feed.some(
      (other, j) =>
        priority(other) === 1 &&
        other.at <= s.elapsed &&
        s.tickets[j].manual?.isolation === undefined &&
        s.tickets[j].closed === undefined,
    )
  ) {
    t.outOfOrder = true;
    feed.forEach((other, j) => {
      const waiting = s.tickets[j];
      if (
        priority(other) === 1 &&
        other.at <= s.elapsed &&
        waiting.manual?.isolation === undefined &&
        waiting.closed === undefined &&
        waiting.delayed === undefined
      ) {
        waiting.delayed = s.elapsed;
        note(s, s.elapsed, ticketId(j) + " 対応班不足 • 待機列が増加");
      }
    });
  }
}
