# Supabase と Vercel

## V2 の導入

新規環境では supabase/migrations の 001 から 011 までを番号順に SQL Editor で適用します。既存環境ではバックアップ後、未適用のファイルだけを検証用プロジェクトで実行してください。

- 011_study_brand.sql は既存のツール教材20の問題文と正解を STUDY 表記に更新します。
- 004_tools.sql と 005_visualizer.sql は既存教材用です。
- 006_academy_v2.sql は会員の採点済み状態を保存します。Vercel では NEXT_PUBLIC_SUPABASE_URL、NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY、サーバー専用の SUPABASE_SECRET_KEY と LAB_SESSION_SECRET を環境ごとに設定します。署名鍵はデプロイ間で固定します。変更すると既存のゲスト記録は読めなくなります。
- 007_workspaces.sql は招待制グループと研修課題の共有用です。運用前に検証用の別アカウントで招待、権限変更、別組織の読み書き拒否を確認します。参加者にはメンバー識別子と指定課題の進捗が共有されます。
- サーバー専用の LAB_PREVIOUS_CERT_SECRET は旧鍵で発行した修了証の検証用です。ゲスト保存状態には適用されません。
- 010_academy_signals.sql は supabase_realtime 公開セットへの追加を含みます。会員本人にだけ更新版番号と再取得用の識別子を配信します。別ブラウザで進捗・共有メモ・除名の反映と非所属アカウントへの通知がないことを確認してください。
- 008_workspace_lifecycle.sql で退会・除名・アーカイブを追加します。退会と除名はそのメンバーの共有メモも削除し、招待コードを更新します。アーカイブはワークスペースを残してアクセスを停止します。009_team_competition.sql は所属チーム限定で初回CTFの週次・4週集計を提供します。検証DBで別チームのアクセス拒否と招待の失効をテストしてから使用してください。
- Vercel でこのディレクトリをルート、Next.js をフレームワーク、pnpm build をビルドに設定し、環境変数反映後にプレビューで /v2 を開きます。マシンの再挑戦、進捗復元、チーム分離の検証後に公開判断を行います。

## Virtual Cyber Lab の追加設定

- 001、002 の後に supabase/migrations/003_virtual_lab.sql を一度だけ適用します。既存DBでは未適用の移行だけを実行します。003は既存rankingビューを更新するので、検証環境で既存の報酬との合算・再挑戦時の重複防止を確認してください。
- LAB_SESSION_SECRET はサーバー専用です。デプロイ先で32バイト以上のランダム値を生成して全インスタンスで同じ値を設定します。Git に保存せず、NEXT_PUBLIC_ を付けないでください。この作業環境では .env.local に設定済みです。未設定時はサーバー側のSupabase秘密鍵、その値もなければ一時鍵を使用します。鍵を変えると旧ゲストセッションを検証できません。
- /labs と /labs?room=1 で起動・回答・再開を確認し、/admin/labs は管理者だけに教材の操作が許可されることを確認します。各アカウントで他者の状態や非公開教材を取得できないことを検証してください。外部公開前にリクエスト頻度・同時利用・バックアップを確認してください。

## 基本セットアップ
1. 新規の検証用 Supabase プロジェクトで SQL Editor から supabase/migrations/001_academy.sql を一度実行し、次に supabase/migrations/002_learning.sql、supabase/migrations/003_virtual_lab.sql、004〜010の各移行、最後に supabase/seed.sql を適用します。
すでに001を適用済みの場合は、バックアップ後に002〜010の未適用分を適用します。002では報酬IDの範囲を拡張し、監査テーブル、ロール変更関数、非公開の learning-backups バケットを作成します。

2. .env.local がない場合のみ .env.example から作成します。既存のセッション鍵は維持します。NEXT_PUBLIC_SUPABASE_URL と NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY、サーバー専用 SUPABASE_SECRET_KEY を同一プロジェクトから設定します。NEXT_PUBLIC_APP_URL は配信元の予定値です。再設定の戻り先には現在の origin を使用します。
3. Auth でメール認証を設定し、Site URL と許可リダイレクト先に実際に使うオリジンを設定します。登録・確認メール・再設定・再ログインを確認します。
4. 管理者が必要な場合は SQL Editor で本人確認したUUIDだけに対し次を実行します。
```sql
update public.profiles set role='admin' where id='<確認済みのUUID>'::uuid;
```
5. 2人のテストユーザーで他人の履歴が見えず、一般アカウントで権限・報酬・非公開教材を変更できないことを確認します。再挑戦で報酬行が増えないこと、補足教材の公開設定、ランキングを確認します。
6. Vercel にリポジトリを取り込み、Next.js、Node.js 24、pnpm install --frozen-lockfile と pnpm build を使用します。環境変数を Preview と Production で分離し、Preview で上記の確認を繰り返します。静的エクスポートでは採点APIを利用できません。
7. 公開前にAPIの負荷対策、採点の誤受理試験、認証設定、バックアップとロールバック手順を確認し、公開承認後に Production へ反映します。今回は外部プロジェクト作成・SQL適用・公開は行っていません。
