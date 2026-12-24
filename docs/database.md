# データモデル

```mermaid
erDiagram
 AUTH_USERS ||--|| PROFILES : has
 AUTH_USERS ||--o{ AWARDS : earns
 AUTH_USERS ||--o| PROGRESS : owns
 PROFILES { uuid id PK
 text role }
 AWARDS { uuid id PK
 uuid owner FK
 int lesson
 int xp }
 PROGRESS { uuid owner PK
 jsonb data }
 MATERIALS { uuid id PK
 text title
 text kind
 text body
 boolean published }
```

awards は owner と lesson の組ごとに一度だけ加算します。ranking は公開用の集計ビューです。会員のクリア記録は awards に保存し、progress は表示名・テーマと直近500件のクリア履歴を同期します。再挑戦の詳細は報酬が確認できたIDに限定して取り込み、XPは awards のみで確定します。002で audit_logs に管理者による教材更新とロール更新を記録します。非公開Storageの learning-backups では本人のUUIDフォルダにのみアクセスできます。教材本文は materials で管理します。採点ルールはアプリ内、CTF正答生成はサーバーで管理します。仮想ファイル、端末操作の詳細、メモはブラウザに保存します。
