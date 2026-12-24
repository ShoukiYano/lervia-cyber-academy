import { paths } from "./courses";
// Only imported by the grading route and tests.
export type Question = {
  prompt: string;
  answer: string;
  hint: string;
  why: string;
  options?: string[];
};
export type Exercise = {
  id: string;
  kind: string;
  title: string;
  os: string;
  level: string;
  topic: string;
  xp: number;
  minutes: number;
  story: string;
  file: string;
  data: string[];
  questions: Question[];
};
export const exercises: Exercise[] = [];
const q = (
  prompt: string,
  answer: string,
  hint: string,
  why: string,
  choices?: string,
) => ({ prompt, answer, hint, why, options: choices?.split("|") });
function machine(
  title: string,
  os: string,
  level: string,
  topic: string,
  xp: number,
  story: string,
  file: string,
  data: string,
  field: string,
  value: string,
  problem: string,
  fix: string,
  wrong: string,
  hint: string,
  why: string,
) {
  exercises.push({
    id: title,
    kind: "Machines",
    title,
    os,
    level,
    topic,
    xp,
    minutes: 10 + Math.ceil(xp / 100),
    story,
    file,
    data: data.split("|"),
    questions: [
      q(
        "記録の対象ホスト名は？",
        "" + title,
        "台帳の host を確認",
        "記録を取得した環境を照合してから分析します。",
      ),
      q(field, value, hint, "報告には該当する記録と時刻も添えましょう。"),
      q(
        "原因またはリスクとして最も妥当なものは？",
        problem,
        hint,
        why,
        [problem, "監視サーバーの時刻ずれ", "ネットワークの帯域不足"].join("|"),
      ),
      q(
        "優先する対応は？",
        fix,
        why,
        "対策後に同じ条件で再検証します。",
        [fix, wrong, "監視を無効にする"].join("|"),
      ),
      q(
        "発行された FLAG と調査報告を提出",
        "",
        "証拠、影響、対応を報告にまとめます。",
        why,
      ),
    ],
  });
}

