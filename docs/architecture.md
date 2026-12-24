# システム構成

```mermaid
flowchart LR
 UI[React / Next App Router] --> X[xterm]
 X --> W[Web Worker]
 W --> V[TypeScript 仮想シェル]
 V --> S[仮想状態・出力・処理履歴]
 S --> UI
 UI --> IDB[(IndexedDB)]
 UI --> A[Supabase Auth]
 UI --> G[Next POST /api/grade]
 G --> V
 G --> DB[(Supabase PostgreSQL)]
 UI -->|RLS| DB
```

ファイル一覧・端末・エディタは Lab の同じ仮想状態を参照します。直近25状態を保持し、手動スナップショットも別に保存します。報酬履歴は巻き戻しの対象外です。ゲストはローカル判定、会員はサーバーで直近50入力を初期状態から再実行します。CTFはどちらもサーバーで判定します。サーバーも仮想データだけを対象にします。
