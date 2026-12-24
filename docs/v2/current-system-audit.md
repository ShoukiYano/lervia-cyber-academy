# 着手時の調査
Next.js App Router の / に学習・端末・CTF、/labs に署名付き仮想ラボ、/tools に教材、/admin/labs に編集機能がある。仮想ファイルは lib/shell.ts、表示は app/terminal.tsx、可視化は src/features/visualizer が担当。Supabase の設定がない環境ではゲストとして動く。既存の採点と保存キーを維持し、新しい演習を独立した名前空間で管理する。