machine(
  "Genesis",
  "Linux",
  "入門",
  "Linux基本操作",
  100,
  "新人の初当番。朝の帳票が届かない。作業場所と出力先を照合しよう。",
  "job.log",
  "08:00 cwd=/tmp|08:01 write=report.csv|08:02 expected=/reports/report.csv missing",
  "実際の作業ディレクトリは？",
  "/tmp",
  "相対パスによる出力先の相違",
  "出力先を絶対パスで指定",
  "再送回数を増やす",
  "cwd は現在地",
  "相対パスは実行時の作業場所に依存します。",
);
machine(
  "Phantom",
  "Linux",
  "Easy",
  "隠しファイル調査",
  200,
  "公開準備中のサイトに社内用の表示が混ざった。隠し設定を確認しよう。",
  ".release",
  "default=public|override=preview|scope=staff",
  "上書きしたモードは？",
  "preview",
  "プレビュー設定の混入",
  "配布物を許可リストで絞る",
  "ファイル名だけ変更",
  "ls -a と override",
  "ドットで始まる設定も配布物に含まれ得ます。",
);
machine(
  "Archive",
  "Linux",
  "Easy",
  "バックアップ調査",
  250,
  "復元訓練で新しい世代が開かない。最後に検証できた世代を探す。",
  "restore.log",
  "01:00 gen=A7 verify=ok|02:00 gen=B8 verify=failed|03:00 gen=C9 verify=pending",
  "検証済みの世代は？",
  "A7",
  "新しい世代の復元性が未確認",
  "正常世代を保護し別環境で復元試験",
  "最新だけ残す",
  "verify が ok",
  "作成成功と復元成功を区別します。",
);
machine(
  "Echo",
  "Linux",
  "Easy",
  "ログ解析",
  300,
  "収集先から一部の記録が消えた。転送担当の状態を追う。",
  "relay.log",
  "10:01 agent=alive|10:02 spool=full dropped=42|10:03 retries=3",
  "破棄された件数は？",
  "42",
  "転送待ち領域の枯渇",
  "退避して容量監視を追加",
  "再試行を永久に続ける",
  "dropped を探す",
  "送信待ちキューが満杯になると欠損が生じます。",
);
machine(
  "Sentinel",
  "Windows",
  "Normal",
  "イベントログ",
  450,
  "異動者の端末で夜間のバッチ処理が失敗。エクスポートを調査する。",
  "events.csv",
  "21:30,4624,staff,success|23:30,4625,svc_old,disabled|23:31,4625,svc_old,disabled",
  "失敗した利用者名は？",
  "svc_old",
  "無効アカウントを使う定期処理",
  "実行主体を承認済みの専用IDに変更",
  "全退職者のIDを再有効化",
  "disabled の前の列",
  "退職・異動時には定期処理の所有者も棚卸しします。",
);
machine(
  "Mirage",
  "Linux",
  "Normal",
  "Webセキュリティ",
  500,
  "会員ページの一部が他の利用者に見えた。中継の記録を確認する。",
  "cache.log",
  "11:00 user=A key=profile MISS owner=A|11:01 user=B key=profile HIT owner=A",
  "別人の内容を受け取ったIDは？",
  "B",
  "会員間のキャッシュ共有",
  "個人ページを共有キャッシュから除外し破棄",
  "保存期間を延長",
  "user と owner を比較",
  "個別応答には利用者ごとの境界が必要です。",
);
machine(
  "Shadow",
  "Linux",
  "Normal",
  "アクセス権限",
  550,
  "人事資料の権限棚卸し。閲覧者以外に書込権がないか調べる。",
  "acl.txt",
  "payroll.csv owner=hr group=hr|owner=rw group=r other=rw",
  "不要な権限を持つ区分は？",
  "other",
  "所属外の書き込み権限",
  "所属外の権限を外し変更履歴を監査",
  "全員に編集を許可",
  "other は所有者・グループ以外",
  "必要な人だけが変更できるようにします。",
);
machine(
  "Oracle",
  "Linux",
  "Hard",
  "データベース監査",
  800,
  "集計担当には参照だけを許可している。監査証跡から逸脱を特定する。",
  "audit.tsv",
  "13:00 reader SELECT orders|13:05 reader DELETE orders rows=6|13:07 admin BACKUP",
  "規定外の操作名は？",
  "DELETE",
  "参照ロールの過大な権限",
  "更新権を取り消し影響行を照合",
  "監査対象から除く",
  "SELECT は参照",
  "削除の影響と権限の付与経路を確認します。",
);
machine(
  "Blackout",
  "Mixed",
  "Hard",
  "システム障害調査",
  1000,
  "決済が停止した。各層の記録から最初に異常となった機器を絞り込む。",
  "health.log",
  "14:00 db01 disk=100% write=failed|14:01 app02 commit=timeout|14:02 web03 status=503",
  "最初の異常ホストは？",
  "db01",
  "DBの書き込み領域不足",
  "領域確保と取引の整合性確認",
  "Webだけ再起動",
  "時刻順に依存先を見る",
  "下流の書込障害が上流に伝播しました。",
);
machine(
  "Nightmare",
  "Mixed",
  "Expert",
  "総合インシデント対応",
  2000,
  "保守時間外に大量の出力。承認記録と端末・DBの識別子を照合する。",
  "chain.log",
  "17:00 ticket=R9 device=pc1 limit=50|23:04 auth device=pc8 session=Z2|23:05 export session=Z2 rows=9000|23:06 share device=pc8 external=true",
  "出力と認証を結ぶセッションは？",
  "Z2",
  "未承認端末からの大量搬出の疑い",
  "証跡を保全し端末隔離とセッション失効を連携",
  "承認記録を事後変更",
  "同じ session を照合",
  "端末・認証・出力を結んで範囲を限定し、漏えいの有無は追加確認します。",
);

