import { useState } from "react";
import { readStorageJson, writeStorageJson } from "../../lib/safe-storage";
const library =
  `作業ディレクトリ|Linux|相対パスを解決する基準です。|現在地 → 相対パス → 保存場所|ジョブの起動場所が変わると同名のファイルでも保存先が変わります。pwd で現在地を確認します。|Genesis
ドットファイル|Linux|名前がドットで始まるファイルです。|ls → 通常表示 / ls -a → 全件|設定ファイルの混入を確認します。非表示の属性にアクセス制御の効果はありません。|Phantom
権限|Linux|誰が読み書きできるかを定めます。|owner → group → other|r は読み取り、w は書き込み、x は実行を示します。共有範囲が変わったときに再確認します。|Shadow
DNS|Network|名前とアドレスの対応を調べます。|端末 → リゾルバ → 応答|サービス全体に接続できないときは名前解決と転送経路を切り分けます。|case9
TTL|Network|IPパケットの転送回数に上限を設けます。|送信 → 中継ごとに減少 → 宛先|経路を循環し続けることを防ぎます。DNSのキャッシュ時間にも同名の項目があります。|ctf7
HTTP 429|Web|一定時間の要求が多すぎる状態です。|要求 → 制限判定 → 待機|Retry-After は再試行までの秒数または時刻です。自動処理の負荷を抑えます。|ctf12
認証と認可|Web|本人を確認し、許された操作を確認します。|認証 → 認可 → 操作|ログイン済みでも他人の記録は読めません。キャッシュ取得時にも利用者の境界を維持します。|Mirage
イベント相関|SOC|別のシステムの記録を結びます。|時刻の統一 → 共通ID → 検証|利用者名だけに依存せず端末やセッション、承認記録も突き合わせます。|case10
証拠保全|Forensics|原本の状態と受け渡しの履歴を残します。|採取 → 原本保管 → 複製で調査|採取者、時刻、対象、保管先を記録し、解析作業の変更と元の事象を区別します。|ctf21
復元試験|Data|保存したデータから業務を再開できるか確認します。|保存 → 隔離復元 → 一致確認|復元にかかる時間と戻せる範囲を記録します。最後に検証済みの世代を維持します。|Archive`
    .split("\n")
    .map((v) => v.split("|"));
export default function Knowledge({
  user,
  launch,
}: {
  user: string;
  launch: (id: string) => void;
}) {
  const key = "v2:kb:" + user,
    [marks, M] = useState<string[]>(() => readStorageJson(key, [])),
    [query, Q] = useState(""),
    [star, S] = useState(false);
  function toggle(id: string) {
    const next = marks.includes(id)
      ? marks.filter((x) => x !== id)
      : [...marks, id];
    M(next);
    writeStorageJson(key, next);
  }
  const results = library.filter(
    (v) =>
      v.join(" ").toLowerCase().includes(query.toLowerCase()) &&
      (!star || marks.includes(v[0])),
  );
  return (
    <>
      <div className="vb">
        <input
          placeholder="記事全文を検索"
          value={query}
          onChange={(e) => Q(e.target.value)}
        />
        <button aria-pressed={star} onClick={() => S(!star)}>
          ★ お気に入り
        </button>
      </div>
      {!results.length && <p>記事がありません。</p>}
      {results.map(([title, category, summary, flow, text, id]) => (
        <details className="panel" key={id}>
          <summary>
            {marks.includes("done" + id) ? "✓ " : ""}
            {category}　/　{title}　{summary}
          </summary>
          <pre>{flow}</pre>
          <p>{text}</p>
          <div className="vb">
            <button onClick={() => toggle(title)}>
              {marks.includes(title) ? "★" : "☆"}
            </button>
            <button
              aria-pressed={marks.includes("done" + id)}
              onClick={() => toggle("done" + id)}
            >
              理解済み
            </button>
            <button onClick={() => launch(id)}>関連演習へ →</button>
          </div>
        </details>
      ))}
    </>
  );
}
