# STUDY CYBER ACADEMY — 不足機能・セキュリティ強化 実装プロンプト

## 1. 現状分析（システムに足りないもの）

現在の `STUDY CYBER ACADEMY` は学習コンテンツ（Linux基礎・CTF・Virtual Cyber Lab・Tools Lab・Academy V2）が非常に充実している一方、**ユーザー登録・認証フロー・アカウント管理・HTTP/APIセキュリティ**に以下の不足とリスクがある。

### A. ユーザー登録・認証フローの不足
1. **パスワード確認入力 (`password_confirm`) の欠如**: 新規登録・パスワード再設定時に1回しか入力させないため、タイプミスによるロックアウトが発生しやすい。
2. **パスワード強度ポリシーと可視化 UI の欠如**: `minLength={8}` のみで、空白のみのパスワードや単純な文字列を弾けず、上限長（DoS対策）や強度インジケーターもない。
3. **利用規約・プライバシーポリシーおよび同意チェックの欠如**: `/terms`・`/privacy` ページが存在せず、新規登録時の同意取得（特にサイバーセキュリティ演習における外部攻撃禁止・実データ入力禁止の明文化）がない。
4. **二重送信防止・パスワード表示切替・確認メール再送の欠如**: 送信中 (`busy`) のボタン無効化がなく、メール確認待ち時に確認メールを再送する導線 (`resend`) がない。
5. **エラーメッセージの英語露出とアカウント列挙リスク**: Supabase の生エラーメッセージをそのまま表示しており、日本語UIに不整合かつ登録済みメールアドレスの存在推測（User Enumeration）につながる。
6. **アカウント管理・セキュリティ設定の不足**: ログイン後に「パスワード変更」「登録メールアドレス確認」「ローカルキャッシュ削除」「アカウント削除（退会）」を行う手段がない。

### B. セキュリティ面の不足
1. **HTTP セキュリティヘッダー未設定 (`next.config.mjs`)**: `X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`, `Permissions-Policy`, `Strict-Transport-Security`, `Content-Security-Policy` が未設定で、`X-Powered-By: Next.js` も露出している。
2. **API ルートの防御の不統一**:
   - `/api/grade` のみ簡易レート制限があり、`/api/labs`, `/api/tools`, `/api/v2` にはレート制限がない。
   - `/api/tools`, `/api/v2` にはリクエストボディサイズ上限チェックがない。
   - `content-length` ヘッダーのみに依存しており、実ボディバイト数の検証が不足している。
   - `Authorization` ヘッダーを `.slice(7)` で無検証スライスしており、`Bearer ` プレフィックスの厳密検証がない。
3. **タイミング攻撃耐性の欠如**: `/api/grade` のチケット署名および CTF フラグ比較に `===` を使用しており、`crypto.timingSafeEqual` を使用していない。
4. **アカウント削除 API の欠如**: ユーザーが自己完結で退会できる安全な認証付きエンドポイント (`DELETE /api/account`) がない。

---

## 2. 実行プロンプト

以下の要件をすべて満たすように実装・テスト・検証を行うこと。

1. **共通バリデーション & エラーマッピング (`lib/auth-validation.ts`)**
   - 表示名バリデーション（前後空白除去、1〜50文字、制御文字禁止、空白のみ拒否）。
   - パスワードポリシー検証（8〜128文字、英字・数字を各1文字以上必須、前後空白禁止）と強度スコア算出（弱い / 普通 / 強い）。
   - メールアドレス形式の基本検証と正規化。
   - Supabase 認証エラーの日本語化とアカウント列挙対策（ログイン失敗・パスワード再設定時に登録有無を漏らさない文言へ統一）。

2. **サーバー共通セキュリティユーティリティ (`lib/server-security.ts`)**
   - 厳密な `Bearer <token>` 抽出関数 (`extractBearerToken`)。
   - クライアント IP 抽出（`x-real-ip` / `x-forwarded-for` 先頭）とメモリ上限付きスライディング/固定ウィンドウ型レート制限 (`checkRateLimit`)。
   - 実バイト長ベースでの安全な JSON ボディ読み込み (`readJsonBody`)。
   - `crypto.timingSafeEqual` による定数時間文字列比較 (`safeEqual`)。
   - `Origin` / `Host` 整合性チェック (`isAllowedOrigin`)。

3. **HTTP セキュリティヘッダー設定 (`next.config.mjs`)**
   - `poweredByHeader: false` を設定。
   - 全ルートに `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy`, `Strict-Transport-Security`, およびアプリ機能（Supabase・xterm・React Flow）を壊さない `Content-Security-Policy` を付与。

4. **全 API ルートのセキュリティ強化 + アカウント削除 API**
   - `/api/grade`, `/api/labs`, `/api/tools`, `/api/v2` に共通レート制限・実バイト上限・厳密 Bearer 抽出・Origin 検証を適用。
   - `/api/grade` の署名・FLAG 比較に `safeEqual` を適用。
   - `app/api/account/route.ts` (`DELETE`) を新設し、認証済み非匿名ユーザー本人の明示確認 (`confirm: "DELETE"`) によりアカウント削除を実行できるようにする。

5. **ユーザー登録・認証 UI・アカウント設定・規約ページの実装**
   - `app/terms/page.tsx`（利用規約：シミュレーション専用・外部攻撃禁止・実認証情報入力禁止を含む）および `app/privacy/page.tsx`（プライバシーポリシー）を作成し、ランディングページと登録モーダルからリンクする。
   - `app/page.tsx` の認証モーダルを強化：
     - 新規登録・新しいパスワード設定に「パスワード（確認）」フィールド追加
     - パスワード表示/非表示切替ボタン、強度インジケーター、`autoComplete` 属性追加
     - 新規登録に「利用規約・プライバシーポリシーへの同意」チェックボックス追加
     - 送信中 (`busy`) の二重送信防止
     - メール確認待ち時の「確認メールを再送」ボタン追加、`emailRedirectTo` 指定
     - 日本語化された安全なエラーメッセージ表示
   - ログイン後の「設定」画面に「アカウント・セキュリティ」セクションを追加（登録メール確認、パスワード変更、確認付きアカウント削除）。

6. **テストと検証**
   - `tests/security.test.ts` を追加し、パスワード検証・強度・表示名検証・エラーマッピング・Bearer抽出・定数時間比較・レート制限・JSONサイズ制限・Origin検証を網羅的にテスト。
   - `tests/signup.mjs` を新UI（パスワード確認・利用規約同意）に対応。
   - `eslint`, `tsc --noEmit`, `vitest run`, `next build` がすべてエラーなく通過することを確認する。