const puzzles = `Linux|作業場所|cwd=/opt/app; open=./log|絶対パスは？|/opt/app/log|現在地に連結|./ は現在地を表します。
Linux|隠れた記録|notes .memo list|通常表示で隠れる名前は？|.memo|先頭の記号|ドットで始まる名前は通常の一覧から省かれます。
Linux|親子関係|pid=52 ppid=19 uid=70|親プロセス番号は？|19|parent の頭文字|PPID が親を示します。
Linux|所有者の権限|r-xr-----|所有者に欠ける権限の記号は？|w|読み・書き・実行|中央の横棒は書込不可です。
Network|配送先|src=A dst=B via=C|最終宛先は？|B|destination|経由先とは区別します。
Network|名前の住所|A 192.0.2.3 / AAAA 2001:db8::1|IPv6のレコード種別は？|AAAA|長いアドレス|A は IPv4 に対応します。
Network|転送回数|TTL 64 → 61|減少量は？|3|差を計算|ルーター中継で残り寿命が減ります。
Network|往復記録|send 50ms / ack 128ms|応答まで何ms？|78|終了から開始を引く|往復遅延の観測値です。
Web|入口の分岐|302 Location: /home|遷移先パスは？|/home|Location を読む|302は一時転送です。
Web|再利用の合図|GET /logo → 304|未変更を示す番号は？|304|応答の数字|保存済み応答を再利用できます。
Web|本文の種別|Content-Type: text/plain; charset=utf-8|メディアタイプは？|text/plain|セミコロンの前|文字コードと形式は別項目です。
Web|窓口の混雑|429 Retry-After: 90|再試行まで何秒？|90|Retry-After|要求数制限の待機指示です。
Web|セッション境界|sid; Secure; HttpOnly|スクリプトによるCookie読取を制限する属性は？|HttpOnly|HTTP経由に限定|Secure は暗号化通信の条件です。
Web|閲覧拒否|login OK / role=viewer / edit 403|拒否した段階は認証と認可のどちら？|認可|本人確認は済んでいる|操作権限を確認する段階です。
Web|遅い画面|render 7ms / db 312ms / cache 4ms|最長工程は？|db|最大の値|層別に測ると遅延箇所が分かります。
Logs|欠けた番号|seq 31 32 34 35|欠番は？|33|連番を確認|欠損か順序逆転か追加確認します。
Logs|再起動の理由|WARN heat / FATAL power / INFO boot|致命的な事象は？|power|FATALを見る|重要度で優先順位を付けます。
Logs|時差|UTC 02:15 / JST +9|日本時刻をHH:MMで記入|11:15|9時間加算|時系列比較ではタイムゾーンを合わせます。
Logs|重複通知|id=a id=b id=a id=c|固有イベント数は？|3|同じIDは一件|重複転送を除いて集計します。
Forensics|原本の保護|original=read-only / copy=writable|加工してよい方のラベルは？|copy|書込可能な方|原本と解析用複製を分離します。
Forensics|引継ぎの穴|A→B / C→D|Bから誰への記録が不足？|C|次の受渡人|保管履歴の連続性を確認します。
Forensics|保存先の選別|RAM / SSD / DVD|電源断で失われやすい媒体は？|RAM|揮発性|消失しやすい証拠の保全順を考えます。
Data|復元地点|full Sun / incremental Mon Tue|火曜までに必要な世代数は？|3|増分は順に適用|完全版と両日の変更が必要です。
Data|保持規程|limit 30d / age 48d|超過日数は？|18|経過と上限の差|保存期限を管理します。
Data|匿名化点検|name=*** email=aki@example.invalid|残る識別項目名は？|email|伏字のない項目|直接識別子を漏れなく確認します。
Cloud|共有範囲|policy=internal actual=public|期待される設定値は？|internal|policyを確認|実効設定と規定を比較します。
Cloud|課金監視|cpu=10 storage=65 transfer=25|最大費目は？|storage|単位はすべて同一|保管量と保持期間を点検します。
SOC|受付期限|発生 09:10 / SLA 20分|期限をHH:MMで記入|09:30|発生から加算|初動の遅れを防ぐ指標です。
SOC|影響範囲|host=x user=a / host=x user=b / host=y user=a|端末数は？|2|hostを集計|人数と台数は区別します。
SOC|収束判定|isolated=yes / restored=yes / verified=no|未完了の項目名は？|verified|no を探す|復旧後の確認まで記録します。`;
for (const [i, line] of puzzles.split("\n").entries()) {
  const [topic, title, data, prompt, answer, hint, why] = line.split("|");
  exercises.push({
    id: "ctf" + (i + 1),
    title,
    kind: "CTF Arena",
    level: "Easy",
    topic,
    os: "解析卓",
    minutes: 5,
    xp: 50,
    story: "記録を解析し、答えを LERVIA{答え} の形式で提出してください。",
    data: [data],
    file: "record.txt",
    questions: [q(prompt, "LERVIA{" + answer + "}", hint, why)],
  });
}
const cases = `消えた顧客データ|顧客表の行数が減った|名簿更新開始;import 重複判定 key=city;同一市の行を統合|誤った照合キーは？|city|同じ市には複数顧客がいます。|顧客IDで再照合
深夜のログイン|営業時間外に支店から接続|入館記録なし;端末K7 認証成功;K7 台帳閲覧|確認すべき端末は？|K7|入館状況と認証を突合します。|本人と当直記録を確認
不審なメール|経理に送金先変更依頼|受信 from=vendor;返信先=unknown;経理が保留|不一致の返信先は？|unknown|表示された差出人だけでは判断できません。|既知の連絡先で照会
停止したWebサーバー|予約サイトが停止|証明書期限到来;TLS handshake failed;予約数ゼロ|失敗した通信層の略称は？|TLS|期限と障害の開始時刻が一致します。|証明書更新と期限監視
書き換えられた設定|承認待ちの設定が反映された|申請C4 保留;deploy C4;debug 有効化|承認を確認する申請IDは？|C4|承認前の反映は変更管理の逸脱です。|承認済み版へ戻す
不明な通信|検査室から定期的な送信|計測器交換;device=M3 telemetry;M3 宛先は台帳外|通信元の機器IDは？|M3|機器交換と送信開始の関連を検証します。|送信を保留し仕様確認
消失したバックアップ|保管庫が空になった|保持期間を0日へ変更;cleanup 実行;残数0|削除を実行したジョブは？|cleanup|保持設定の変更が削除に先行しています。|削除停止と別保管先確認
大量の認証失敗|更新後に失敗が集中|連携ID更新;sync01 旧設定読込;sync01 連続失敗|更新漏れの処理は？|sync01|一括更新から漏れた連携先を確認します。|連携設定を同期
社内システム障害|全拠点で名前解決に失敗|DNS設定更新;resolver R2 停止;全拠点で名前解決不可|停止した機器は？|R2|複数拠点の共通依存先を調査します。|予備の名前解決系へ切替
複合インシデント|夜間の持出しと監視停止|session=P6 大量出力;P6 転送開始;P6 監視停止|相関を示すIDは？|P6|一連のイベントを横断して追跡します。|証拠保全と隔離を並行`;
for (const [i, line] of cases.split("\n").entries()) {
  const [title, story, trace, prompt, answer, why, fix] = line.split("|");
  const order = [
    [2, 0, 1],
    [1, 2, 0],
    [2, 1, 0],
    [0, 2, 1],
    [1, 0, 2],
  ][i % 5];
  const data = trace
    .split(";")
    .map((v, j) => "20:" + [12, 28, 43][j] + " " + v);
  exercises.push({
    kind: "Cases",
    id: "case" + (i + 1),
    title: "CASE " + String(i + 1).padStart(3, "0") + "　" + title,
    os: "証拠ボード",
    level: "Normal",
    topic: "事件調査",
    story,
    file: "timeline.log",
    minutes: 15,
    xp: 250,
    data: order.map((j) => data[j]),
    questions: [
      q(
        "証拠を早い順に接続してください",
        [0, 1, 2].map((j) => "ABC"[order.indexOf(j)]).join(""),
        "時刻を比較",
        "証拠ごとの観測時刻を正規化して並べます。",
      ),
      q(prompt, answer, story, why),
      q(
        "初動を選び、報告書を提出",
        fix,
        why,
        fix,
        [
          fix,
          ...[1, 4].map((j) => cases.split("\n")[(i + j) % 10].split("|")[6]),
        ].join("|"),
      ),
    ],
  });
}
const shifts = `棚卸しの波|PC01 AUTH FAIL ×2;PC01 AUTH OK ×1;当直がテストと確認|INFO|正常な試験|記録して終了
遅れた日報|batch 遅延;再送成功;納期内に配信済み|LOW|軽微な遅延|処理時間を経過観察
空き容量の警告|fs01 使用率85%;増加継続;業務は継続可能|MEDIUM|容量不足の予兆|計画的に容量確保
未承認の変更|app AUTH OK ×1;権限変更を検知;申請なし・影響調査中|HIGH|規定外の操作|責任者へエスカレーション
決済の全面停止|DB 書込不能;全店で決済失敗;代替系も停止|CRITICAL|全社的な業務停止|緊急対策本部へ連絡`;
for (const [i, line] of shifts.split("\n").entries()) {
  const [title, events, level, cause, fix] = line.split("|");
  exercises.push({
    kind: "SOC",
    id: "soc" + (i + 1),
    title,
    topic: "監視当番",
    level: "Normal",
    os: "SOC",
    story:
      "通知を確認し、誤検知と実害を区別してください。正常 INFO・軽微 LOW・予兆 MEDIUM・未承認 HIGH・全面停止 CRITICAL",
    minutes: 10,
    xp: 150,
    file: "alerts.log",
    data: events.split(";"),
    questions: [
      q(
        "重要度を判定",
        level,
        "最終報の業務影響を確認",
        cause,
        "INFO|LOW|MEDIUM|HIGH|CRITICAL",
      ),
      q(
        "判断の根拠は？",
        cause,
        "影響と承認状況を確認",
        cause,
        shifts
          .split("\n")
          .map((v) => v.split("|")[3])
          .join("|"),
      ),
      q(
        "対応を選び記録を提出",
        fix,
        cause,
        fix,
        shifts
          .split("\n")
          .map((v) => v.split("|")[4])
          .join("|"),
      ),
    ],
  });
}
const finals = `帳票搬送|生成 09:00 / 配信 09:03 / 到着 09:11|生成から到着まで何分？|11|開始と終了を比較|生成から到着まで全工程を測ります。
相対位置|cwd=/srv/shop/tmp / 参照先 ../config|正規化したパスは？|/srv/shop/config|親は一つ上|親のshopに戻ってconfigを参照します。
保守領域|quota=500MB / used=465MB / next=60MB|何MB不足する？|25|残量から計算|残量35MBに対して60MB必要です。
経路の切り分け|名前解決成功 / ルーター応答あり / FW deny / アプリ着信なし|遮断地点の略称は？|FW|最後の拒否記録|ファイアウォールの方針を確認します。
応答設計|本人確認済み / 閲覧権限なし / 存在を明示|拒否を表すHTTPコードは？|403|Forbidden|認証後の権限不足を示します。
監視対象|組織の受付時間 09–17 / 10時 通常 / 23時 承認なし|追加確認する時刻を数字で記入|23|時間外を確認|時間だけで不正とは断定せず本人に確認します。
監査の範囲|承認 inventory のみ / 実査 payroll, inventory|範囲を逸脱した対象は？|payroll|承認と照合|許可された対象に限定します。
一次対応|受付 07:50 / 対応 08:05 / SLA10分|期限を超えた分数は？|5|差から許容分を引く|受付から15分、許容は10分です。
異常の相関|別端末から同一IDで記録 A→svc / B→svc / C→local|複数端末で使われたIDは？|svc|矢印の後を比較|共用か想定外の利用かを確認します。
証拠の時差|端末の記録 12:43 / 端末時計が8分進む|補正後の時刻をHH:MMで記入|12:35|進みを差し引く|原本を維持し補正値を別に記録します。
復旧判断|DB復帰 13:02 / アプリ復帰 13:08 / 業務照合 13:21|業務確認完了をHH:MMで記入|13:21|照合時刻を探す|機器復帰と業務の正常化は区別します。
資産台帳|承認 eu / 稼働 eu, ap|未承認の配置先は？|ap|差分を抽出|配置先を台帳と照合します。
個人情報|仕様は表示名のみ / 応答 name, address|削除すべきフィールドは？|address|必要最小限|画面で隠すだけでは応答に残ります。
ログ配信|受信 122件 / 重複 8件 / 固有送信 120件|未着の固有件数は？|6|受信から重複を引く|固有の受信は114件です。
全体評価|停止基準 30分 / 停止 15:15 / 正常確認 16:03|停止基準を何分超過した？|18|復旧までの差|業務停止は48分です。`;
const practical =
  `配送処理の改善を優先する区間は？|配信から到着|生成から配信|到着後の保管|区間ごとの所要時間を比較|配信後の8分が最長です。
起動場所の異なるジョブから同じ設定を読む方法は？|絶対パスを指定|現在地の名前だけ指定|毎回親へ移動|起点の変化を考える|絶対パスは現在位置に依存しません。
ジョブ実行前に30MB解放した後の残量は？|5MB|25MB|35MB|必要分と解放分を比較|不足分25MBを補って5MB残ります。
最初に確認する資料は？|通信許可ルールの変更履歴|DBの処理件数|ブラウザの配色|拒否を記録した機器を確認|境界機器の変更と業務要件を照合します。
閲覧拒否時に返す内容は？|必要最小限のエラー情報|対象の個人情報|管理用の内部ログ|不要な情報の露出を避ける|権限のない受信者にデータを渡さない設計です。
当直の作業だったと連絡が入った。次の確認は？|承認票と担当者の記録を照合|連絡だけで終了|全件を不正と判定|裏付けになる資料を選ぶ|複数の記録で正当性を確認します。
範囲外の記録を見つけた。適切な初動は？|閲覧を止め責任者へ報告|全件を複製|監査範囲を独断で追加|許可された作業を確認|範囲の再承認まで取得を控えます。
受付から5分で未着手を通知する設定では何時に通知する？|07:55|08:00|08:05|対応開始時刻ではなく受付が起点|余裕を持った引き継ぎで遅延を減らします。
異常の判定に必要な追加資料は？|当該IDの許可端末一覧|端末の画面解像度|ログの行数だけ|想定された利用範囲を確認|複数利用が許可された業務かどうかを照合します。
時刻補正を報告する手順は？|原時刻と補正根拠を併記|原本を上書き|補正値だけ記載|追試できる状態を保つ|原本の証拠性を維持します。
アプリ復帰から業務照合までの時間は？|13分|19分|6分|機器と業務を区別|13時08分から21分まで照合に要しています。
未承認の配置先が見つかった際に残すべき証跡は？|配置履歴と対象データ範囲|担当者の印象|月額だけ|変更の影響を把握する|時刻と対象を保全して説明可能にします。
修正後の確認箇所は？|応答本文の項目一覧|画面の非表示属性だけ|フォントサイズ|受信者に届く範囲を確認|サーバー側の出力から除去されたか確認します。
未着分を追跡する方法は？|送受信の固有IDを突合|行数だけ合わせる|再送前に履歴を消去|重複を区別する|欠落したIDだけを特定できます。
次回の復旧訓練で測るべき項目は？|停止から業務正常確認まで|起動ボタンを押すまで|報告書の文字数|業務への影響を基準にする|機器が起動しても正常確認まで業務は再開できません。`.split(
    "\n",
  );
finals.split("\n").forEach((row, i) => {
  const [label, data, prompt, answer, hint, why] = row.split("|");
  const [task, correct, b, c, tip, reason] = practical[i].split("|");
  exercises.push({
    id: "exam" + i,
    kind: "Certification",
    title: paths[i] + " 修了試験",
    os: "試験室",
    level: "修了",
    topic: label,
    xp: 100,
    minutes: 5,
    story: "制限時間内に記録を照合してください。誤答またはヒントで減点します。",
    file: "exam.log",
    data: [data],
    questions: [
      q(prompt, answer, hint, why),
      q(task, correct, tip, reason, [correct, b, c].join("|")),
    ],
  });
});
