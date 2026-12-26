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
4|ファイルを読み取ろう|前任者の welcome.txt の挨拶を読もう。|cat welcome.txt|cat less head tail|Welcome to STUDY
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
  `30|消えたメモ|Linux|archive 配下の複数階層・隠しディレクトリに埋もれた本物の隠しメモ(.memo)を find で探し出そう。ダミーに注意。|find . | grep .memo && cat archive/2026/.hidden/.memo
31|隠されたメッセージ|File Investigation|200行を超える note.txt には途中にダミーが混在している。末尾の FINAL_REPORT 行を抽出しよう。|tail -n 3 note.txt | grep FINAL_REPORT
32|大量のログから証拠を発見|Text Processing|event.log には大量の正常ログが重複記録されている。sort と uniq -u で「1回だけ出現する異常行」を特定しよう。|sort event.log | uniq -u
33|Base64の謎|Encoding|code.txt には期限切れの偽トークンが混在している。STATUS=VALID 行の第3列を抽出し Base64 復号しよう。|grep STATUS=VALID code.txt | awk '{print $3}' | base64 -d
34|16進数のメッセージ|Encoding|hex.txt の PAYLOAD_LIVE 行は「Base64 → 16進数」の2段階で符号化されている。逆順に2段階復号しよう。|grep PAYLOAD_LIVE hex.txt | cut -d: -f2 | xxd -r -p | base64 -d
35|深夜のシステム記録|Log Analysis|230行の night.log にダミーFLAGが複数混入している。「午前3時台(03:)」「ALERT」「root」の3条件で絞り込もう。|grep 03: night.log | grep ALERT | grep root
36|不自然な通信記録|Network Fundamentals|220行の net.log から「DENY」かつ不審IP「203.0.113.77」の行を抽出し、第5列を Base64 復号しよう。|grep DENY net.log | grep 203.0.113.77 | awk '{print $5}' | base64 -d
37|ファイル変更の痕跡|Digital Forensics|100行以上の原本 config.bak と改ざん後 config.curr を diff で比較し、書き換えられた1行を突き止めよう。|diff config.bak config.curr
38|バックアップの秘密|File Investigation|隠し保管庫 .vault は権限 000 でロックされ、中身は ROT13 で難読化されている。chmod で解除し tr で復号しよう。|chmod 600 .vault && cat .vault | tr 'A-Za-z' 'N-ZA-Mn-za-m'
39|最終事件調査|Incident Response|incident.log から BREACH の CASE_ID を特定し、権限ロックされた evidence 配下の証拠ファイルを2段階復号しよう。|grep BREACH incident.log && chmod 600 evidence/CASE-742.dat && cat evidence/CASE-742.dat | xxd -r -p | base64 -d
46|ゴミ箱からの証拠復元|Digital Forensics|容疑者がゴミ箱へ移した deleted_evidence.txt を restore で復元し、Base64 データを復号しよう。|restore deleted_evidence.txt && base64 -d deleted_evidence.txt
47|環境変数に潜む鍵|Linux|ファイルには鍵がない。env で環境変数 SECRET_PAYLOAD を確認し、16進数文字列を復元しよう。|env | grep SECRET_PAYLOAD | cut -d= -f2 | xxd -r -p
48|分断された暗号片|Text Processing|fragments.log に散らばった CHUNK_OK 行の第3列を抽出し、tr -d で改行を除いて1つに連結しよう。|grep CHUNK_OK fragments.log | awk '{print $3}' | tr -d '\\n'
49|ノイズ除去と文字置換|Text Processing|corrupted.txt の TARGET_ROW 行から第2列を取り出し、sed で _NOISE_ をすべて除去して本物を復元しよう。|grep TARGET_ROW corrupted.txt | awk '{print $2}' | sed s/_NOISE_//g
50|多階層ログの横断検索|Log Analysis|servers/ 配下の複数サーバーログを grep -r で横断検索し、EXFIL_KEY 行のペイロードを Base64 復号しよう。|grep -r EXFIL_KEY servers | awk '{print $3}' | base64 -d
51|総合フォレンジック：真犯人の痕跡|Incident Response|diff で不正アカウントを特定 → logs/ を grep -r で追跡 → 隠しファイルの権限解除 → ROT13 と Base64 の多段復号で最終FLAGを得よ。|diff audit_before.cfg audit_after.cfg && grep -r svc_ghost logs && chmod 600 vault/.shadow_key && cat vault/.shadow_key | tr 'A-Za-z' 'N-ZA-Mn-za-m' | base64 -d`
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
export const isCTF = (id: number) => (id >= 30 && id <= 39) || id >= 46;
export const ctfNumber = (id: number) => (id <= 39 ? id - 29 : id - 35);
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
        : i === 29 || i === 39 || i === 51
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
      return f[p] === "Welcome to STUDY" && f[p] === f[home + "/welcome.txt"];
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
