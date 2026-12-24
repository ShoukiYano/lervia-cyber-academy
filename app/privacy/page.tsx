import Link from "next/link";

export const metadata = {
  title: "プライバシーポリシー | STUDY CYBER ACADEMY",
};

export default function PrivacyPage() {
  return (
    <main className="legal">
      <div className="tag">LEGAL / PRIVACY POLICY</div>
      <h1>プライバシーポリシー</h1>
      <p>
        STUDY CYBER ACADEMY（以下「本サービス」）は、利用者の個人情報を適切に保護し、以下の方針に従って取り扱います。
      </p>

      <article>
        <h2>1. 取得する情報</h2>
        <ul>
          <li>会員登録時に提供されるメールアドレスおよび表示名（ニックネーム）</li>
          <li>学習進捗、獲得XP、仮想ラボおよび演習のクリア記録、表示設定</li>
          <li>セキュリティ確保および不正利用防止のためのアクセス制御情報（一時的なレート制限判定など）</li>
        </ul>

        <h2>2. 利用目的</h2>
        <ul>
          <li>本人認証、ログイン維持、パスワード再設定などのアカウント管理</li>
          <li>学習履歴・XP・クラウドバックアップの保存および復元</li>
          <li>不正アクセスや過剰リクエストの防止、サービス品質の維持・改善</li>
        </ul>

        <h2>3. 第三者提供および外部サービス</h2>
        <p>
          法令に基づく場合を除き、利用者の同意なく個人情報を第三者へ提供しません。認証およびデータ保管には Supabase 等のクラウド基盤を使用します。
        </p>

        <h2>4. データの管理と削除</h2>
        <p>
          利用者はログイン後の「設定」画面から、表示名の変更、パスワード変更、およびアカウント削除（退会）を行うことができます。アカウント削除時には、サーバー上に保存された認証情報および関連学習データが削除されます。
        </p>

        <h2>5. 入力データに関するご注意</h2>
        <p>
          演習用の仮想端末・報告書・共有メモには、実在の個人情報や機密情報を入力しないでください。
        </p>
      </article>

      <div className="row wrap" style={{ marginTop: 20 }}>
        <Link href="/">トップへ戻る</Link>
        <Link href="/terms">利用規約</Link>
      </div>
    </main>
  );
}
