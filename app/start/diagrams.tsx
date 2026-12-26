"use client";

export function StepDiagram({ stepId }: { stepId: number }) {
  if (stepId === 2) {
    return (
      <svg
        viewBox="0 0 640 180"
        role="img"
        aria-label="Linux ディレクトリ木構造の図解"
        style={{
          width: "100%",
          maxWidth: 640,
          background: "#081220",
          border: "1px solid #203652",
          borderRadius: 10,
          margin: "10px 0",
        }}
      >
        <rect x="255" y="14" width="130" height="34" rx="8" fill="#13335c" stroke="#41dfff" />
        <text x="320" y="36" textAnchor="middle" fill="#eaf2ff" fontSize="13" fontWeight="bold">
          /（ルート：頂点）
        </text>
        <line x1="320" y1="48" x2="115" y2="90" stroke="#3b6ea5" strokeWidth="2" />
        <line x1="320" y1="48" x2="320" y2="90" stroke="#3b6ea5" strokeWidth="2" />
        <line x1="320" y1="48" x2="525" y2="90" stroke="#3b6ea5" strokeWidth="2" />

        <rect x="25" y="90" width="180" height="72" rx="8" fill="#0f2136" stroke="#2f5682" />
        <text x="115" y="114" textAnchor="middle" fill="#41dfff" fontSize="13" fontWeight="bold">
          /home/student
        </text>
        <text x="115" y="136" textAnchor="middle" fill="#b8cde6" fontSize="11">
          自分の作業部屋（~）
        </text>
        <text x="115" y="152" textAnchor="middle" fill="#7fa2c9" fontSize="10">
          pwd で確認 / ls -a で隠し表示
        </text>

        <rect x="230" y="90" width="180" height="72" rx="8" fill="#0f2136" stroke="#2f5682" />
        <text x="320" y="114" textAnchor="middle" fill="#48f79a" fontSize="13" fontWeight="bold">
          /var/www/html
        </text>
        <text x="320" y="136" textAnchor="middle" fill="#b8cde6" fontSize="11">
          Web 公開ファイル置き場
        </text>
        <text x="320" y="152" textAnchor="middle" fill="#7fa2c9" fontSize="10">
          backup.conf や .env に注意
        </text>

        <rect x="435" y="90" width="180" height="72" rx="8" fill="#0f2136" stroke="#2f5682" />
        <text x="525" y="114" textAnchor="middle" fill="#ffbd48" fontSize="13" fontWeight="bold">
          /etc/sudoers.d
        </text>
        <text x="525" y="136" textAnchor="middle" fill="#b8cde6" fontSize="11">
          システム設定・権限ルール
        </text>
        <text x="525" y="152" textAnchor="middle" fill="#7fa2c9" fontSize="10">
          cat で設定内容を監査
        </text>
      </svg>
    );
  }

  if (stepId === 3) {
    return (
      <svg
        viewBox="0 0 640 170"
        role="img"
        aria-label="IPアドレスとポート番号の図解"
        style={{
          width: "100%",
          maxWidth: 640,
          background: "#081220",
          border: "1px solid #203652",
          borderRadius: 10,
          margin: "10px 0",
        }}
      >
        <rect x="20" y="42" width="170" height="86" rx="10" fill="#112b48" stroke="#41dfff" />
        <text x="105" y="72" textAnchor="middle" fill="#eaf2ff" fontSize="13" fontWeight="bold">
          あなたの操作端末
        </text>
        <text x="105" y="94" textAnchor="middle" fill="#41dfff" fontSize="12">
          Study Box
        </text>
        <text x="105" y="114" textAnchor="middle" fill="#9db1cb" fontSize="11">
          nmap / curl / ssh
        </text>

        <line x1="190" y1="85" x2="320" y2="85" stroke="#48f79a" strokeWidth="2.5" strokeDasharray="6 4" />
        <text x="255" y="74" textAnchor="middle" fill="#48f79a" fontSize="11">
          隔離ネットワーク
        </text>

        <rect x="320" y="18" width="298" height="134" rx="10" fill="#0f2136" stroke="#ffbd48" />
        <text x="469" y="42" textAnchor="middle" fill="#ffbd48" fontSize="13" fontWeight="bold">
          調査対象サーバー（住所 = IP: 10.10.42.x）
        </text>
        <rect x="340" y="56" width="120" height="36" rx="6" fill="#173454" stroke="#41dfff" />
        <text x="400" y="79" textAnchor="middle" fill="#eaf2ff" fontSize="12">
          22番: SSH 窓口
        </text>
        <rect x="478" y="56" width="120" height="36" rx="6" fill="#173454" stroke="#48f79a" />
        <text x="538" y="79" textAnchor="middle" fill="#eaf2ff" fontSize="12">
          80番: Web 窓口
        </text>
        <text x="469" y="122" textAnchor="middle" fill="#b8cde6" fontSize="11">
          ポート番号 ＝ 建物の中の「部屋番号（サービス）」
        </text>
        <text x="469" y="140" textAnchor="middle" fill="#7fa2c9" fontSize="10">
          不要な部屋が開いていないかを調べるのが監査の第一歩
        </text>
      </svg>
    );
  }

  if (stepId === 5) {
    return (
      <svg
        viewBox="0 0 640 160"
        role="img"
        aria-label="User FlagとRoot Flagの2段階権限境界の図解"
        style={{
          width: "100%",
          maxWidth: 640,
          background: "#081220",
          border: "1px solid #203652",
          borderRadius: 10,
          margin: "10px 0",
        }}
      >
        <rect x="16" y="34" width="180" height="92" rx="10" fill="#102a42" stroke="#41dfff" />
        <text x="106" y="60" textAnchor="middle" fill="#41dfff" fontSize="13" fontWeight="bold">
          Stage 1: User Flag
        </text>
        <text x="106" y="82" textAnchor="middle" fill="#eaf2ff" fontSize="11">
          初期侵入の入口を発見
        </text>
        <text x="106" y="102" textAnchor="middle" fill="#9db1cb" fontSize="10">
          設定露出・公開不備・ログ
        </text>

        <text x="214" y="85" textAnchor="middle" fill="#48f79a" fontSize="20">
          →
        </text>

        <rect x="232" y="34" width="180" height="92" rx="10" fill="#321728" stroke="#ff6684" />
        <text x="322" y="60" textAnchor="middle" fill="#ff6684" fontSize="13" fontWeight="bold">
          Stage 2: Root Flag
        </text>
        <text x="322" y="82" textAnchor="middle" fill="#eaf2ff" fontSize="11">
          管理者権限への境界を監査
        </text>
        <text x="322" y="102" textAnchor="middle" fill="#e5b4be" fontSize="10">
          sudoers・cron・SUID・IAM
        </text>

        <text x="430" y="85" textAnchor="middle" fill="#48f79a" fontSize="20">
          →
        </text>

        <rect x="448" y="34" width="176" height="92" rx="10" fill="#0d2b20" stroke="#48f79a" />
        <text x="536" y="60" textAnchor="middle" fill="#48f79a" fontSize="13" fontWeight="bold">
          防御・ハードニング
        </text>
        <text x="536" y="82" textAnchor="middle" fill="#eaf2ff" fontSize="11">
          再発防止策を習得
        </text>
        <text x="536" y="102" textAnchor="middle" fill="#9de3be" fontSize="10">
          実務で直せる力を定着
        </text>
      </svg>
    );
  }

  return null;
}
