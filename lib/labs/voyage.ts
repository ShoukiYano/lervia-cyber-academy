import type { Scenario } from "./dispatch";
import type { Session } from "./model";

export const voyage: Scenario[] = [
  {
    id: 20,
    title: "第1章　晴れ続ける岬",
    story:
      "濃霧の中、岬の観測板だけが快晴を示す。灯台守の凪から届いた写真には白い海しか写っていない。次の配信までに、観測値がどこで変わったかを突き止めよう。",
    roles: ["岬の観測板", "校正台帳", "観測端末"],
    pages: [
      "視程 12 km ・ 配信元 B7",
      "本番系列は青、訓練系列は白",
      "現地計測 80 m",
    ],
    trace: "B7",
    clues: [
      "端末メモリ B7｜白の訓練値 12 km を本番枠へ転送。直前の青は 80 m",
      "校正票 B7｜青 80 m が承認済み。白は展示専用",
      "配信履歴｜B7 切替直後から 12 km が継続",
      "気温計の表示色は調整中",
      "昨日の気温計は点検済み",
      "写真の転送は完了",
    ],
    ledger: ["lynis", "wazuh", "autopsy"],
    identity: "端末の交代時刻は当番表と一致。",
    response: [
      "全観測局の配信を止める",
      "白の転送を外し青の承認値に戻す",
      "観測板に霧の写真を貼る",
    ],
    focused: 1,
    broad: 0,
    result: [
      "全局からの更新が途絶えた",
      "青の 80 m が届き白は展示に戻った",
      "次の更新で快晴の表示に戻った",
    ],
    call: "凪が白の展示試験を終えたあと、転送表示だけが残っていた。",
    protect: "岬に確認中の帯を出す",
    delay: "島の案内所が快晴の案内を印刷してしまった。",
    ending: "凪は霧の表示を確認。次は B7 を受け取った中継所を調べよう。",
    assist: "凪と青の経路を再設定",
    update: ["案内所が快晴の案内を準備中。", "案内所は印刷を保留した。"],
  },
  {
    id: 21,
    title: "第2章　二重の潮報",
    story:
      "岬の記録が届いた北島の中継所で、同じ観測番号に二通の潮報が発行された。係員の律は片方だけに古い展示ロゴを見つけた。どの便を残せばいいだろう。",
    roles: ["潮報の受信箱", "受領台帳", "中継キュー"],
    pages: ["同一番号が2件", "正規便の印は波形", "予備便の処理中"],
    trace: "T12",
    clues: [
      "キュー T12｜展示便が正規便のあとに再送される",
      "受領票 T12｜波印の正規便と展示便。両方の親番号は B7",
      "受信記録 T12｜正規便の3秒後に展示便が到着",
      "プリンタは待機中",
      "昨日の紙代を精算",
      "時刻配信は正常",
    ],
    ledger: ["wazuh", "gobuster", "lynis"],
    identity: "係員のログインは勤務時間内。",
    response: [
      "一覧の末尾を非表示にする",
      "島全体の受信を停止",
      "展示便だけ再送を解除",
      "B7 の転送記録で展示便を識別し受領票を再発行",
    ],
    focused: 2,
    broad: 1,
    result: [
      "見えない展示便が下流へ再送された",
      "正規便も未着になった",
      "展示便の再送は停止。旧受領票は残存",
      "正規便だけを記載した訂正票 T12 を発行",
    ],
    call: "律によると波印の紙だけが配信用。展示ロゴは再送対象外。",
    protect: "重複分を別箱に移す",
    delay: "二通とも掲示係に渡った。",
    ending: "重複の発生源を切り分けた。掲示局の受領票も確認しよう。",
    assist: "律と展示便の再送を解除",
    update: ["掲示係が二通を取りに来た。", "律が展示便を別箱で預かった。"],
  },
  {
    id: 22,
    title: "第3章　消えた訂正欄",
    story:
      "南島では掲示局の係員が潮報の訂正を出せない。引き継ぎの直後、閲覧用と編集用の名札が入れ替わったらしい。どの権限が必要かを調べよう。",
    roles: ["掲示局", "役割台帳", "窓口端末"],
    pages: ["潮報 T12 ・ 訂正欄なし", "編集は当直だけ", "当直席の名札は閲覧"],
    trace: "K9",
    clues: [
      "窓口 K9｜当直席に閲覧用の名札が残る。対象票は T12",
      "役割票 K9｜当直だけ訂正可。一般席は閲覧限定",
      "掲示ログ K9｜当直の訂正は拒否、閲覧は成功",
      "案内板の背景更新済み",
      "休暇申請は承認済み",
      "写真の閲覧は成功",
    ],
    ledger: ["lynis", "wazuh", "burpsuite"],
    identity: "本人確認は成功。割り当ては閲覧。",
    response: [
      "当直席だけ編集役に戻す",
      "全員に編集役を配る",
      "全席を閉鎖",
      "T12 の受領票と突合し当直限定で訂正を承認",
    ],
    focused: 0,
    broad: 2,
    result: [
      "当直席が復旧。対象票の照合は手作業へ",
      "一般席からも訂正され版が再び混在",
      "通常の閲覧まで停止",
      "当直の訂正だけを承認。K9 に照合記録が残った",
    ],
    call: "掲示係の澪は交代時に閲覧席の名札で着席していた。",
    protect: "当直の訂正を紙で預かる",
    delay: "訂正を待てず旧版が掲示された。",
    ending: "当直が編集に復帰し、夜の展示館へ新しい版を送った。",
    assist: "澪と当直席の役割を確認して復旧",
    update: ["旧版の掲示時刻が迫る。", "澪は紙の訂正を掲示係に伝えた。"],
  },
  {
    id: 23,
    title: "終章　灯台の夜明け",
    story:
      "群島の一日を映す灯台展示館。開館前のスクリーンに、霧と快晴が交互に現れる。凪たちの記録から本番と展示の混線をたどり、島民へ最終報告を届けよう。",
    roles: ["展示スクリーン", "公開台帳", "上映端末"],
    pages: ["2版を交互に上映", "当直承認版のみ公開可", "展示用キャッシュあり"],
    trace: "L4",
    clues: [
      "上映端末 L4｜古い展示版と当直版の二つを巡回",
      "公開票 L4｜K9 の当直承認版のみ有効。展示版は期限外",
      "配信 L4｜古い表示は上映端末内だけで発生",
      "音声の試聴は完了",
      "入館券は定刻発行",
      "字幕配信は正常",
    ],
    ledger: ["wazuh", "lynis", "autopsy"],
    identity: "上映担当は当日分の承認済み。",
    response: [
      "上映をすべて中止",
      "期限外の展示版だけを巡回から外す",
      "一枚目の写真だけを差し替える",
      "全島の記録をつなぎ訂正の経緯と承認版を公開",
    ],
    focused: 1,
    broad: 0,
    result: [
      "展示館は終日閉館",
      "当直版だけが上映された",
      "一巡後に古い展示版が再登場",
      "承認版と訂正の経緯が全島の画面に届いた",
    ],
    call: "凪が上映順を読み上げた。二枚目は昨日の展示版だ。",
    protect: "上映中の資料に確認中と表示",
    delay: "最初の来館者には旧版が伝わった。",
    ending: "展示館に霧の風景が戻った。",
    assist: "凪と上映リストを整理",
    update: [
      "来館者が旧版の写真を撮り始めた。",
      "来館者は訂正案内を待っている。",
    ],
  },
];

