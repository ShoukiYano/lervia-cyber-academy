import { home, type Result } from "./shell";
export const chapters =
  "チュートリアル Linuxの基本操作 ファイル・ディレクトリ操作 テキスト検索・加工 ユーザー・権限管理 プロセス管理 Shell基礎 ネットワーク基礎 HTTP・Webの仕組み データ表現・エンコード セキュリティ基礎 Kaliツールの役割 ログ解析 デジタルフォレンジック入門 通信データ解析 セキュアプログラミング インシデント対応 総合CTF 最終試験".split(
    " ",
  );
export const course =
  `0|ターミナルを起動しよう|通信基地へようこそ。端末で使える命令の一覧を表示しよう。|help|help|pwd
1|現在地を確認しよう|配属先に到着。作業場所の絶対パスを報告しよう。|pwd|pwd|/home/student
2|ファイル一覧を確認しよう|引き継ぎ資料のあるホームの一覧を確認しよう。|ls|ls tree find|welcome.txt
3|ディレクトリを移動しよう|調査班の Documents に移動しよう。|cd Documents|@|Documents
4|ファイルを読み取ろう|前任者の welcome.txt の挨拶を読もう。|cat welcome.txt|cat less head tail|Welcome to LERVIA
5|隠しファイルを発見しよう|一覧から消えたドット付きの信号ファイルを探そう。|ls -a|ls find tree|.signal
6|フォルダを作成しよう|観測結果を保管する sample ディレクトリをホームに作ろう。|mkdir sample|dir|sample
7|ファイルを作成しよう|通信テスト用の test.txt をホームに作ろう。|touch test.txt|file|test.txt
8|ファイルをコピーしよう|歓迎文 welcome.txt を残しつつ copy.txt に複製しよう。|cp welcome.txt copy.txt|copy|copy.txt
9|ファイルを移動しよう|旧記録 old.txt を Documents 内へ移そう。|mv old.txt Documents|move|Documents/old.txt
10|仮想ファイルを削除しよう|保存期限が切れた old.txt を削除しよう。|rm old.txt|delete|old.txt
11|ファイルの先頭を確認しよう|application.log の起動時の1行だけを表示しよう。|head -n 1 application.log|head grep|=INFO start
12|ファイルの末尾を確認しよう|application.log の終了時の1行だけを表示しよう。|tail -n 1 application.log|tail grep|=OK end
13|文字列を検索しよう|application.log から INFO の2行だけを抜き出そう。|grep INFO application.log|grep|=INFO start~INFO ready
14|エラーログを発見しよう|application.log の ERROR を行番号付きで2件抽出しよう。|grep -in "error" application.log|grep|=2:ERROR disk~4:ERROR link
15|ファイルの行数を確認しよう|監視対象 application.log が何行か集計しよう。|wc -l application.log|wc|5
16|データを並び替えよう|当番表 names.txt を昇順に並べよう。|sort names.txt|sort|=aki~aki~kai~ren
17|重複データを整理しよう|names.txt の連続する重複を取り除こう。|uniq names.txt|uniq|=kai~aki~ren
18|パイプを使用しよう|names.txt を整列してから重複をまとめ、昇順の名簿を出そう。|sort names.txt ｜ uniq|uniq|=aki~kai~ren
19|出力結果を保存しよう|報告用に ready とだけ書かれた result.txt を作ろう。|echo ready > result.txt|ready|result.txt
20|ファイル権限を確認しよう|welcome.txt の読み書き権限を表示しよう。|ls -l welcome.txt|ls stat|rw-r--r-- student welcome.txt
21|仮想ユーザーを確認しよう|作業開始前に自分のユーザー名を確認しよう。|whoami|whoami id|student
22|仮想プロセスを確認しよう|監視員 observer の実行番号を探そう。|ps|ps top jobs|78 observer
23|IPアドレスを理解しよう|端末の仮想ネットワークアドレスを表示しよう。|ip a|ip|192.0.2.7
24|DNSの仕組みを理解しよう|基地の lab.test が指すアドレスを調べよう。|nslookup lab.test|dig nslookup|192.0.2.8
25|HTTPステータスを確認しよう|保存済みの status.txt から応答コードを確認しよう。|cat status.txt|cat less grep head|200 OK
26|Base64形式の教材を読み取ろう|通信班の message.txt を元の文字列に戻そう。|base64 -d message.txt|base64|ORBIT
27|深夜のログイン記録を調査しよう|auth.log から午前2時台の記録だけを抽出しよう。|grep 02: auth.log|grep tail|=02:14 luna
28|消えたファイルを調査しよう|ドットで始まるバックアップ .backup の中身を確認しよう。|cat .backup|cat less head|recovered
29|総合ミッションに挑戦しよう|application.log の ERROR 行を数え、件数だけを report.txt に保存しよう。|grep ERROR application.log ｜ wc -l > report.txt|report|report.txt`
    .split("\n")
    .map((l) => {
      const [key, title, story, solution, rule, target] = l
        .replace("｜", "|PIPE")
        .replace("|PIPE", "§")
        .split("|");
      return {
        id: Number(key),
        title,
        story,
        example: solution.replace("§", "|"),
        rule,
        target: target.replaceAll("~", "\n"),
        chapter: [
          0, 1, 1, 1, 1, 1, 2, 2, 2, 2, 2, 3, 3, 3, 3, 3, 3, 3, 3, 6, 4, 4, 5,
          7, 7, 8, 9, 12, 13, 18,
        ][Number(key)],
      };
    });
