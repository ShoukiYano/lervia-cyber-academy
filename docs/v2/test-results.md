# V2 検証結果

## 夜明けの配送網

- Vitest 17ファイル337件、tsc --noEmit、ESLint（app lib src）、Next.js本番ビルド成功。
- 未着警報、保全番号の不一致、記録重複、時計差による順序間違い、受け渡し番号だけ一致する別の宛先、先行する復旧確認、誤った受領番号、別タブの古い更新を検証。既存3当番の共通テストと、新しい共同調査専用のテストを分離。
- Chromeで tests/correlation.mjs、manual.mjs、duty-fleet.mjs、duty.mjs、v2.mjs（TEST_EXAM=1）成功。3端末の記録取得、保全後の再読込、誤った順序の差し戻し、発端の手動復旧、2拠点の受領確認、全件完了、報告書ダウンロード、390px幅、合格表示を確認。
- ゲスト環境で検証。会員用のSupabase接続は未検証。

## SOC当番の端末実技

- Vitest 16ファイル334件、tsc --noEmit、ESLint（app lib src）、Next.js本番ビルド成功。
- 全18件の保全と判定、全6件を手動で完了する当番、別件への並行派遣、起動前の確認拒否、複数の滞留処理、再発・再隔離、実技の合格条件を検証。
- Chromeで tests/manual.mjs、duty.mjs、duty-fleet.mjs、range.mjs、v2.mjs（TEST_EXAM=1）成功。手動対応のブラウザ検証は月末の A-102 で実施。端末で証拠番号を読み、保全・原因特定・隔離、再読込、修復、再照合、検証、予防策未適用による再発、再復旧、完了、Linux Administrator 合格表示を確認。390px幅での横あふれなし。
- ゲスト環境で確認。会員用DBは未接続。

## 当番・機器連携版

- Vitest 15ファイル311件、tsc --noEmit、ESLint（app lib src）、Next.js本番ビルド成功。
- 18警報すべてで当番の構成データと端末ファイルを照合。待ち時間・後回し・誤検知扱い・誤派遣・隔離・復帰・上流停止時のアクセス・通常構成の保存を検証。
- Chromeで tests/duty-fleet.mjs、duty.mjs、range.mjs、v2.mjs（TEST_EXAM=1）成功。A-102 の構成図、Blackout 端末の cat、隔離、再読み込み、別タブでの波及確認、復旧、通常構成の切り替え、390px幅を確認。全当番を完了し、始業前の A-106 で誤った経路の再判定と正しい証拠保全、Network Fundamentals 合格表示を確認。
- ゲスト環境での確認。Supabase 接続情報がないため会員の実DB検証は未実施。

## 同時多発アラート当番版

- Vitest 14ファイル286件、tsc --noEmit、ESLint（app lib src）、Next.js本番ビルド成功。
- 3シナリオの満点経路、未着警報の拒否、二重派遣の拒否、誤検知確認と派遣の並行、見逃しの再通報、期限超過、優先順位逆転、版の不一致を確認。
- Chromeで tests/duty.mjs、soc.mjs、cascade.mjs、v2.mjs（TEST_EXAM=1）成功。当番の全3シナリオ、再読み込み、実技合格の表示、画面をまたぐ通知設定、390px幅を確認。ゲスト当番で外部HTTP通信なし。
- Supabase接続が必要な会員検証は未実施。

## SOC連携版

- Vitest 13ファイル279件、tsc --noEmit、ESLint（app lib src）、Next.js本番ビルド成功。
- 8社の根拠・原因照合、早すぎる提出、重複根拠、監視停止からの復旧、安定稼働時間、通常演習に戻った際のファイル切替をテスト。
- Chromeで tests/soc.mjs、cascade.mjs、range.mjs、v2.mjs（TEST_EXAM=1）成功。SOCではBlackoutの根拠差し戻し・再提出、画面往復、再読込、波及後の代替窓口、安定性再確認、実技合格、390px幅、顧客注文と配送追跡の同時進行を確認。演習中の外部HTTP通信なし。
- Supabase会員状態と実DBでの同期は未検証。

