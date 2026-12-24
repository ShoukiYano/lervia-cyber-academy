# 可視化の進捗

## 使い方

[Tools Lab](http://127.0.0.1:3300/tools) の「端末」から「処理を可視化」を選び、左側の端末に入力します。仮想デスクトップ、ミッション、CTF、仮想ラボの端末からも利用できます。仮想ブラウザでは登録済みページの「通信を可視化」を選びます。

![通信経路と再生位置](visual-network.png)

| 入力例 | 確認できる内容 |
| --- | --- |
| `cat application.log \| grep ERROR \| wc -l` | Command で5行から2行に絞られる過程と集計結果 |
| `touch memo.txt`、続けて `chmod 600 memo.txt` | Before / After でファイルの追加、次の実行で権限差分 |
| `nmap --sample` | 教材台帳の各項目。443/tcp などをクリックして意味を確認 |
| `burpsuite --sample` | DNS、TCP、HTTP の流れと応答内容 |
| `wireshark --sample` | Packet で通信を絞り込み、レイヤー別の解説を確認 |
| `hydra --sample` | 教材の認証ログにある成功・失敗件数の集計 |

仮想ラボでは同じツールでそのルームの記録を表示します。標準の図鑑サンプルは Tools Lab で試してください。演習先への通信や実ツールの起動は行いません。

- 再生位置は教材内の時刻です。巻き戻しは実行記録だけを変更します。採点やコマンドの再実行はありません。
- Mission には実行結果に応じた復習問題が表示されます。正解は学習履歴に反映し、追加 XP は付与しません。
- 再生記録は同じブラウザの IndexedDB に保存します。仮想マシンを明示的に初期化したとき、対象ルームの記録も解除します。通常の再起動時、端末には過去の出力を再表示しません。
- 会員用に supabase/migrations/005_visualizer.sql を用意しました。しおり、設定、再開位置、回答済み問題が対象です。再生データは端末内に限るため、別端末で同じ画面の再生はできません。実環境への適用・接続は未検証です。

## 検証

自動テストは npm test、Chrome では tests/visualizer.mjs、tests/terminal-clean.mjs、tests/visual-memory.mjs を使います。テストサーバーは TEST_URL で指定できます。ゲストテストは独立したブラウザで実行します。

開発中の Chrome 連続操作試験で、6種類の入力を600回、各回末尾へ移動しながら約106秒間実行。GC 後の JavaScript ヒープは12回目 8.9 MiB、60回目 9.7 MiB、120回目 10.1 MiB、300回目 10.5 MiB、600回目 11.1 MiB。イベントリスナーは各時点638件。これは短時間の負荷試験です。アプリ全体のメモリ、60 FPS、長時間のリーク有無は未確認です。

[構成](visualizer-architecture.md) ・ [イベントと記録上限](visualizer-event-design.md)
