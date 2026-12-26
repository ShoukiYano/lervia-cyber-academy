export type DiagnosticQuestion = {
  id: string;
  topic: string;
  question: string;
  choices: string[];
  answer: number;
  explanation: string;
};

export type OnboardingStep = {
  id: number;
  code: string;
  title: string;
  duration: string;
  summary: string;
  lectureTitle: string;
  lecturePoints: string[];
  actionLabel: string;
  href: string;
};

export const DIAGNOSTIC_QUESTIONS: DiagnosticQuestion[] = [
  {
    id: "q1",
    topic: "Linux 基本",
    question: "Linux 端末で「いま自分がどのフォルダ（ディレクトリ）にいるか」を確認するコマンドはどれ？",
    choices: ["pwd", "rm", "chmod", "ping"],
    answer: 0,
    explanation:
      "pwd（Print Working Directory）は現在の作業場所を表示します。迷子になったらまず pwd と ls を打つのが基本です。",
  },
  {
    id: "q2",
    topic: "ネットワーク",
    question: "Web サイト（HTTPS）の通信で標準的に使われるポート番号はどれ？",
    choices: ["22", "53", "443", "3389"],
    answer: 2,
    explanation:
      "443番は HTTPS、80番は HTTP、22番は SSH、53番は DNS です。ポート番号は「サーバー内のどの窓口（サービス）か」を区別します。",
  },
  {
    id: "q3",
    topic: "権限管理",
    question: "Linux で一般ユーザーが管理者（root）権限でコマンドを実行するときに使う仕組みは？",
    choices: ["grep", "sudo", "curl", "cat"],
    answer: 1,
    explanation:
      "sudo（Superuser Do）は許可された操作だけを管理者権限で実行します。sudo の設定ミスは権限昇格（Root Flag）の典型的な原因になります。",
  },
  {
    id: "q4",
    topic: "Web セキュリティ",
    question: "HTTP 応答ステータスコード「403 Forbidden」が意味する状態は？",
    choices: [
      "正常に取得できた",
      "ファイルが存在しない",
      "アクセス権限がなく拒否された",
      "サーバーが停止している",
    ],
    answer: 2,
    explanation:
      "200=成功、403=権限なし拒否、404=未検出、503=一時利用不可です。アクセス制御の監査で必ず見分けます。",
  },
  {
    id: "q5",
    topic: "インシデント対応",
    question: "不審なアクセスが疑われる際、最初に取るべき安全な行動として最も適切なのは？",
    choices: [
      "ログを削除して容量を空ける",
      "証跡（ログ・設定）を保全して時系列を確認する",
      "すぐ本番サーバーを再インストールする",
      "自分の個人パスワードでログインして試す",
    ],
    answer: 1,
    explanation:
      "実務では原因究明と再発防止のため、まず原本の証跡を保全し、時刻を合わせて事実を整理することが最優先です。",
  },
];

export const ONBOARDING_STEPS: OnboardingStep[] = [
  {
    id: 1,
    code: "STEP 01",
    title: "3分スキル診断（現在地の確認）",
    duration: "約3分",
    summary:
      "IT・セキュリティ未経験でも大丈夫です。5問の簡単なチェックで、今の理解度を確認します（間違えても減点はありません）。",
    lectureTitle: "この研修で身につくこと",
    lecturePoints: [
      "黒い画面（Linux 端末）を怖がらずにファイル・ログ・設定を調べられるようになる",
      "「なぜ設定ミスが危険なのか」と「どう直せば安全か」をセットで説明できるようになる",
      "すべてブラウザ内の安全な隔離環境で完結するため、自分の PC を壊す心配はありません",
    ],
    actionLabel: "下の診断を受ける",
    href: "#diagnostic",
  },
  {
    id: 2,
    code: "STEP 02",
    title: "Linux 基本操作（最初の6問）",
    duration: "約45分",
    summary:
      "ls / cd / cat / grep など、現場で毎日使う基本コマンドを1つずつ手を動かして覚えます。",
    lectureTitle: "3分ミニ講義：ターミナルとパスの考え方",
    lecturePoints: [
      "フォルダ構造は「/（ルート）」を頂点にした木構造です（例: /var/www/html）",
      "困ったら「pwd（現在地）→ ls -a（隠しファイル込み一覧）→ cat（中身を読む）」の3手順で調査します",
      "ファイル名の先頭が「.」のファイル（.env など）は通常表示されないため ls -a が必須です",
    ],
    actionLabel: "Linux 基礎ミッションを始める",
    href: "/?section=3",
  },
  {
    id: 3,
    code: "STEP 03",
    title: "仮想ラボ（2台構成のネットワーク演習）",
    duration: "約2時間",
    summary:
      "「操作用マシン（Study Box）」から「調査対象（Lab Machine）」へ接続し、実務に近い構成で調査手順を学びます。",
    lectureTitle: "3分ミニ講義：操作端末とターゲットの関係",
    lecturePoints: [
      "セキュリティ業務では、自分の調査用端末からネットワーク越しに対象サーバーを点検します",
      "IP アドレスは「住所」、ポート番号は「建物の部屋番号（80=Web, 22=SSH）」のイメージです",
      "まずは Room 1 で2台を起動して接続確認を行い、ファイル・Web応答を読み取る流れを掴みましょう",
    ],
    actionLabel: "仮想ラボ Room 1 を開く",
    href: "/labs?room=1",
  },
  {
    id: 4,
    code: "STEP 04",
    title: "セキュリティツール読解（Tools Lab）",
    duration: "約2時間",
    summary:
      "Nmap・Wireshark・Hydra などの定番ツールが出力する「結果の読み方」と「防御策」を学びます。",
    lectureTitle: "3分ミニ講義：ツールは『見つける道具』、大事なのは『読み解く力』",
    lecturePoints: [
      "Nmap の open 表示＝即危険ではなく、「公開承認されているサービスか」を台帳と照合します",
      "認証ログの連続失敗を見たら、時間帯と対象アカウントを絞って影響範囲を特定します",
    ],
    actionLabel: "Tools Lab を開く",
    href: "/tools",
  },
  {
    id: 5,
    code: "STEP 05",
    title: "実践マシン攻略（User Flag → Root Flag）",
    duration: "約4時間〜",
    summary:
      "TryHackMe / Hack The Box 形式の実践マシンに挑戦。ブラウザ内端末から初期調査（User）と権限境界（Root）の2段階をクリアします。",
    lectureTitle: "3分ミニ講義：2段階フラグ（User / Root）の意味",
    lecturePoints: [
      "Stage 1（User Flag）：公開設定やバックアップ不備など『最初の侵入入口』を発見するフェーズ",
      "Stage 2（Root Flag）：sudoers・cron・権限設定ミスなど『管理者権限へ至る弱点』を特定するフェーズ",
      "クリア後に解放される「防御・ハードニング対策ガイド」まで読むことで実務力が定着します",
    ],
    actionLabel: "実践マシン (30台) に挑戦",
    href: "/machines",
  },
];