export type Leg = {
  room: number;
  title: string;
  decision: string;
  ending: string;
  fixed: boolean;
  linked: boolean;
  protected: boolean;
  records: { id: string; body: string; tool: string }[];
};

export function handover(
  parent: Session | undefined,
  owner: string,
  id: number,
) {
  if (
    !parent ||
    parent.owner !== owner ||
    parent.room !== id - 1 ||
    parent.done !== 4 ||
    !parent.dispatch?.ending ||
    !parent.investigation
  )
    return;
  const prior = parent.trail ?? [],
    f = voyage.find((v) => v.id === parent.room),
    d = parent.dispatch;
  if (
    !f ||
    prior.length !== id - 21 ||
    prior.some((a, i) => a.room !== 20 + i) ||
    d.decision === undefined
  )
    return;
  const leg: Leg = {
    room: parent.room,
    title: f.title,
    decision: f.response[d.decision] + (d.assisted ? " → " + f.assist : ""),
    ending: parent.dispatch.ending,
    fixed: !!d.assisted || d.decision === f.focused || d.decision === 3,
    linked: d.decision === 3,
    protected: d.protected,
    records: parent.investigation.evidence.map((x, i) => ({
      id: x.id,
      body: x.body,
      tool: parent.investigation!.sources?.[i] ?? "",
    })),
  };
  return [...prior, leg];
}