## 連鎖障害版

- Vitest 12ファイル270件、tsc --noEmit、ESLint（app lib src）、Next.js本番ビルド成功。
- Chromeで tests/cascade.mjs、range.mjs、v2.mjs（TEST_EXAM=1）、terminal-clean.mjs、visualizer.mjs 成功。
- Blackoutの別タブ同期、起動待ち、再読み込み、二次障害の未解決時の復旧拒否、80点で復旧、根拠不足の差し戻しと再提出、390px幅での横あふれ確認、迂回後の分岐、通常演習への復帰を確認。ゲスト連鎖演習中の外部HTTP通信なし。
- 8社の分岐は自動テスト、ブラウザの連鎖演習はBlackoutが対象。SQL 010はSupabase未接続のため未適用。


## 企業連携版

- pnpm --config.verify-deps-before-run=false build、tsc --noEmit、eslint app lib src が正常終了。Vitestは11ファイル247件成功。全8社の復旧、再停止による失効、監視未達、旧版の操作競合、保全コピー、初回競技の経過時間、コース判定と署名確認を含む。
- Chromeで tests/range.mjs が成功。実行中にDBを起動し、端末2から停止時の保全コピーを確認。その後Firewallを停止し、到達可能数1/15、DB経路不通、監視停止、企業切り替え、再読み込み、別ゲストとの分離を確認。最終ビルドで同じブラウザの別タブへの自動反映、仮想クリップボード、PNGダウンロードの成功も確認。
- TEST_EXAM=1 で tests/v2.mjs が成功。Genesisの未復旧報告拒否から復旧後の提出、既存ルーム1、コース試験、証明書確認、企業からBlackoutへの往復、学習計画、Web更新、事件、SOC、分析画面を確認。初回の自動操作では地図上の同名テキストを検出して遷移前に再読込していたため、マシン見出しを待つよう修正。
- 既存 tests/rooms.mjs のルーム1〜10、tests/terminal-clean.mjs、tests/visualizer.mjs が成功。Chrome 158.0.8127.109 のJSヒープはダッシュボード約6.7 MB、Genesis起動直後約10.5 MB。長時間測定とSupabase検証は未実施。

## 初期版の記録

Windows、Next.js 16.5.3 のローカル本番ビルド、Playwright と Chrome 158.0.8127.109。会員接続なし。

|項目|結果|
|---|---|
|pnpm --config.verify-deps-before-run=false build|成功。通常の pnpm build は依存関係の再導入確認で中断したため、インストール済み依存を維持して同じ build スクリプトを実行|
|tsc --noEmit / eslint app lib src|終了コード0|
|Vitest|10ファイル、221件成功。新規55演習の再挑戦、ヒント、誤答、段階、報酬、保存署名の所有者、期限切れを含む|
|tests/v2.mjs|3300番で成功。Genesis資料を端末で読取、再読込、FLAG提出、CTF、ネットワーク復旧と設定の再表示、記事、ルーム一覧、認可拒否、事件の並べ替え・報告、SOC倍速・報告、レベル2、教材保存・プレビュー、ゲスト制限、デスクトップ。対象経路でコンソールエラー・外部HTTPリクエストを検出せず|
|tests/terminal-clean.mjs / tests/visualizer.mjs|既存ラボの端末起動、履歴、仮想ブラウザ、パケット、処理再生、復元が成功|

ダッシュボードの水平オーバーフローを1920×1080、1536×864、1366×768、1280×720、390×844で検査。起動後の端末でも390×844を検査。全機能を全サイズで操作した結果ではない。

performance.memory.usedJSHeapSize の単発測定で初期ダッシュボード約6.6 MB、Genesisで資料を開いた時点約9.3 MB、既存デスクトップへ移動後約20.0 MB。ブラウザ全体の常駐メモリ、300 MB目標、長時間の増減は未測定。

Supabaseの会員登録・認可・組織分離、Vercel上の挙動、印刷結果は未検証。
