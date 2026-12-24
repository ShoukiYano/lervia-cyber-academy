# Real-Time Security Visualizer

共有 Console と仮想ブラウザを入口にする。コマンドは既存の Worker、ラボ API、Tools Lab の実行経路で一度だけ処理する。シェルがパイプ各段の入出力を記録し、可視化エンジンが実行前後の VM と結果から時系列を構築する。教材通信は仮想サイトと登録済み資料に限る。

プレイヤーは画面表示だけを巻き戻す。採点、XP、仮想ディスクへ書き戻さない。
 
## データの流れ

1. app/terminal.tsx は送信元の実行前 VM を保持し、実行番号が進み入力が一致した時だけ結果を受け取る。仮想ブラウザは登録済みページの URL と本文を渡す。
2. lib/shell.ts は各段の入出力、件数、状態と複合命令の中間差分を記録する。lib/snapshots.ts は途中経過を含めて復元する。
3. src/features/visualizer/engine/worker.ts が記録を受信し、events.ts で順序付きイベント列を生成する。Worker のメッセージと React の状態で各表示へ配る。
4. engine/playback.ts の SimulationClock と frameAt が教材時刻、選択中のイベント、表示用 VM とパケットを決める。React Flow が機器図、Canvas が通信順序、xterm.js が端末を描画する。出力の解説は engine/explain.ts で定義する。
5. 個人別記録は stores.ts で管理する。学習履歴には確認問題の正解を記録する。

## 保存の境界

個人別の記録は IndexedDB、再開用の小さな設定・進捗は認証時に Supabase と同期する。
