import type { Range } from "./range";

type Scenario = {
  name: string;
  dispatch: string;
  hold: string;
  consequence: string;
  waves: [number, string][];
};
export const stories: Scenario[] = [
  {
    name: "二重決済の境界",
    dispatch:
      "窓口から「入金の通知だけが来た」と連絡。台帳の書込停止後も決済の再送が続いている。",
    hold: "決済の新規受付を保留",
    consequence: "取引の手動照合が必要",
    waves: [
      [4, "再送が滞留し決済ワーカーが停止"],
      [2, "応答待ちが上限に達し決済画面が閉鎖"],
      [9, "再ログインが集中し本人確認窓口が停止"],
    ],
  },
  {
    name: "カートの向こうの別人",
    dispatch:
      "サポートが会員ページの取り違えを報告。古い応答が注文処理に残っている。",
    hold: "会員向け配信を一時停止",
    consequence: "購入者ごとの照会対応が必要",
    waves: [
      [4, "注文照合で会員不一致を検出し処理を保留"],
      [5, "未確定注文が増え在庫予約の更新が停止"],
      [3, "誤送信防止のため発送通知を停止"],
    ],
  },
  {
    name: "配布列に残った試験版",
    dispatch: "次の配布便に社内設定が混入。現場端末は順番に更新を取り込む。",
    hold: "更新配布を凍結",
    consequence: "配布先の全件点検が必要",
    waves: [
      [8, "共有ミラーの検査で設定差分を検出"],
      [7, "端末の更新処理が不整合で停止"],
      [12, "管理台帳への失敗報告が集中し集計停止"],
    ],
  },
  {
    name: "最終便の行き先",
    dispatch:
      "港の受付が住所照会に失敗。配送センターで積込記録の再送が始まった。",
    hold: "集荷依頼を紙台帳へ切替",
    consequence: "出荷済み荷物の追跡照合が必要",
    waves: [
      [2, "追跡ページの名前解決待ちが飽和"],
      [4, "仕分け待ちが増え荷札発行が停止"],
      [7, "現場の端末が再送上限に到達"],
    ],
  },
  {
    name: "午前の予約枠",
    dispatch: "受付から予約台帳が開けないとの連絡。権限確認の再試行が増加中。",
    hold: "予約受付を電話対応へ切替",
    consequence: "予約枠の手動突合が必要",
    waves: [
      [7, "窓口の受付処理がタイムアウト"],
      [5, "未確定枠が滞留し予約更新を停止"],
      [3, "変更通知の送信を保留"],
    ],
  },
  {
    name: "止まらない計測器",
    dispatch:
      "ラインは計測を継続中。指示経路の停止で端末の送信バッファが埋まり始めた。",
    hold: "計測を現地記録に切替",
    consequence: "製造記録の再検査が必要",
    waves: [
      [7, "製造端末の未送信領域が枯渇"],
      [11, "集計バッチが欠番待ちで停止"],
      [8, "再送用データが共有領域を圧迫"],
    ],
  },
  {
    name: "履修締切の朝",
    dispatch:
      "異動者の定期処理が認証に失敗。締切前の履修申請が待ち行列に積み上がる。",
    hold: "履修の新規申請を保留",
    consequence: "締切延長と履修者への案内が必要",
    waves: [
      [9, "認証再試行により照合処理が停止"],
      [7, "教務窓口の申請端末が応答不能"],
      [2, "学生向けポータルの受付を停止"],
    ],
  },
  {
    name: "最後の正常世代",
    dispatch:
      "保管庫の整合性が未確認。同期を続けると不完全な世代が別の保管先へ伝わる。",
    hold: "世代の自動同期を停止",
    consequence: "別拠点の全世代を再検証する必要あり",
    waves: [
      [11, "同期ジョブが未検証の世代を受理し停止"],
      [2, "復元依頼の受付を閉鎖"],
      [5, "世代台帳の不整合により更新を凍結"],
    ],
  },
];
export const reserve: [number, string][] = [
  [11, "代行バッチに照合が集中し予備処理が停止"],
  [8, "注文の一時保管が増え共有領域が満杯"],
  [3, "更新案内の代替配信が滞留し通知を停止"],
  [11, "荷札のローカル生成が上限に到達"],
  [8, "臨時予約台帳の同時編集上限に到達"],
  [4, "仮受付の計測記録でアプリの処理待ち領域が枯渇"],
  [11, "仮登録の一括処理が許容量を超過"],
  [4, "復元依頼の代行処理が上限に到達"],
];
export function chain(org: number, c: Cascade) {
  return c.diverted
    ? [reserve[org], ...stories[org].waves.slice(1)]
    : stories[org].waves;
}
export type Cascade = {
  soc?: {
    required: boolean;
    misses: number;
    identified?: number;
    evidence?: string[];
    stable?: number;
  };
  impactAt?: number[];
  fixedAt?: number;
  diverted?: boolean;
  offset: number;
  last: number;
  exposure: number;
  held: boolean;
  heldMs: number;
  fallback: boolean;
  breached: boolean;
  impact: number[];
  pending: number[];
  boot: Record<number, number>;
  records: string[];
  early?: boolean;
  finish?: { at: number; score: number; title: string; review: string };
};
export const deadlines = [30000, 75000, 135000];
export function begin(): Cascade {
  return {
    offset: 0,
    last: 0,
    exposure: 0,
    held: false,
    heldMs: 0,
    fallback: false,
    breached: false,
    impact: [],
    impactAt: [],
    pending: [],
    boot: {},
    records: [],
  };
}
export function stamp(ms: number) {
  return (
    String(Math.floor(ms / 60000)).padStart(2, "0") +
    ":" +
    String(Math.floor(ms / 1000) % 60).padStart(2, "0")
  );
}
export function recordEvent(r: Range, text: string, at = r.cascade?.last ?? 0) {
  const c = r.cascade!;
  const line = "T+" + stamp(at) + "  " + text;
  c.records = [line, ...c.records].slice(0, 36);
  r.log = [line, ...r.log].slice(0, 32);
}
export function nextWave(r: Range) {
  const c = r.cascade;
  if (!c || r.fixed || c.held || c.impact.length >= 3) return null;
  return deadlines[c.impact.length] + (c.diverted ? 20000 : 0) - c.exposure;
}
// Reconstruct only from the last saved decision and elapsed server time.
// A browser preview always operates on a copy, never on the signed state.
export function advance(org: number, r: Range, now: number, names: string[]) {
  const c = r.cascade;
  if (!c || c.finish) return;
  const until = Math.max(c.last, now - r.opened + c.offset);
  for (;;) {
    const due = nextWave(r);
    const waveAt = due === null ? Infinity : c.last + Math.max(0, due);
    const bootAt = Math.min(...Object.values(c.boot));
    const slaAt =
      c.held && !c.fallback && !c.breached
        ? c.last + Math.max(0, 120000 - c.heldMs)
        : Infinity;
    const at = Math.min(until, waveAt, bootAt, slaAt);
    if (due !== null) c.exposure += at - c.last;
    if (c.held && !c.fallback) c.heldMs += at - c.last;
    c.last = at;
    if (at === slaAt) {
      c.breached = true;
      recordEvent(r, "受付保留が累計120秒に到達。業務責任者から遅延通知の要請");
    }
    if (at === bootAt) {
      for (const [key, t] of Object.entries(c.boot)) {
        if (t !== at) continue;
        const node = Number(key);
        delete c.boot[node];
        r.off = r.off.filter((n) => n !== node);
        recordEvent(r, names[node] + " 起動完了");
      }
    }
    if (at === waveAt) {
      const [node, text] = chain(org, c)[c.impact.length];
      c.impact.push(node);
      c.impactAt?.push(at);
      c.pending.push(node);
      r.checked = false;
      recordEvent(r, names[node] + " • " + text);
    }
    if (at >= until && (nextWave(r) ?? Infinity) > 0) break;
  }
}
export function finish(org: number, r: Range) {
  const c = r.cascade!;
  const n = c.impact.length;
  const title = c.breached
    ? "復旧完了・受付期限超過"
    : c.fallback && !n
      ? "代替窓口で業務継続"
      : [
          "初動で封じ込め",
          "局所障害から復旧",
          "複数部門に影響",
          "全社対応へ移行",
        ][n];
  const review =
    (n === 0
      ? "二次障害なし"
      : n === 1
        ? "隣接サービスの再確認が必要"
        : stories[org].consequence) +
    (c.diverted ? "。迂回先の処理記録を確認" : "") +
    (c.early ? "。変更前の証跡を確保。" : "。起動前の証跡が不足。") +
    (c.breached
      ? "長時間保留のため遅延案内が必要です。"
      : c.fallback
        ? "代替窓口の受付票を引き継ぎます。"
        : "");
  c.finish = {
    at: c.last,
    score: Math.max(
      0,
      100 - n * 20 - (c.early ? 0 : 15) - (c.breached ? 15 : 0),
    ),
    title,
    review,
  };
  recordEvent(r, title + " • " + review);
}
