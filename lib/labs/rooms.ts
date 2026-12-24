import { definition, sites, templates, type Task, type Room } from "./model";
import { dispatchRooms } from "./dispatch";
const inspect = "端末でホームから lab ディレクトリの資料を確認します。";
function task(
  title: string,
  question: string,
  type: Task["type"],
  answer: string,
  example: string,
  why: string,
  options: string[] = [],
): Task {
  const operation = ["AUTO_CHECK", "FILE_STATE", "NO_ANSWER"].includes(type);
  return {
    title,
    question,
    type,
    answer,
    why,
    options,
    hints: [
      type === "FLAG"
        ? "証拠に残された LERVIA{…} を探しましょう。"
        : operation
          ? "実際に操作すると状態が記録されます。"
          : "資料に記録された事実と推測を分けましょう。",
      example.includes("lab/")
        ? inspect
        : example.includes("http")
          ? "ブラウザで教材用のアドレスを開きます。"
          : "「" + title + "」の条件に注目してください。",
      example.includes("lab/")
        ? "ls lab で教材一覧を確認できます。使うコマンドは " +
          example.split(" ")[0] +
          " です。"
        : why.split("。")[0] + "。",
      example,
      (operation ? example : answer.split("|").join(" → ")) + "。" + why,
    ],
  };
}
const setup = () =>
  task(
    "仮想環境のセットアップ",
    "操作用マシンと演習用マシンを起動し、仮想ネットワークに接続してください。",
    "AUTO_CHECK",
    "connected",
    "2台の起動ボタンを順に押します。",
    "2台が稼働し、セッションが有効な間だけ教材用の経路が開きます。",
  );
const text = (title: string, q: string, a: string, cmd: string, why: string) =>
  task(title, q, "TEXT", a, cmd, why);
const num = (title: string, q: string, a: number, cmd: string, why: string) =>
  task(title, q, "NUMBER", String(a), cmd, why);
const op = (title: string, q: string, a: string, cmd: string, why: string) =>
  task(title, q, "NO_ANSWER", a, cmd, why);
const file = (title: string, q: string, a: string, cmd: string, why: string) =>
  task(title, q, "FILE_STATE", a, cmd, why);
const choose = (
  title: string,
  q: string,
  a: string,
  o: string[],
  why: string,
  cmd = "設問の目的と各選択肢を照合します。",
) =>
  task(
    title,
    q,
    a.includes("|") ? "MULTIPLE_SELECT" : "MULTIPLE_CHOICE",
    a,
    cmd,
    why,
    o,
  );
const tf = (title: string, q: string, a: boolean, why: string) =>
  task(
    title,
    q,
    "TRUE_FALSE",
    a ? "正しい" : "誤り",
    "主張が資料だけで裏付けられるか確認します。",
    why,
    ["正しい", "誤り"],
  );
const order = (title: string, q: string, a: string[], why: string) =>
  task(
    title,
    q,
    "ORDERING",
    a.join("|"),
    "最初の工程と最後の工程を先に決めます。",
    why,
    [a[2], a[0], a[1], ...a.slice(3)],
  );
const flag = (name: string, why: string) =>
  task(
    "証拠の提出",
    name + " にあるFLAGを提出してください。",
    "FLAG",
    "{{FLAG}}",
    "cat lab/" + name,
    why,
  );
