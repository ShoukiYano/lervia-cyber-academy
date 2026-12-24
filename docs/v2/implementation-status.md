# 機能別状況

|区分|追加内容|検証範囲|
|---|---|---|
|Learning Path / Academy / Rooms|15ルート。各ルートは既存ルームと応用2課題。順序、残り時間、達成率。既存23ルームの課題検索|ルートとルーム一覧|
|Machines|指定10台、仮想資料、端末、タイマー、5段階判定、個別FLAG、報告・再挑戦|全台の判定とGenesisの画面|
|Cyber Range / Network Lab|8社、各15ノード、機器ファイル・保全・停止伝播・疎通をMachinesの判定と共有。当番の負荷・一時隔離・派遣と復旧を機器状態に反映。Network Labは独立した自由構成|一部経路|
|Desktop / Terminal / Sandbox / Replay|既存デスクトップ、自由練習、リプレイを維持。タスク管理と履歴検索、マシンの独立した2端末と分割表示|端末起動と資料確認|
|CTF Arena / Sherlock / SOC / Incident Response / Forensics|30問・10事件・5当番に加え、[SOC連携8社と実技3件](soc.md)、[同時多発当番3シナリオと実技4件](duty.md)、[共同調査と実技1件](delivery.md)、[端末実技1件](manual.md)、時系列、報告、誤答、ヒント、ベスト時間。既存の分岐と連続事件を維持|全件の判定、代表シナリオの画面|
|Web Security Lab / Visualizer / X-Ray|7種の業務データで閲覧と更新の処理を11段階に展開。認可拒否の分岐。既存可視化にも処理イベントを追加|一部の遷移|
|Security Tools / Command Wiki / Knowledge Base|既存画面への導線と検索可能な10記事、理解済み、お気に入り、関連演習|一部画面|
|City / Skill Tree / Career / Achievement / Daily / Analytics|SVG12地区、職種別の達成度、バッジ、日替わりと週替わり、正答率と復習|部分実装|
|Competitive / Season / Team / Guild / Enterprise|自己ベスト。SQL 007と招待・役割・課題・共有ボード・CSVのクライアント|実DB未検証。009で週次・4週集計を追加。独立したギルドは未実装|
|Lab Creator / Simulation Builder / Certification|既存Studioに20版のローカル保存を追加。Network Labで構成保存。調査基礎の修了条件と印刷|部分実装|

初期55演習の125段階にコース修了試験30問を追加し、全70演習155段階。マシンの台帳照合や最終FLAG提出も含む。既存のルーム問題は別集計。

[連鎖障害](cascade.md) は8社・10マシンの共有状態に対応。SQL 010の会員・チーム更新通知は実DB未検証。
