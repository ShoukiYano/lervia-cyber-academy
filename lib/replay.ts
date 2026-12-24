// Fixed classroom observations. No target, credential or file inputs.
import { toolkit, lookup } from "./toolkit";
const lessons: Record<string, string[]> = {
  nmap: [
    "資産台帳の照合",
    "機器台帳を読み込み",
    "稼働報告と照合",
    "保守予定を確認",
    "台帳12件のうち報告11件。残る1件は保守予定と一致。",
    "inventory=12 | online=11 | maintenance=1",
  ],
  ffuf: [
    "Web応答の監視",
    "集計済みの応答記録を読み込み",
    "障害時間帯を抽出",
    "変更履歴を照合",
    "応答エラーは配信切り替えの2分間に集中。復旧後の再発なし。",
    "14:00–14:02 | status 503 × 8 | after=0",
  ],
  gobuster: [
    "公開資料の棚卸し",
    "公開承認簿を読み込み",
    "資料一覧と照合",
    "期限の過ぎた申請を集計",
    "公開資料のうち2件は承認期限切れ。文書管理者へ確認を依頼。",
    "published=24 | approved=22 | expired=2",
  ],
  hydra: [
    "認証アラートの調査",
    "認証監視の集計を読み込み",
    "失敗通知を時系列に整理",
    "保護機能の記録と照合",
    "連続失敗の後に利用制限が作動。観測期間中の認証成功は0件。",
    "02:12–02:15 | denied=18 | limited=1 | success=0",
  ],
  john: [
    "認証ポリシーの監査",
    "監査済みの集計表を読み込み",
    "規程の対象件数を照合",
    "是正状況を集計",
    "未対応は3件。担当部署へ認証ポリシーの再適用を依頼。",
    "accounts=40 | compliant=37 | pending=3",
  ],
};
export function isLesson(name: string) {
  return !!lookup(name);
}
export const replayOptions = [
  "--help",
  "--detail",
  "--speed",
  "--version",
  "--terms",
  "--sample",
  "--find",
  "--save",
  "--reset",
  "--mission",
];
export const replayNames = toolkit.map((t) => t.id);
export function replay(name: string, args: string[], report?: string) {
  const tool = lookup(name)!;
  const sample = report ?? tool.sample;
  const [title, ...data] =
    report !== undefined
      ? [
          tool.name + " ・ 仮想ラボ",
          "接続状態を確認",
          "機器の記録を読み込み",
          "時系列を照合",
          "ラボ観測結果",
          "観測記録を集計",
        ]
      : (lessons[name] ?? [
          tool.name,
          tool.scene,
          "教材記録を照合",
          tool.goal,
          tool.read,
          tool.sample,
        ]);
  const [a, b, c, summary, details] = data;
  const help = [
    name + " ・ " + title + "（架空の記録のみ）",
    name + " [--detail] [--speed 1|2|4]",
    "--detail  集計値を追加    --speed  再生倍率",
    "--version 教材版  --terms 用語  --mission 関連課題",
    "--sample 資料  --find 語句  --save 保存  --reset 保存解除",
    "Space  一時停止・再開    Ctrl+C  中断",
  ].join("\n");
  const show = (out: string) => ({ out, frames: [] as string[], speed: 1 });
  if (!args.length)
    return show(
      tool.name + " ・ " + tool.about + "\n" + tool.goal + "\n" + help,
    );
  if (
    args.length === 2 &&
    args[0] === "--find" &&
    args[1] &&
    !args[1].startsWith("-")
  )
    return show(
      sample
        .split("\n")
        .filter((s) => s.toLowerCase().includes(args[1].toLowerCase()))
        .join("\n") || "該当なし",
    );
  if (args.length === 1)
    switch (args[0]) {
      case "--version":
        return show("LERVIA 教材版 1.0 ・ " + tool.name);
      case "--terms":
        return show(tool.term + "\n" + tool.read);
      case "--sample":
        return show(sample);
      case "--mission":
        return show("/tools?tool=" + name);
      case "--save":
        return show("教材を ~/" + name + "-sample.txt に保存しました");
      case "--reset":
        return show("教材の保存を解除しました");
    }
  if (args.length === 1 && args[0] === "--help")
    return { out: help, frames: [], speed: 1 };
  let detail = false,
    speed = 0;
  for (let i = 0; i < args.length; i++) {
    if (args[i] === "--detail" && !detail) detail = true;
    else if (
      args[i] === "--speed" &&
      !speed &&
      ["1", "2", "4"].includes(args[i + 1])
    )
      speed = Number(args[++i]);
    else throw Error("教材用オプションだけ指定できます。\n" + help);
  }
  return {
    out:
      "[教材完了] " +
      summary +
      (detail || report !== undefined ? "\n" + sample : ""),
    frames: ["教材再生 ・ " + title, a, b, c, ...(detail ? [details] : [])],
    speed: speed || 1,
  };
}
