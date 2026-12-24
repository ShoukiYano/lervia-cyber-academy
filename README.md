# LERVIA CYBER ACADEMY

## Academy V2

[ダッシュボード](http://127.0.0.1:3300/v2) から Machines → Genesis → 起動で開始します。資料は仮想端末で読み、各段階の質問に答えてください。最後に発行されたFLAGと調査報告を提出します。CTFは LERVIA{答え} の形式です。Cyber Range の赤い機器は停止または経路不通を表します。Network Lab は独立した構成練習用です。

- 既存の23ルームを参照する15ルートと、新規のマシン10台、CTF30問、事件10件、監視当番5件。既存学習とV2のXPを合算して表示します。レベルの基準は画面ごとに異なります。
- 仮想端末、通信、障害はすべて教材内のシミュレーションです。実在の認証情報や個人情報を報告書・共有メモに入力しないでください。
- ゲスト記録はブラウザとオリジンに紐付きます。会員演習にはSQL 006、チーム・企業機能には007〜009、会員の更新通知には010も必要です。[導入手順](docs/deployment.md) と [制約](docs/v2/known-issues.md) を確認してください。
- 開発時は pnpm dev --hostname 127.0.0.1 --port 3300 を実行します。テストは pnpm test と node tests/v2.mjs です。後者はChromeと起動済みのサーバーを使います。

### Machines と Cyber Range の連携

[夜明けの配送網を開く](http://127.0.0.1:3300/v2#soc-delivery) → 「当番を開始」。6件の警報と複数端末のログから関連する3件を特定します。[共同調査の進め方](docs/v2/delivery.md)

[同時多発アラート当番](http://127.0.0.1:3300/v2#soc-duty) では誤検知と実際の障害を照合し、1班の対応先を決めます。[端末で手動対応](docs/v2/manual.md)を選ぶと自分で証拠を保全し、復旧と再発防止まで進められます。警報から当番の構成図とMachinesに移動し、派遣や一時隔離による変化を確認できます。[当番の遊び方と採点](docs/v2/duty.md) を参照してください。

[SOC Simulator で監視当番を開始](http://127.0.0.1:3300/v2#soc-live-0) → 「SOC連携演習を開始」。[調査・復旧と職種別実技](docs/v2/soc.md)を参照してください。

**[連鎖障害演習](docs/v2/cascade.md)** を試すには [Blackout](http://127.0.0.1:3300/v2#Blackout) → 起動 → 連鎖障害を開始。通常演習とは別に、時間と対応で変化する8社の事件を体験できます。

[Blackout を開く](http://127.0.0.1:3300/v2#Blackout) → 起動 → 端末で `cat incident.log`、`cat route.log`、`cat fleet/postgres/status.log` を確認します。障害発生時の記録を保全し、停止機器の起動と原因に応じた対策を実施して、業務疎通テストを行います。最終FLAGと報告書の提出には監視経路の復旧も必要です。

[連携仕様と操作例](docs/v2/linked-range.md) ・ [検証記録](docs/v2/test-results.md)

## Kali Linux Tools Lab

[学習開始](http://127.0.0.1:3300/tools) ・ [使い方と保存先](docs/tools-lab.md)　6カテゴリ・22ツール・20課題と復習。会員モードはSQL 004を追加適用します。

## Virtual Cyber Lab

[運用監視と復旧訓練](docs/operations.md) ・ [ルーム17で試す](http://127.0.0.1:3300/labs?room=17)

[ラボ一覧を開く](http://127.0.0.1:3300/labs) ・ [最初のルーム](http://127.0.0.1:3300/labs?room=1) ・ [使い方と管理](docs/virtual-lab.md) ・ [検証結果](docs/virtual-lab-progress.md)

全23ルーム・156タスク。端末の「処理を可視化」から[リアルタイム処理可視化](docs/visualizer-progress.md)を開けます。[長編調査「霧の群島」全4章](http://127.0.0.1:3300/labs?campaign=1)、[分岐調査3件](http://127.0.0.1:3300/labs?stories=1)、[ツール実践3件](http://127.0.0.1:3300/labs?field=1)と[事件調査3件](docs/virtual-lab.md#事件調査)を含みます。Lervia Box と Lab Machine を起動し、端末、ファイル、教材用ブラウザで調べた内容を提出します。ローカルゲスト版は Supabase なしで動きます。再起動後もゲスト状態を維持する場合は LAB_SESSION_SECRET を固定してください。

![Virtual Cyber Lab](docs/virtual-connected.png)

### 仮想端末の監査教材

ラボで操作用マシンを起動し「端末」を開きます。`nmap` は資産台帳、`ffuf` はWeb応答、`gobuster` は公開資料、`hydra` は認証アラート、`john` は認証ポリシーについて、架空の監査記録を再生します。実ツールとの互換性はありません。外部の対象や認証情報は入力できません。

`nmap --detail --speed 2` で詳細付きの2倍速再生を試せます。再生速度は1・2・4倍です。Spaceで一時停止と再開、Ctrl+Cで中断できます。各教材の `--help` で使い方を確認できます。再生は単独で実行してください。

日本語で学ぶブラウザ内の仮想 Linux 演習。ゲストは外部アカウント不要です。学習者は起動済みサイトをブラウザで開くだけです。

![ホーム](docs/home1366.png)

## 開発環境

Node.js 24、pnpm 10 を使用。pnpm がない環境では各コマンドの pnpm を npx -y pnpm@10 に置き換えられます。

```sh
pnpm install --frozen-lockfile
pnpm dev
```

http://localhost:3000 で「ゲスト体験を始める」→「最初の任務へ」。Tab で候補を補完し Enter で実行します。自由練習では次の例を1行ずつ試せます。

```sh
mkdir sample
cd sample
touch test.txt
ls
cd ..
grep -in "error" application.log
```

「ファイル」は現在位置に連動。「処理可視化」で抽出過程を再生します。端末上で Ctrl とホイールを使うと文字サイズを変更できます。仮想デスクトップはアイコンをダブルクリックして開きます。自由練習とデスクトップは同じ仮想領域、各課題は独立した領域です。端末タブはファイルを共有し、作業場所、履歴、環境変数は個別に管理します。再読み込み時は最後のタブの状態を復元します。

## 追加した学習機能

- 全19章に計36問とCTF10問。ミッション一覧の「自作ミッションを試す」で、課題文・教材ファイル・判定ルールを編集し、端末で動作を確認できます。自作課題は練習用でXP対象外です。JSONで保存できます。
- デスクトップ上部のゴミ箱アイコンから教材ファイルを復元。ファイル一覧の削除ボタンで移動したファイルが対象です。rm はゴミ箱を経由しません。
- 「処理可視化」に実行時の記録をもとにした処理図、「レポート」に章別クリア率を追加しました。カレンダーの日付を選ぶとその日にクリアした課題を再開できます。

![学習記録](docs/activity.png)

ゲストの履歴は同一ブラウザ・同一オリジンの IndexedDB に保存されます。サイトデータの削除で失われます。CTFの判定は Next.js が担当します。未設定モードではサーバー再起動で既存CTFが無効になるためリセットしてください。入力には架空データのみを使用してください。

## 検証

```sh
pnpm lint
pnpm exec tsc --noEmit
pnpm test
pnpm build
pnpm start -H 127.0.0.1 -p 3300
```

別端末から Chrome が利用可能な環境で node tests/browser.mjs 、node tests/missions.mjs、node tests/extended.mjs を実行します。TEST_URL で接続先を切り替えられます。

## 資料

- [要件原文](docs/requirements.md)・[実装状況と残課題](docs/progress.md)
- [構成図](docs/architecture.md)・[ER図](docs/database.md)・[画面遷移](docs/screen-list.md)
- [コマンド追加](docs/command-engine.md)・[ミッション追加](docs/mission-authoring.md)・[CTF追加](docs/ctf-authoring.md)
- [SupabaseとVercel](docs/deployment.md)・[テスト記録](docs/test-results.md)

本番公開前に実プロジェクトで認証・権限・採点を検証してください。AI API は使用しません。ホスティング等の利用料は契約と使用量に依存します。