export const cases =
  `30|消えたメモ|Linux|隠しファイル .memo を読もう。|cat .memo
31|隠されたメッセージ|File Investigation|note.txt の末尾に注目。|tail -n 1 note.txt
32|大量のログから証拠を発見|Text Processing|event.log の ALERT を抽出。|grep ALERT event.log
33|Base64の謎|Encoding|code.txt を Base64 から復元。|base64 -d code.txt
34|16進数のメッセージ|Encoding|hex.txt のバイト列を文字に戻そう。|xxd -r -p hex.txt
35|深夜のシステム記録|Log Analysis|night.log の午前3時を確認。|grep 03: night.log
36|不自然な通信記録|Network Fundamentals|net.log の拒否された通信を調査。|grep DENY net.log
37|ファイル変更の痕跡|Digital Forensics|change.log の変更記録を確認。|grep MODIFY change.log
38|バックアップの秘密|File Investigation|隠し保管庫 .vault の保存データを復元。|base64 -d .vault
39|最終事件調査|Incident Response|incident.log 最終行の Base64 報告を復元。|tail -n 1 incident.log | base64 -d`
    .split("\n")
    .map((l) => {
      const [key, title, chapter, story, ...example] = l.split("|");
      return {
        id: Number(key),
        title,
        chapter,
        story,
        example: example.join("|"),
      };
    });
export const extra = [
  {
    id: 40,
    chapter: 10,
    title: "閲覧範囲を限定しよう",
    story: "自分だけが読んで書けるように old.txt の権限を変更しよう。",
    example: "chmod 600 old.txt",
    rule: "mode",
    target: "old.txt",
  },
  {
    id: 41,
    chapter: 11,
    title: "分析ツールを選ぼう",
    story:
      "tools.txt の一覧からパケット分析を担当するツールの行だけ表示しよう。",
    example: "grep packet tools.txt",
    rule: "grep head",
    target: "=Wireshark packet",
  },
  {
    id: 42,
    chapter: 14,
    title: "通信の結果を分類しよう",
    story: "traffic.log から拒否された通信だけを抽出しよう。",
    example: "grep DENY traffic.log",
    rule: "grep tail",
    target: "=DENY 192.0.2.16",
  },
  {
    id: 43,
    chapter: 15,
    title: "入力検証のテストを読もう",
    story:
      "checks.log で長すぎる入力が拒否されていることを確認し、該当行だけ表示しよう。",
    example: "grep length checks.log",
    rule: "grep tail",
    target: "=length REJECT",
  },
  {
    id: 44,
    chapter: 16,
    title: "証拠の原本を保全しよう",
    story:
      "auth.log の原本を残し、調査用に Documents/evidence.log を複製しよう。",
    example: "cp auth.log Documents/evidence.log",
    rule: "backup",
    target: "Documents/evidence.log",
  },
  {
    id: 45,
    chapter: 17,
    title: "合同調査の合言葉",
    story:
      "dispatch.txt の最後の行にある Base64 を復元して調査番号を表示しよう。",
    example: "tail -n 1 dispatch.txt | base64 -d",
    rule: "base64",
    target: "=CASE-17",
  },
];
export const isCTF = (id: number) => id >= 30 && id <= 39;
export const missionNumber = (id: number) => (id >= 40 ? id - 9 : id + 1);
export const all = [...course, ...cases, ...extra].sort((a, b) => a.id - b.id);
if (all.some((m, i) => m.id !== i))
  throw Error("Lesson IDs must be unique and contiguous");
export const missions = all.filter((m) => !isCTF(m.id));
export const lesson = (id: number) =>
  course.find((m) => m.id === id) || extra.find((m) => m.id === id);
export const xp = (i: number) =>
  i === 0
    ? 50
    : i < 11
      ? 100
      : i < 23
        ? 200
        : i === 29 || i === 39
          ? 1500
          : i >= 35
            ? 800
            : 400;
export function passed(i: number, r: Result) {
  const item = lesson(i);
  if (!item || r.error || r.v.status) return false;
  const { rule, target } = item,
    f = r.v.files,
    p = home + "/" + target;
  switch (rule) {
    case "mode":
      return r.v.mode[p] === "600" && f[p] === "archive";
    case "backup":
      return (
        f[p] === f[home + "/auth.log"] && f[p] === "13:00 sora\n02:14 luna"
      );
    case "@":
      return r.v.cwd === p;
    case "dir":
      return f[p] === null;
    case "file":
      return typeof f[p] === "string";
    case "copy":
      return f[p] === "Welcome to LERVIA" && f[p] === f[home + "/welcome.txt"];
    case "move":
      return f[p] === "archive" && f[home + "/old.txt"] === undefined;
    case "delete":
      return f[p] === undefined;
    case "ready":
      return f[p] === "ready";
    case "report":
      return (
        f[p] === "2" &&
        r.used.includes("wc") &&
        r.used.includes("grep") &&
        r.trace.some((l) => l.includes("application.log"))
      );
  }
  return (
    rule.split(" ").includes(r.used.at(-1) || "") &&
    (i !== 18 || (r.used.length >= 2 && r.used.includes("sort"))) &&
    (target.startsWith("=")
      ? r.out === target.slice(1)
      : r.out.includes(target))
  );
}
