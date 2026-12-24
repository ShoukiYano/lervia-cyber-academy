import { tokens, commands } from "../../../../lib/shell";
export const codes: Record<string, string> = {
  200: "OK ・ 要求に成功し、本文を受け取りました。",
  201: "Created ・ 新しいデータが作成されました。",
  301: "Moved Permanently ・ 移転先を今後も使います。",
  302: "Found ・ 一時的に別の場所へ案内します。",
  400: "Bad Request ・ 入力の形式を確認しましょう。",
  401: "Unauthorized ・ 本人確認が必要です。",
  403: "Forbidden ・ 操作が許可されていません。",
  404: "Not Found ・ 指定された資料が見つかりません。",
  500: "Internal Server Error ・ サーバー内部で処理に失敗しました。",
  503: "Service Unavailable ・ 一時的に利用できません。",
};
export const terms: Record<string, string> = {
  Ethernet: "同じネットワーク内で機器にデータを渡す仕組み。",
  IP: "送信元と宛先を番号で識別します。",
  UDP: "接続準備を省いてデータを送ります。到着順の保証はありません。",
  DNS: "サイトの名前を宛先の番号に対応させます。",
  TCP: "到着と順序を確認してデータを渡します。",
  HTTP: "ブラウザの要求とサーバーの応答のルール。",
  HTTPS: "HTTP の内容を TLS で保護します。",
  ICMP: "通信状態やエラーを伝えるための規約。",
  Application: "アプリが扱う本文や要求の内容。",
  Cookie: "ブラウザが保持し要求に添えるデータ。セッションを識別できます。",
  web: "ページを提供するサービス。",
  print: "印刷を担当するサービス。利用者を限定しましょう。",
  open: "受付中です。公開の必要性を台帳で確認しましょう。",
  closed: "受付を停止しています。",
  student: "教材の仮想ユーザー。",
  SYN: "接続開始の申し出。",
  ACK: "受け取ったことを伝える確認。",
};
const options: Record<string, string> = {
  "grep:i": "大文字と小文字を区別しない",
  "grep:n": "行番号も表示",
  "grep:v": "一致しない行を選択",
  "wc:l": "行数",
  "wc:w": "単語数",
  "wc:c": "バイト数",
  "ls:a": "隠し項目も表示",
  "ls:l": "権限などを詳しく表示",
  "mkdir:p": "親フォルダも作成",
  "sort:r": "逆順に整列",
  "head:n": "先頭の行数",
  "tail:n": "末尾の行数",
  "--sample": "教材記録を表示",
  "--help": "教材の使い方",
  "--detail": "詳細を含める",
  "--speed": "教材の再生速度",
  "--find": "記録内を検索",
  "--save": "仮想ファイルに保存",
  "--reset": "保存済み資料を解除",
};
export function analyze(line: string) {
  let cmd = "";
  return tokens(line).flatMap((x) => {
    if (/^(?:\||;|&&|\|\|)$/.test(x)) {
      cmd = "";
      return [
        {
          x,
          kind: "op",
          text: x === "|" ? "前の出力を次の入力に渡す" : "命令の区切り",
        },
      ];
    }
    if (!cmd) {
      cmd = x;
      return [
        {
          x,
          kind: "cmd",
          text:
            commands[x] ??
            (x === "GET" ? "ページを要求" : "コマンド名を確認してください"),
        },
      ];
    }
    if (x.startsWith("-"))
      return (
        x.startsWith("--") ? [x] : [...x.slice(1)].map((c) => "-" + c)
      ).map((o) => ({
        x: o,
        kind: "opt",
        text:
          options[o] ??
          options[cmd + ":" + o.slice(1)] ??
          "処理方法を指定するオプション",
      }));
    const file =
      /[./~]/.test(x) || /^(cd|ls|touch|mkdir|cp|mv|rm|cat)$/.test(cmd);
    return [
      {
        x,
        kind: file ? "path" : "arg",
        text: file ? "処理対象の場所・名前" : "引数 ・ 検索語や設定値",
      },
    ];
  });
}
export function explain(x: string) {
  const port = x.match(/^(\d+)\/(tcp|udp)$/i);
  if (port)
    return (
      "ポート " +
      port[1] +
      " は通信の受付番号。" +
      ((
        {
          80: "通常は HTTP。",
          443: "通常は HTTPS。",
          53: "通常は DNS。",
        } as Record<string, string>
      )[port[1]] ?? "用途はサービス欄で確認します。") +
      terms[port[2].toUpperCase()]
    );
  if (terms[x] || terms[x.toUpperCase()])
    return terms[x] ?? terms[x.toUpperCase()];
  if (codes[x]) return "HTTP の場合 ・ " + codes[x];
  if (/^\d+\.\d+\.\d+\.\d+/.test(x))
    return "仮想 IP アドレス ・ 教材内で機器を区別します。";
  if (/^[d-][rwx-]{9}$/.test(x))
    return "先頭が種類。続く3文字ずつが所有者、グループ、その他の読み・書き・実行権限です。";
  if (/^\d\d:\d\d/.test(x))
    return "記録された時刻。前後の出来事を照合しましょう。";
  if (/^\d{4}-/.test(x)) return "年月日を表す記録。";
  if (/^\d+[KMG]?B$/i.test(x)) return "データ量。B はバイトを表します。";
  if (/^\d+$/.test(x))
    return "数値。ps の先頭ならプロセス ID、wc なら集計値です。";
  if (/[./]/.test(x)) return "ファイル名やディレクトリの位置を示すパスの候補。";
  if (/error|fail|denied|^E\d+/i.test(x))
    return "エラーまたは記録識別子の候補。前後の内容を確認します。";
  return "教材の記録値。列名や直前の処理と照合してください。";
}
export function remedy(error: string) {
  if (error.includes("見つか"))
    return "pwd で現在地を確認し、ls で対象名を比較しましょう。";
  if (error.includes("権限") || error.includes("許可"))
    return "ls -l で所有者と権限を確認し、必要な範囲だけを見直します。";
  if (error.includes("切断"))
    return "マシン画面で両方の起動と接続状態を確認してください。";
  return "help と入力して、コマンド名と対応する引数を照合してください。";
}