export function briefing(s: Session) {
  const t = s.trail,
    last = t?.at(-1);
  if (!t || !last) return;
  const keys = ["E01", "E02", "E03"];
  const required = s.room === 23 ? t : [last];
  const missing = required.flatMap((l) => [
    ...(!l.fixed ? [l.title + "の原因未解消"] : []),
    ...(!l.records.some((r) => r.id === keys[l.room - 20])
      ? [l.title + "の " + keys[l.room - 20] + " 未保全"]
      : []),
  ]);
  const impact = last.fixed
    ? [
        "青の実測値が中継所に到着。",
        "再送が止まり、掲示係が訂正処理に着手。",
        "当直が公開版を送信済み。",
      ][s.room - 21]
    : [
        "岬の値は未確定。中継所は手動受領に切り替えた。",
        "正規便を確定できず、掲示係は紙の控えで作業中。",
        "当直の版は未確定。展示館は前日の控えを使用中。",
      ][s.room - 21];
  const ready =
    !missing.length && s.investigation?.evidence.some((e) => e.id === "E02");
  return {
    impact:
      impact +
      (last.protected
        ? " 前章の暫定措置により問い合わせは少ない。"
        : " 前章の案内について確認依頼が届いた。"),
    hint: missing.length
      ? "連携不可 ・ " + missing.join("、")
      : ready
        ? "照合完了 ・ 連携対応を選択できます。"
        : "過去の記録あり ・ この章の台帳 E02 を保全すると連携できます。",
    ready,
  };
}
export const epilogues: Record<string, string> = {
  閉ざされた灯台: "上映を止め、訂正内容は翌日の説明会に持ち越された。",
  巡る幻影: "上映元に旧版が残り、来館者は二つの空を目にした。",
  島ごとの空:
    "展示館は復旧したが、前の島に未解決の原因が残った。引き継ぎをたどり、各島の対応を再検討しよう。",
  霧の向こう:
    "各島は復旧。全島の訂正経緯は未公開のため、後日の聞き取りが必要になった。各章の一時記録、受領票、通信記録を順に照合しよう。",
  つながる灯り:
    "全島の訂正経緯を公開した。再照合を省くには、全章で記録保全と業務継続を両立し、第2章以降で連携対応を選ぼう。",
  群島の夜明け:
    "岬の転送記録、中継の受領票、掲示局の通信が一本につながった。凪たちは再照合なしで、霧の朝の真相を全島に説明できた。",
};
export function finale(s: Session, local: string) {
  if (s.room !== 23) return local;
  if (local === "全体停止") return "閉ざされた灯台";
  if (local === "再発") return "巡る幻影";
  if (s.trail?.some((l) => !l.fixed)) return "島ごとの空";
  if (s.dispatch?.decision !== 3) return "霧の向こう";
  return local === "両立" &&
    s.trail?.length === 3 &&
    s.trail.every((l) => l.ending === "両立" && (l.room === 20 || l.linked))
    ? "群島の夜明け"
    : "つながる灯り";
}