function room(
  id: number,
  title: string,
  description: string,
  category: string,
  template: number,
  files: Record<string, string>,
  tasks: Task[],
): Room {
  return definition.parse({
    id,
    title,
    description,
    category,
    level:
      id < 3
        ? "Beginner"
        : id < 6
          ? "Easy"
          : id < 9
            ? "Normal"
            : id === 9
              ? "Hard"
              : "Expert",
    template: templates[template],
    minutes: [30, 60, 30, 60, 60, 60, 90, 90, 90, 120][id - 1],
    xp: id < 3 ? 10 : id < 6 ? 20 : id < 9 ? 30 : 50,
    published: true,
    files: {
      "service.txt":
        "HOST node-" + id + ".lab.test\nHTTPS 443\nDNS 53\nUSER observer",
      "system.log": "08:00 init\n08:01 network ready\n08:02 services ready",
      "network.txt": "Lervia Box 192.0.2.10\nLab Machine 192.0.2." + (20 + id),
      "server.conf": "debug=off\nrole=observer\naccess=restricted",
      ...files,
    },
    pages: { ...sites, portal: sites.portal + " / 演習 " + title },
    tasks: [setup(), ...tasks],
  });
}
import { storyRooms } from "./incidents";
export const rooms = [
  room(
    1,
    "Welcome to Lervia Lab",
    "初出勤の日。観測基地の端末を起動し、配属先からのメッセージを受け取りましょう。",
    "入門",
    0,
    { "welcome.txt": "Station 07 ・ おかえりなさい。\n{{FLAG}}" },
    [
      op(
        "最初のコマンド",
        "端末を開き、pwd で現在のディレクトリを表示してください。",
        "pwd",
        "pwd",
        "pwd は作業中のディレクトリを絶対パスで返します。",
      ),
      text(
        "利用者を確認",
        "whoami の結果に表示されたユーザー名は？",
        "student",
        "whoami",
        "ユーザー名は権限を判断する手がかりです。",
      ),
      op(
        "ポータルへ接続",
        "デスクトップのブラウザで http://portal.lab.test を開いてください。",
        "site:portal",
        "http://portal.lab.test",
        "教材サイトを開くと仮想通信履歴に応答が残ります。",
      ),
      flag(
        "welcome.txt",
        "端末・ブラウザ・ファイル一覧は同じ演習セッションを使用します。",
      ),
    ],
  ),
  room(
    2,
    "Linux Fundamentals",
    "観測データの整理を任されました。原本を残し、調査用のコピーを作成します。",
    "Linux",
    2,
    { "report.txt": "Observatory 07\nstatus ready\nowner sora" },
    [
      op(
        "ディレクトリ一覧",
        "ls lab で教材の名前を確認してください。",
        "ls",
        "ls lab",
        "ls はファイルの中身を変更せずに一覧を表示します。",
      ),
      text(
        "パスの確認",
        "ホームから cd lab で移動した後の絶対パスは？",
        "/home/student/lab",
        "cd lab && pwd",
        "相対パスの基準は現在地です。",
      ),
      op(
        "ホームに戻る",
        "cd で作業ディレクトリをホームに戻してください。",
        "cd",
        "cd",
        "引数なしの cd はホームへ移動します。",
      ),
      file(
        "保管先の作成",
        "ホーム直下に archive ディレクトリを作成します。",
        "dir:archive",
        "mkdir ~/archive",
        "調査資料をまとめる場所を作りました。",
      ),
      file(
        "報告書の複製",
        "lab/report.txt と同じ内容のファイルを archive/report.txt に用意してください。",
        "copy:archive/report.txt:report.txt",
        "cp ~/lab/report.txt ~/archive/report.txt",
        "コピーを使うことで原本への変更を避けられます。",
      ),
      num(
        "行数を集計",
        "コピーした報告書の行数は？",
        3,
        "wc -l archive/report.txt",
        "この演習では末尾の改行を問わず行を数えます。",
      ),
      text(
        "担当者の確認",
        "report.txt の owner に記載された名前は？",
        "sora",
        "grep owner archive/report.txt",
        "所有者の記録と操作中のユーザーは別の情報です。",
      ),
    ],
  ),
  room(
    3,
    "Hidden Files",
    "アーカイブに収められた見えない索引を見つけ、保管記録を復元します。",
    "ファイル調査",
    2,
    { ".index": "folder=night\nkeyfile=.seal", ".seal": "{{FLAG}}" },
    [
      tf(
        "名前の規則",
        "ドットから始まるファイルは通常の ls では省略される。",
        true,
        "隠しファイルも ls -a で確認できます。",
      ),
      op(
        "全項目を表示",
        "ls -a lab を実行し、ドット付きの項目を確認してください。",
        "ls",
        "ls -a lab",
        "-a は隠し項目も一覧に含めます。",
      ),
      text(
        "索引の確認",
        ".index にある folder の値は？",
        "night",
        "cat lab/.index",
        "設定は名前と値の組で記録されることがあります。",
      ),
      text(
        "封印の場所",
        ".index が指す keyfile 名は？",
        ".seal",
        "grep keyfile lab/.index",
        "ドットを含む正確な名前で対象を指定します。",
      ),
      flag(
        ".seal",
        "ファイルを非表示にすることと読み取り権限を制限することは異なります。",
      ),
    ],
  ),
  room(
    4,
    "Network Basics",
    "基地と観測サーバーをつなぐ仮想経路をたどり、通信の担当を確認します。",
    "ネットワーク",
    6,
    { "route.log": "DNS OK\nTCP CONNECTED\nHTTP 200" },
    [
      text(
        "送信元",
        "操作用マシンのIPv4アドレスは？（/24を除く）",
        "192.0.2.10",
        "ip a",
        "アドレスとプレフィックス長は別の情報です。",
      ),
      text(
        "受信先",
        "network.txt の Lab Machine のIPは？",
        "192.0.2.24",
        "cat lab/network.txt",
        "送信元と宛先を区別しましょう。",
      ),
      op(
        "名前解決",
        "仮想DNSで lab.test の名前を確認してください。",
        "nslookup",
        "nslookup lab.test",
        "DNSはホスト名とアドレスを対応付けます。",
      ),
      num(
        "サービスの識別",
        "service.txt の HTTPS のポート番号は？",
        443,
        "cat lab/service.txt",
        "同じ機器で複数のサービスを区別するためにポートを使います。",
      ),
      choose(
        "通信の役割",
        "記録で接続を確立したプロトコルは？",
        "TCP",
        ["DNS", "TCP", "HTTP"],
        "TCPの接続後にHTTPの応答が記録されています。",
        "cat lab/route.log",
      ),
      order(
        "通信順序",
        "route.log の上から順に並べます。",
        ["DNS", "TCP", "HTTP"],
        "この記録では名前解決、接続、応答の順です。",
      ),
      tf(
        "経路の範囲",
        "このラボは実在する外部ホストに通信する。",
        false,
        "仮想ネットワークの処理は登録済みデータだけを参照します。",
      ),
    ],
  ),
  room(
    5,
    "Web Fundamentals",
    "社内ポータルの応答を読み、セッションとアクセス制御を理解します。",
    "Web",
    1,
    {
      "headers.txt":
        "Content-Type: text/plain\nX-Content-Type-Options: nosniff\nSet-Cookie: training=demo; HttpOnly; SameSite=Strict",
    },
    [
      op(
        "教材サイトを表示",
        "ブラウザで http://portal.lab.test を表示します。",
        "site:portal",
        "http://portal.lab.test",
        "アドレス欄の入力は登録された教材ルートに対応します。",
      ),
      text(
        "リクエスト",
        "ブラウザの通信詳細にあるリクエストのメソッド名は？",
        "GET",
        "http://portal.lab.test",
        "GET はここでは案内ページを取得するリクエストです。",
      ),
      num(
        "応答を読む",
        "ポータルを正常に開いた時のステータスコードは？",
        200,
        "http://portal.lab.test",
        "200 は今回のリクエストの成功を示します。",
      ),
      text(
        "Cookieの名前",
        "headers.txt の Set-Cookie で値が demo の項目名は？",
        "training",
        "cat lab/headers.txt",
        "教材用Cookieは仮想データで、実ブラウザには設定されません。",
      ),
      choose(
        "安全な属性",
        "教材のCookieにある属性を2つ選択してください。",
        "HttpOnly|SameSite",
        ["Domain", "HttpOnly", "SameSite", "Max-Age"],
        "属性はCookieの扱いを制御します。",
        "cat lab/headers.txt",
      ),
      choose(
        "認証と認可",
        "ログイン済みの人に閲覧を許可するか判定する処理は？",
        "認可",
        ["認証", "認可", "圧縮"],
        "本人確認は認証、操作できる範囲の判定は認可です。",
        "http://login.lab.test",
      ),
      tf(
        "エラー表示",
        "入力検証の失敗時にサーバー内部の詳細をすべて画面に出すべきだ。",
        false,
        "利用者には修正箇所を案内し、内部の詳細は管理されたログに残します。",
      ),
    ],
  ),
  room(
    6,
    "Midnight Login",
    "深夜帯の認証記録を読み、試行制限が作動した理由を調べます。",
    "認証と防御",
    4,
    {
      "login.log":
        "01:58 OK hina\n02:10 FAIL ren\n02:11 FAIL ren\n02:12 FAIL ren\n02:13 LOCK ren\n02:15 ALERT {{FLAG}}",
    },
    [
      text(
        "対象アカウント",
        "login.log で失敗が続いた利用者は？",
        "ren",
        "grep FAIL lab/login.log",
        "同じ対象で失敗が続く場合、時間帯と回数を確認します。",
      ),
      num(
        "失敗件数",
        "FAIL の記録は何件？",
        3,
        "grep FAIL lab/login.log | wc -l",
        "機械的に多数の候補を試す行為は総当たりと呼ばれますが、失敗だけで原因は断定できません。",
      ),
      text(
        "ロックの時刻",
        "LOCK が記録された時刻を HH:MM で答えてください。",
        "02:13",
        "grep LOCK lab/login.log",
        "失敗の直後に一時ロックが発生しています。",
      ),
      tf(
        "証拠の判断",
        "この記録から ren のログイン成功を断定できる。",
        false,
        "成功が記録されたのは別の利用者です。",
      ),
      choose(
        "試行の抑制",
        "認証を守る対策を2つ選んでください。",
        "試行回数制限|多要素認証",
        ["試行回数制限", "平文保存", "多要素認証"],
        "試行回数制限と追加の本人確認は別々の防御です。",
      ),
      choose(
        "秘密の保管",
        "パスワードを保管する設計として適切なのは？",
        "専用のハッシュ方式とソルト",
        ["共有メモ", "専用のハッシュ方式とソルト", "アクセスログに記録"],
        "専用の保存方式を利用し、ログに秘密を残さないようにします。",
      ),
      flag("login.log", "アラートの証拠と認証成功の証拠を区別できました。"),
    ],
  ),
  room(
    7,
    "Broken Permissions",
    "権限変更の履歴を読み、調査メモを最小限の権限に戻します。",
    "権限管理",
    0,
    {
      "private.txt": "observer note",
      "change.log": "09:30 private.txt 600 → 644 by operator",
    },
    [
      text(
        "変更者",
        "change.log に残された変更者は？",
        "operator",
        "cat lab/change.log",
        "実施者と変更内容を対応付けます。",
      ),
      num(
        "変更後の値",
        "履歴にある変更後の3桁のモードは？",
        644,
        "cat lab/change.log",
        "644 は所有者の読み書きと他の利用者の読み取りを表します。",
      ),
      tf(
        "閲覧範囲",
        "644 は所有者だけが読み取れる。",
        false,
        "グループとその他の利用者にも読み取りが許可されています。",
      ),
      file(
        "権限の修正",
        "lab/private.txt を所有者だけが読み書きできる 600 に修正してください。",
        "mode:lab/private.txt:600",
        "chmod 600 lab/private.txt",
        "必要な人のみに権限を与えることを最小権限と呼びます。",
      ),
      text(
        "修正を検証",
        "stat の先頭に表示されるファイル種別を含む10文字は？",
        "-rw-------",
        "stat lab/private.txt",
        "先頭は通常ファイルの印で、続く9文字が権限です。",
      ),
      choose(
        "再発防止",
        "権限変更後に確認することは？",
        "変更履歴と実際の設定",
        ["設定を全員で共有", "変更履歴と実際の設定", "履歴を破棄"],
        "履歴だけでなく現在の設定も照合します。",
      ),
    ],
  ),
  room(
    8,
    "Suspicious Traffic",
    "保存済みの通信記録を整理し、通常とは異なる宛先を特定します。",
    "通信分析",
    5,
    {
      "flow.log":
        "10:10 ALLOW 192.0.2.28 443\n10:12 DENY 203.0.113.9 8080\n10:13 DENY 203.0.113.9 8080\n10:14 ALLOW 192.0.2.28 443",
      "alert.txt": "10:15 alert {{FLAG}}",
    },
    [
      num(
        "記録総数",
        "flow.log は何行？",
        4,
        "wc -l lab/flow.log",
        "全件数を知ってから条件で絞ります。",
      ),
      num(
        "拒否回数",
        "DENY の件数は？",
        2,
        "grep DENY lab/flow.log | wc -l",
        "同じ宛先への拒否が2回記録されました。",
      ),
      text(
        "宛先を特定",
        "拒否された通信の宛先IPは？",
        "203.0.113.9",
        "grep DENY lab/flow.log",
        "教材アドレスを宛先として記録しています。",
      ),
      num(
        "ポートを確認",
        "DENY 行の最終列のポート番号は？",
        8080,
        "grep DENY lab/flow.log",
        "番号だけでは通信の内容は断定できません。",
      ),
      text(
        "時系列",
        "最初の拒否が記録された時刻は？",
        "10:12",
        "grep DENY lab/flow.log | head -n 1",
        "関連イベントを探す起点になります。",
      ),
      tf(
        "影響を判断",
        "拒否記録だけで情報流出を断定できる。",
        false,
        "通信の成否と送信データの記録が別途必要です。",
      ),
      flag("alert.txt", "通知を保存し、関連する通信の時刻と照合できました。"),
    ],
  ),
  room(
    9,
    "Digital Detective",
    "保管台帳と変更ログを突き合わせ、証拠のコピーを作成して経緯を報告します。",
    "デジタル調査",
    3,
    {
      "ledger.txt": "case 41\nfile map.csv\nowner aoi",
      "audit.log": "17:01 READ aoi\n17:04 MODIFY yui\n17:05 BACKUP bot",
      "map.csv": "zone,code\neast,27",
      "receipt.txt": "Case 41 {{FLAG}}",
    },
    [
      num(
        "案件番号",
        "ledger.txt の case 番号は？",
        41,
        "cat lab/ledger.txt",
        "案件番号で資料を関連付けます。",
      ),
      text(
        "対象ファイル",
        "台帳の file は？",
        "map.csv",
        "cat lab/ledger.txt",
        "まず対象を確定します。",
      ),
      text(
        "責任者",
        "台帳の owner は？",
        "aoi",
        "grep owner lab/ledger.txt",
        "管理責任者と編集者は同じとは限りません。",
      ),
      text(
        "変更者",
        "audit.log の MODIFY 行の実施者は？",
        "yui",
        "grep MODIFY lab/audit.log",
        "実際の変更者が判明しました。",
      ),
      text(
        "変更時刻",
        "変更された時刻は？",
        "17:04",
        "grep MODIFY lab/audit.log",
        "この時刻を軸に前後の処理を並べます。",
      ),
      order(
        "イベントの順序",
        "ログを古い順に並べます。",
        ["READ", "MODIFY", "BACKUP"],
        "変更後にバックアップされたことが分かります。",
      ),
      file(
        "証拠を複製",
        "lab/map.csv をホームの evidence.csv に複製します。",
        "copy:evidence.csv:map.csv",
        "cp lab/map.csv evidence.csv",
        "原本と同じ内容が保存されたことを検査しました。",
      ),
      num(
        "内容の照合",
        "複製したCSVの east の code は？",
        27,
        "cat evidence.csv",
        "列名と値を対応付けます。",
      ),
      flag(
        "receipt.txt",
        "台帳、時系列、ファイル内容の3種類の資料を照合しました。",
      ),
    ],
  ),
  room(
    10,
    "Final Incident",
    "深夜の障害について認証、監視、変更履歴をつなぎ、復旧の判断をまとめます。",
    "総合調査",
    7,
    {
      "auth.log": "03:00 FAIL kei\n03:02 OK mei\n03:05 LOCK kei",
      "audit.log":
        "03:03 CHANGE mei portal.conf\n03:04 ERROR portal 503\n03:08 RESTORE ops\n03:10 OK portal 200",
      "impact.txt": "affected portal\nhealthy shop\nhealthy mail",
      ".closure": "{{FLAG}}",
    },
    [
      text(
        "認証の記録",
        "auth.log の OK 行のユーザーは？",
        "mei",
        "grep OK lab/auth.log",
        "成功記録と失敗記録を分けました。",
      ),
      text(
        "変更内容",
        "audit.log の CHANGE 行で変更されたファイル名は？",
        "portal.conf",
        "grep CHANGE lab/audit.log",
        "変更の対象はポータル設定です。",
      ),
      text(
        "障害の時刻",
        "ERROR 行にある時刻は？",
        "03:04",
        "grep ERROR lab/audit.log",
        "設定変更の1分後にエラーが生じました。",
      ),
      num(
        "障害コード",
        "ERROR 行にある応答コードは？",
        503,
        "cat lab/audit.log",
        "この時点でサービスを利用できない状況を示しています。",
      ),
      text(
        "影響範囲",
        "impact.txt の affected に記載されたサービス名は？",
        "portal",
        "cat lab/impact.txt",
        "影響を受けたサービスを特定します。",
      ),
      choose(
        "正常な対象",
        "正常と記録されたサービスを選択してください。",
        "shop|mail",
        ["portal", "mail", "shop"],
        "影響が確認されていないサービスも記録します。",
        "cat lab/impact.txt",
      ),
      file(
        "記録保全",
        "lab/audit.log をホームの incident.log に複製します。",
        "copy:incident.log:audit.log",
        "cp lab/audit.log incident.log",
        "状況を記録してから復旧判断に進みます。",
      ),
      order(
        "復旧手順",
        "この演習の対応を時系列に並べてください。",
        ["記録を保全", "設定を復元", "動作を検証"],
        "変更を戻した後は正常動作を確認します。",
      ),
      num(
        "復旧を確認",
        "最後のポータルの応答コードは？",
        200,
        "tail -n 1 incident.log",
        "正常な応答に戻ったことが分かります。",
      ),
      choose(
        "再発防止",
        "今後有効な施策を2つ選択してください。",
        "変更レビュー|監視通知",
        ["監視通知", "変更レビュー", "記録を無効化"],
        "事前レビューと事後監視の両方を配置します。",
      ),
      flag(".closure", "証拠保全から復旧確認と再発防止まで完了しました。"),
    ],
  ),
  ...storyRooms,
  ...dispatchRooms,
];
