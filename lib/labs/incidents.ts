import {
  definition,
  type Task,
  type Room,
  type CaseNode,
  type Observation,
} from "./model";
type Probe = [question: string, answer: string, row: number, why: string];
import { fieldCases } from "./field-cases";
import { fieldFor, requiredTool } from "./field";
export type CaseFile = {
  id: number;
  title: string;
  story: string;
  level: string;
  machines: [host: string, role: string, ip: string, skew: number][];
  pages: [heading: string, body: string][];
  records: [number, string, string, string][];
  probes: Probe[];
  choices: string[];
  decision: string;
  summary: string;
  verification: [number, string, string, string];
  verify: Probe;
};
const files: CaseFile[] = [
  {
    id: 11,
    title: "二重請求の夜",
    level: "Normal",
    story:
      "21時、夜市の決済担当・澪から緊急連絡。購入通知が2通届いた客が返金を求めている。請求と通知を区別し、返金を指示する前に事実を確かめよう。",
    machines: [
      ["market", "注文受付", "192.0.2.41", 0],
      ["relay", "配送ゲートウェイ", "198.51.100.18", 0],
      ["ledger", "決済台帳", "203.0.113.32", 0],
    ],
    pages: [
      [
        "夜市ストア ／ 問い合わせ #416",
        "20:58に星図を1つ購入。注文番号は O-742、金額は2,400円です。購入完了メールが2通来ました。隣の注文は別のお客様です。",
      ],
      [
        "通知運用ノート ／ REL-8",
        "通知の受領確認を3秒待ち、応答がなければ同じ通知IDで再送します。配送処理と決済処理は別です。",
      ],
      [
        "売上管理 ／ 確定条件",
        "売上として計上するのは CAPTURED の行だけです。件数は決済IDごとに集計します。照会結果は売上に含めません。",
      ],
    ],
    records: [
      [0, "20:58:00", "R-815", "POST /order O-741 201 ¥2400"],
      [0, "20:58:02", "R-816", "POST /order O-742 201 ¥2400"],
      [2, "20:58:03", "R-815", "CAPTURED P-303 ¥2400"],
      [
        1,
        "20:58:03",
        "R-816",
        "192.0.2.41 → 203.0.113.32 TCP/443 payment 620 B",
      ],
      [2, "20:58:04", "R-816", "CAPTURED P-304 ¥2400"],
      [
        1,
        "20:58:05",
        "R-816",
        "198.51.100.18 → mail TCP/443 notice M-80 SENT 930 B",
      ],
      [1, "20:58:08", "R-816", "notice M-80 ACK_TIMEOUT after 3000 ms"],
      [
        1,
        "20:58:09",
        "R-816",
        "198.51.100.18 → mail TCP/443 notice M-80 RETRY 930 B",
      ],
      [0, "20:58:10", "R-816", "GET /receipt O-742 200"],
      [2, "20:58:11", "R-816", "LOOKUP P-304 200"],
      [2, "20:58:13", "R-817", "CAPTURED P-305 ¥1300"],
      [1, "20:58:15", "R-817", "notice M-81 SENT 750 B"],
    ],
    probes: [
      [
        "market の注文受付ログから、問い合わせに該当する POST 行を選び、追跡IDを答えてください。",
        "R-816",
        1,
        "O-742 と R-816 がつながりました。金額が同じ隣の注文は除外できます。",
      ],
      [
        "relay の通信ログで、該当IDの再送を招いたタイムアウト行を選んでください。待機時間は何ミリ秒ですか？",
        "3000",
        6,
        "応答待ちが切れたのは通知です。再送だけでは決済が2件とは言えません。",
      ],
      [
        "ledger の該当する売上確定行を選び、実際に確定した決済IDを答えてください。",
        "P-304",
        4,
        "同じ追跡IDの確定は1件で、もう1件は照会です。",
      ],
    ],
    choices: [
      "全注文を返金する",
      "売上は維持し、通知IDで重複配送を抑止する",
      "通知と決済を両方再実行する",
    ],
    decision: "売上は維持し、通知IDで重複配送を抑止する",
    summary:
      "決済は1件。応答遅延で通知だけが再送されました。澪は利用者に明細を説明し、通知の重複防止を導入しました。",
    verification: [
      1,
      "21:12:00",
      "R-816",
      "M-80 replay test • DUPLICATE_SKIPPED • delivered=0",
    ],
    verify: [
      "対応後に追加された relay のテスト結果を選び、新たな配信件数を答えてください。",
      "0",
      12,
      "同じ通知IDで再実行しても配信は増えていません。",
    ],
  },
  {
    id: 12,
    title: "午前二時の転送",
    level: "Hard",
    story:
      "海洋研究所の当直・凪から、大量の送信を検出したと連絡が来た。定期バックアップと同じ時間帯だ。許可された転送を止めず、想定外の通信が成立したかを判定しよう。",
    machines: [
      ["buoy", "観測データ収集", "192.0.2.66", 0],
      ["gate", "境界ルーター", "198.51.100.12", 0],
      ["vault", "保管庫", "203.0.113.56", 0],
    ],
    pages: [
      [
        "潮汐観測 ／ 当直日誌",
        "02:00〜02:10 の定時収集では wave.csv を保管します。今夜の監視通知は試験用の preview.zip も検出しました。両方の成否を確認してください。",
      ],
      [
        "通信監視 ／ 集計条件",
        "アラートは送信要求量で判定します。req は要求量、tx は実際の転送量です。DENY の行は通信が拒否されたことを表します。",
      ],
      [
        "保管計画 ／ 承認簿",
        "今夜の承認先は 203.0.113.56 のみ。ジョブ BK-27、ファイル wave.csv、予定容量 480 MiB。前日の予備宛先 203.0.113.77 は廃止済みです。",
      ],
    ],
    records: [
      [0, "01:59:55", "ST-06", "health check OK"],
      [0, "02:00:00", "BK-27", "wave.csv scheduled 480 MiB"],
      [
        1,
        "02:00:01",
        "BK-27",
        "192.0.2.66 → 203.0.113.56 TCP/443 ALLOW req=480 tx=480 MiB",
      ],
      [
        0,
        "02:00:03",
        "QA-19",
        "preview.zip test profile=legacy scheduled 910 MiB",
      ],
      [
        1,
        "02:00:04",
        "QA-19",
        "192.0.2.66 → 203.0.113.77 TCP/443 DENY req=910 tx=0 MiB",
      ],
      [0, "02:00:06", "QA-19", "job suspended / retry pending"],
      [
        1,
        "02:00:09",
        "ST-06",
        "192.0.2.66 → 203.0.113.56 TCP/443 ALLOW health tx=96 B",
      ],
      [2, "02:00:11", "ST-06", "HEALTH 200"],
      [2, "02:01:30", "BK-27", "COMMIT wave.csv size=480 MiB object=WX-81"],
      [2, "02:01:31", "BK-27", "CHECKSUM verified WX-81"],
      [0, "02:01:34", "BK-27", "complete"],
      [1, "02:02:04", "QA-19", "retry cancelled"],
    ],
    probes: [
      [
        "buoy で試験用ファイルの開始行を選び、そのジョブIDを答えてください。",
        "QA-19",
        3,
        "試験用プロファイル legacy から別のジョブが起動していました。",
      ],
      [
        "gate で試験ジョブの宛先と判定がある行を選び、承認簿にない宛先IPを答えてください。",
        "203.0.113.77",
        4,
        "試験ジョブは拒否され、転送量は0です。要求量を流出量として扱えません。",
      ],
      [
        "vault の定時ジョブの COMMIT 行を選び、保存されたファイル容量を MiB 単位の数値で答えてください。",
        "480",
        8,
        "承認されたジョブの保存容量は予定と一致し、照合も成功しました。",
      ],
    ],
    choices: [
      "定時ジョブを維持し、旧試験ジョブだけを停止する",
      "910 MiB の流出が確定したと報告する",
      "保管庫の保存済みデータを削除する",
    ],
    decision: "定時ジョブを維持し、旧試験ジョブだけを停止する",
    summary:
      "警報の原因は旧試験ジョブによる転送要求でした。凪は定時観測を続け、廃止された宛先へのジョブを停止しました。確認範囲外の流出については断定しません。",
    verification: [
      0,
      "02:09:10",
      "QA-19",
      "scheduler profile=legacy state=DISABLED retries=0",
    ],
    verify: [
      "buoy の対処後のスケジューラー行を選び、state の値を答えてください。",
      "DISABLED",
      12,
      "試験ジョブの再起動が抑止されました。",
    ],
  },
  {
    id: 13,
    title: "分かれた避難案内",
    level: "Expert",
    story:
      "防災訓練の開始直前、東西の表示板に異なる集合場所が出た。広報の灯から、どちらの拠点を再配信すべきか判断を求められた。時計にずれのある3台の記録を同じ時系列に戻そう。",
    machines: [
      ["dispatch", "広報配信元", "192.0.2.81", 0],
      ["east", "東拠点キャッシュ", "198.51.100.44", 120],
      ["west", "西拠点キャッシュ", "203.0.113.44", -60],
    ],
    pages: [
      [
        "訓練本部 ／ 公開承認票",
        "訓練番号 DR-9。午前9時の最新版は revision 42、集合先は「北ホール」です。配信完了の証拠を添付してください。",
      ],
      [
        "東拠点 ／ 表示板",
        "表示中の案内は「北ホール」。端末時計は基準より120秒進んでいます。応答の revision と時刻を照合してください。",
      ],
      [
        "西拠点 ／ 表示板",
        "表示中の案内は「南広場」。端末時計は基準より60秒遅れています。更新失敗時は直前の承認済み案内を表示します。",
      ],
    ],
    records: [
      [0, "08:55:00", "DR-8", "PUBLISH rev=41 南広場"],
      [1, "08:57:02", "DR-8", "APPLY rev=41"],
      [2, "08:54:03", "DR-8", "APPLY rev=41"],
      [0, "09:00:00", "DR-9", "PUBLISH rev=42 北ホール"],
      [0, "09:00:01", "DR-9", "192.0.2.81 → 198.51.100.44 TCP/443 push rev=42"],
      [0, "09:00:02", "DR-9", "192.0.2.81 → 203.0.113.44 TCP/443 push rev=42"],
      [1, "09:02:03", "DR-9", "HTTP 200 APPLY rev=42"],
      [2, "08:59:04", "DR-9", "HTTP 503 update failed • retained rev=41"],
      [1, "09:02:06", "DR-9", "GET /board 200 rev=42"],
      [2, "08:59:07", "DR-9", "GET /board 200 rev=41"],
      [0, "09:00:08", "OPS-2", "GET /health 200"],
      [2, "08:59:12", "OPS-2", "GET /health 200"],
    ],
    probes: [
      [
        "dispatch で今回の PUBLISH 行を選び、承認された版番号を答えてください。",
        "42",
        3,
        "配信元は版42を正式に公開しました。送信記録だけでは両拠点の反映までは分かりません。",
      ],
      [
        "west の更新失敗行を選び、基準時刻に直した失敗時刻を HH:MM:SS で答えてください。",
        "09:00:04",
        7,
        "西は1分遅れです。失敗は配信の後であり、直前の版41が残りました。",
      ],
      [
        "east の最新版 APPLY 行を選び、基準時刻に直した反映時刻を HH:MM:SS で答えてください。",
        "09:00:03",
        6,
        "東は2分進んでいます。西の更新失敗の1秒前に東は反映を完了しました。",
      ],
    ],
    choices: [
      "全拠点を版41へ戻す",
      "両方の応答が200なので完了にする",
      "西だけに承認済みの版42を再配信し表示内容を照合する",
    ],
    decision: "西だけに承認済みの版42を再配信し表示内容を照合する",
    summary:
      "東は更新済み、西は旧版のまま応答していました。灯は西へ再配信し、HTTPの成功と表示内容の一致を別々に確認しました。",
    verification: [
      2,
      "09:01:00",
      "DR-9",
      "APPLY rev=42 • GET /board 200 • 北ホール",
    ],
    verify: [
      "west に追加された復旧確認行を選び、現在の集合先を答えてください。",
      "北ホール",
      12,
      "東西で承認済みの版と表示内容が一致しました。",
    ],
  },
  ...fieldCases,
];
export const incident = (id: number) => files.find((f) => f.id === id);
export function observations(id: number, recovered: boolean): Observation[] {
  const f = incident(id)!;
  const rows = recovered ? [...f.records, f.verification] : f.records;
  return rows.map(([node, stamp, trace, body], i) => {
    const [host, , , skew] = f.machines[node];
    const time = new Date(Date.parse("2026-01-01T" + stamp + "Z") - skew * 1000)
      .toISOString()
      .slice(11, 19);
    return {
      id: "E" + String(i + 1).padStart(2, "0"),
      host,
      stamp,
      time,
      trace,
      body,
    };
  });
}
export function nodes(id: number): CaseNode[] {
  return incident(id)!.machines.map(([host, role, ip, skew], i) => ({
    host,
    role,
    ip,
    skew,
    running: !fieldFor(id) || i !== 2,
  }));
}
export function needed(id: number, index: number) {
  const f = incident(id);
  if (!f) return;
  return (
    { 2: f.probes[0], 4: f.probes[1], 5: f.probes[2], 7: f.verify } as Record<
      number,
      Probe
    >
  )[index];
}
export const storyRooms: Room[] = files.map((f) => {
  const pages = Object.fromEntries(
    f.machines.map(([host], i) => [host, f.pages[i].join("｜")]),
  );
  function make(
    title: string,
    question: string,
    type: Task["type"],
    answer: string,
    why: string,
    example: string,
    options: string[] = [],
  ): Task {
    return {
      title,
      question,
      type,
      answer,
      why,
      options,
      hints: [
        "調査デスクで各機器の記録を確認します。",
        example,
        "追跡IDを押すと他の機器で同じIDを検索できます。",
        type === "MULTIPLE_CHOICE"
          ? "想定どおりに動いた処理を残し、問題のある部分だけを変更します。"
          : why,
        type === "MULTIPLE_CHOICE"
          ? answer
          : answer.startsWith("site:")
            ? example
            : answer + "。" + why,
      ],
    };
  }
  function visit(i: number, title: string) {
    const host = f.machines[i][0];
    return make(
      title,
      host + ".lab.test を開き、担当者からの資料を読んでください。",
      "NO_ANSWER",
      "site:" + host,
      f.pages[i][1],
      "サイト一覧から " + host + ".lab.test を選択します。",
    );
  }
  function probe(title: string, [q, a, index, why]: Probe, step: number) {
    const row = observations(f.id, true)[index];
    const t = make(
      title,
      fieldFor(f.id)
        ? requiredTool(f.id, step) +
            " で記録を確認し、証拠を選択してください。" +
            q
        : q,
      /^\d+$/.test(a) ? "NUMBER" : "TEXT",
      a,
      why,
      row.host + " のログに絞ります。",
    );
    t.hints[2] = fieldFor(f.id)
      ? "ツールで観測を実行し、追跡ID " + row.trace + " を確認してください。"
      : "検索欄で " + row.trace + " を指定してください。";
    t.hints[3] =
      row.host + " の端末時刻 " + row.stamp + " の行を証拠として選びます。";
    return t;
  }
  return definition.parse({
    id: f.id,
    title: f.title,
    description: f.story,
    level: f.level,
    category: fieldFor(f.id) ? "ツール実践" : "事件調査",
    template: "Incident Investigation Server",
    minutes: f.id === 13 ? 90 : 60,
    xp: 60,
    published: true,
    files: { "brief.txt": f.story },
    pages,
    tasks: [
      make(
        "調査チームに参加",
        fieldFor(f.id)
          ? "操作用マシンとラボマシンを起動します。記録保全用の3台目は停止中です。必要なときに起動してください。"
          : "操作用マシンとラボマシンを起動してください。調査対象の3台も同時に接続されます。",
        "AUTO_CHECK",
        "connected",
        "調査デスクでサイトと通信記録を横断して調べられます。",
        "両方の起動ボタンを押してください。",
      ),
      visit(0, "最初の通報"),
      probe("発端を特定", f.probes[0], 2),
      visit(
        f.id === 11 ? 1 : 2,
        fieldFor(f.id)
          ? "保全用マシンを起動して資料を読む"
          : "別拠点の資料を読む",
      ),
      probe("通信の手がかり", f.probes[1], 4),
      probe("記録の裏付け", f.probes[2], 5),
      make(
        "対応方針を決定",
        "これまでに集めた証拠から、この場で取るべき対応を選んでください。",
        "MULTIPLE_CHOICE",
        f.decision,
        f.decision +
          (fieldFor(f.id)
            ? "。調査デスクで変更を適用し、再測定してください。"
            : "。対応後の記録が届きました。結果を検証しましょう。"),
        "証拠一覧で対象の違いと影響範囲を確認してください。",
        f.choices,
      ),
      probe("復旧を確認して報告", f.verify, 7),
    ],
  });
});