export type DiagnosticResult = {
  answers: Record<string, number>;
  score: number;
  total: number;
  completedAt: number;
};

export const POST_TEST_QUESTIONS: DiagnosticQuestion[] = [
  {
    id: "p1",
    topic: "Linux 調査",
    question: "「.env」のような隠しファイルも含めてフォルダ内をすべて確認するためのコマンドは？",
    choices: ["ls -a", "pwd -a", "cat -h", "cd .."],
    answer: 0,
    explanation:
      "先頭がドット（.）のファイルは通常の ls では隠れます。設定漏れの調査では ls -a が基本です。",
  },
  {
    id: "p2",
    topic: "ネットワーク監査",
    question: "nmap の結果で「9100/tcp open print」と表示されたとき、実務で最初に確認すべきことは？",
    choices: [
      "open なので無条件でサーバーを電源断する",
      "公開承認台帳と照合し、本来不要なサービスが開いていないか確認する",
      "ポート番号を 9101 に変えれば安全になる",
      "何もしなくてよい",
    ],
    answer: 1,
    explanation:
      "open 表示自体が即攻撃ではなく、「公開承認されているか」を台帳と照合し、不要な窓口を閉じるのが防御の基本です。",
  },
  {
    id: "p3",
    topic: "権限昇格の防御",
    question: "sudoers に一般ユーザーから書き換え可能なスクリプトが NOPASSWD で登録されていた場合の対策は？",
    choices: [
      "スクリプトを chmod 777 にする",
      "不要な NOPASSWD を外し、スクリプトの所有者を root・書き込み権限を root のみに限定する",
      "ファイル名を隠しファイルに変える",
      "パスワードを8文字から7文字に短くする",
    ],
    answer: 1,
    explanation:
      "一般ユーザーが書き換えられるファイルを root 権限で実行できると権限昇格に直結します。最小権限と所有者保護が必須です。",
  },
  {
    id: "p4",
    topic: "Web 設定監査",
    question: "Web 公開ディレクトリ（/var/www/html）に backup.conf や .env を置いたままにすると何が危険か？",
    choices: [
      "ページの文字サイズが変わる",
      "外部から直接ダウンロードされ、認証情報や内部設定が漏洩する",
      "SSH のポート番号が自動で変わる",
      "特に危険はない",
    ],
    answer: 1,
    explanation:
      "設定ファイルやバックアップは公開ドキュメントルート外へ配置し、アクセス制御を徹底する必要があります。",
  },
  {
    id: "p5",
    topic: "コンテナ・クラウド分離",
    question: "アプリ用コンテナへホストの /var/run/docker.sock をマウントすべきでない理由は？",
    choices: [
      "コンテナの起動が少し遅くなるから",
      "コンテナ内からホスト全体の管理者権限と同等の操作ができてしまうから",
      "ファイル名が長すぎるから",
      "HTTP 404 が出るから",
    ],
    answer: 1,
    explanation:
      "docker.sock へのアクセスはホストの root 権限とほぼ同等です。アプリコンテナには絶対に必要な権限だけを与えます。",
  },
];

export function scoreQuestions(
  questions: DiagnosticQuestion[],
  answers: Record<string, number>,
): DiagnosticResult {
  let score = 0;
  for (const q of questions) {
    if (answers[q.id] === q.answer) score += 1;
  }
  return {
    answers,
    score,
    total: questions.length,
    completedAt: Date.now(),
  };
}

export function scoreDiagnostic(
  answers: Record<string, number>,
): DiagnosticResult {
  return scoreQuestions(DIAGNOSTIC_QUESTIONS, answers);
}

export function scorePostTest(
  answers: Record<string, number>,
): DiagnosticResult {
  return scoreQuestions(POST_TEST_QUESTIONS, answers);
}

export function recommendTrackMessage(score: number): string {
  if (score <= 2) {
    return "完全未経験スタートに最適です！STEP 02 の「Linux 基本操作」から1問ずつ順番に進めましょう。";
  }
  if (score <= 4) {
    return "基礎知識がしっかりあります。STEP 02 を軽く復習しつつ、STEP 03 の「仮想ラボ」へ進みましょう。";
  }
  return "基礎はバッチリです！STEP 03 の仮想ラボ、または STEP 05 の「実践マシン (30台)」へすぐ挑戦できます。";
}
