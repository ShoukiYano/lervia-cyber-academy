import { useEffect, useState } from "react";
const stages = [
  "Browser",
  "DNS",
  "TCP",
  "HTTP",
  "Web Server",
  "Controller",
  "Service",
  "Repository",
  "Database",
  "Response",
  "Render",
];
const scenarios: Record<string, string[]> = {
  ECサイト: [
    "orders",
    "注文 402 / 配送中",
    "注文者本人",
    "他の顧客の注文状況は表示しません。",
  ],
  顧客管理: [
    "clients",
    "北支店 / 担当 田中",
    "北支店の担当者",
    "担当支店の範囲で顧客情報を返します。",
  ],
  社内ポータル: [
    "news",
    "来週の点検予定",
    "在籍中の社員",
    "退職後のセッションを無効化します。",
  ],
  ファイル共有: [
    "files",
    "設計図.pdf / 閲覧のみ",
    "共有先のメンバー",
    "共有期限と閲覧権限を確認します。",
  ],
  勤怠管理: [
    "attendance",
    "勤務時間 7h30m",
    "本人または上長",
    "上長は直属の部下だけを参照できます。",
  ],
  在庫管理: [
    "stock",
    "製造部品 A / 23個",
    "倉庫担当者",
    "参照と棚卸しの更新権限を分離します。",
  ],
  請求書管理: [
    "invoices",
    "請求書 18 / 承認待ち",
    "契約先の経理担当者",
    "契約先IDと請求先を必ず照合します。",
  ],
};
const baseTrace = [
  "画面を開く|click()|URL",
  "名前を解決|resolve(host)|192.0.2.10",
  "接続を確立|connect()|CONNECTED",
  "閲覧を要求|GET /records|request",
  "経路を選ぶ|route(request)|handler",
  "入力の検証|validate(id)|valid id",
  "閲覧権限の確認|canRead(user,id)|allowed",
  "データを取得|findByOwner(user)|query",
  "条件に合う行を返す|selectById(id)|row",
  "必要な項目だけ返す|json(view)|200 OK",
  "テキストとして表示|textContent = value|表示完了",
];
const actions: Record<string, string[]> = {
  orders: ["配送日時を指定", "翌日午前を指定", "注文者本人"],
  clients: ["引き継ぎを承認", "北支店 / 担当 佐藤", "支店管理者"],
  news: ["点検予定を掲載", "土曜 20時に設備点検", "広報担当者"],
  files: ["共有期限を更新", "設計図.pdf / 明日まで", "ファイル所有者"],
  attendance: ["退勤を記録", "勤務時間 8h00m", "本人"],
  stock: ["入庫を記録", "製造部品 A / 24個", "入庫担当者"],
  invoices: ["支払承認", "請求書 18 / 承認済み", "決裁者"],
};
export default function Xray() {
  const [i, I] = useState(0),
    [run, R] = useState(false),
    [deny, D] = useState(false),
    [app, A] = useState("ECサイト"),
    [write, W] = useState(false),
    [spring, F] = useState(false),
    [saved, save] = useState<Record<string, string>>({});
  const end = deny ? 6 : 10;
  useEffect(() => {
    if (!run || i >= end) return;
    const t = setTimeout(() => {
      if (!document.hidden) I(i + 1);
      else R(false);
    }, 850);
    return () => clearTimeout(t);
  }, [run, i, end]);
  const [table, original, reader, tip] = scenarios[app];
  const [action, updated, editor] = actions[table],
    role = write ? editor : reader,
    row = write ? updated : (saved[table] ?? original);
  const trace = baseTrace.slice();
  trace[0] = "画面を開く|click()|/" + table;
  trace[3] =
    (write ? "更新を要求|PATCH /" : "閲覧を要求|GET /") + table + "|request";
  trace[6] =
    (write
      ? "変更権限の確認|canWrite(user, "
      : "閲覧権限の確認|canRead(user, ") +
    table +
    ")|" +
    (deny ? "denied" : role);
  trace[7] = "対象の絞り込み|" + table + ".findByScope(user)|query";
  trace[8] = "許可された行を取得|read(" + table + ")|" + row;
  trace[9] = "応答を組み立てる|json(view)|200 OK " + row;
  trace[10] = "画面に反映|textContent = value|" + row;
  if (write) {
    trace[7] = "更新対象の限定|" + table + ".updateByScope(user)|transaction";
    trace[8] = "更新内容の確認|previewChange()|" + updated;
  }
  const [goal, src, result] = trace[i].split("|");
  return (
    <>
      <div className="vb">
        <select
          value={app}
          onChange={(e) => {
            A(e.target.value);
            W(false);
            I(0);
            R(false);
          }}
        >
          {"ECサイト 顧客管理 社内ポータル ファイル共有 勤怠管理 在庫管理 請求書管理"
            .split(" ")
            .map((x) => (
              <option key={x}>{x}</option>
            ))}
        </select>
        <button
          aria-pressed={write}
          onClick={() => {
            W(!write);
            R(false);
            I(0);
          }}
        >
          {write ? "閲覧に戻る" : action}
        </button>
        <select
          aria-label="実装例"
          value={spring ? "Spring Boot" : "Next.js"}
          onChange={(e) => F(e.target.value === "Spring Boot")}
        >
          <option>Next.js</option>
          <option>Spring Boot</option>
        </select>
        <label>
          <input
            type="checkbox"
            checked={deny}
            onChange={() => {
              I(0);
              R(false);
              D(!deny);
            }}
          />
          権限なし
        </label>
        <button
          onClick={() => {
            I(0);
            R(false);
          }}
        >
          巻き戻し
        </button>
        <button
          onClick={() => {
            if (i === end) I(0);
            R(!run || i === end);
          }}
        >
          {run && i < end ? "一時停止" : "再生"}
        </button>
        <button
          disabled={i === end}
          onClick={() => {
            I(i + 1);
            R(false);
          }}
        >
          次へ
        </button>
      </div>
      <div className="panel">
        <b>
          {app}　/　{table}
        </b>
        <p>
          必要な権限　{role}　　{tip}
        </p>
        <p>現在の記録　{saved[table] ?? original}</p>
        {write && (
          <button
            disabled={deny || i !== end || saved[table] === updated}
            onClick={() => save({ ...saved, [table]: updated })}
          >
            {saved[table] === updated ? "反映済み" : "教材データに反映"}
          </button>
        )}
        <progress value={i + 1} max={end + 1} />
        <code>
          {i === end ? (deny ? "403　閲覧不可" : row) : "処理中　" + stages[i]}
        </code>
      </div>
      <div className="vsplit">
        <div className="vroute">
          {stages.map((v, j) => (
            <button
              key={v}
              disabled={j > end}
              aria-pressed={j === i}
              onClick={() => {
                I(j);
                R(false);
              }}
            >
              {j + 1}　{v}
            </button>
          ))}
        </div>
        <div className="panel">
          <small>X-RAY　/　{app}</small>
          <h2>{goal}</h2>
          <p>入力　{i ? trace[i - 1].split("|")[2] : app}</p>
          <pre>{src}</pre>
          {[5, 6, 7, 8].includes(i) && (
            <pre>
              {spring
                ? [
                    "@" +
                      (write ? "Patch" : "Get") +
                      'Mapping("/' +
                      table +
                      '")',
                    "policy.check(user, record);",
                    "repository.findByOwner(user.id());",
                    "@Transactional",
                  ][i - 5]
                : [
                    "export async function " +
                      (write ? "PATCH" : "GET") +
                      "(request: Request)",
                    "await policy.check(user, record)",
                    "await db." + table + ".findFirst({ where: { ownerId } })",
                    "await db.$transaction(operations)",
                  ][i - 5]}
            </pre>
          )}
          <details>
            <summary>メモリ・DBの状態</summary>
            <p>
              リクエスト　{i < 3 ? "未生成" : i === end ? "解放" : "保持中"}
              　/　DB読込　{i >= 8 ? 1 : 0}行　/　更新候補{" "}
              {write && i >= 8 ? 1 : 0}件
            </p>
            {trace.slice(0, i + 1).map((s, j) => (
              <div key={j}>
                {stages[j]} → {s.split("|")[2]}
              </div>
            ))}
          </details>
          <p>出力　{deny && i === 6 ? "403 Forbidden" : result}</p>
          <code>
            SIM {stages[i]} {[1, 12, 20, 8, 3, 2, 5, 3, 18, 7, 15][i]} ms
          </code>
          <p>
            認可はサーバー側で検証します。権限がない場合はデータ取得前に終了します。
          </p>
        </div>
      </div>
    </>
  );
}
