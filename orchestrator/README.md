# STUDY CYBER ACADEMY — WireGuard VPN + Docker オーケストレータ

自分のローカル端末（Kali Linux / WSL / Windows Terminal / macOS）から **WireGuard VPN** で隔離コンテナ（`10.10.42.0/24`）へ直接接続し、`nmap` / `curl` / `ssh` 等で演習するためのバックエンド構成です。ローカルの Docker Desktop でも、本番の VPS（AWS EC2 / GCP / さくらVPS 等）でもそのまま動作します。

## 1. ローカル Docker での起動手順

```bash
cd orchestrator
# 任意の認証トークンを設定して起動（初回は target イメージも自動ビルドされます）
LAB_ORCHESTRATOR_TOKEN=my-secret-token WG_PUBLIC_ENDPOINT=127.0.0.1 docker compose up -d --build
```

動作確認:
```bash
curl http://127.0.0.1:4400/health
# {"ok":true,"docker":true,"wireguardReady":true,"activeInstances":0}
```

## 2. Next.js アプリ側の接続設定（`.env.local`）

リポジトリルートの `.env.local` に以下を設定して Next.js を再起動します。

```env
LAB_RUNTIME_PROVIDER=cloud-wireguard-ws
LAB_ORCHESTRATOR_URL=http://127.0.0.1:4400
LAB_ORCHESTRATOR_TOKEN=my-secret-token
```

## 3. ローカル端末からの接続方法

1. ブラウザで `/machines` を開き、**「WireGuard VPN 設定 (.conf) をダウンロード」** をクリック。
2. 端末で接続します（スプリットトンネル `AllowedIPs = 10.10.42.0/24` のため、通常のインターネット通信は VPN を経由しません）:
   - **Windows / macOS**: 公式 WireGuard アプリで `study-academy-wg.conf` をインポートして「有効化」。
   - **Linux / Kali / WSL**:
     ```bash
     sudo wg-quick up ./study-academy-wg.conf
     ```
3. `/machines` で任意のマシンを起動すると、専用 IP（例: `10.10.42.4`）が割り当てられます。
4. 自分のローカルターミナルから直接操作します:
   ```bash
   nmap -sV 10.10.42.4
   curl http://10.10.42.4/
   ssh student@10.10.42.4   # パスワード: study1234
   ```
5. 取得した `STUDY{user_...}` / `STUDY{root_...}` を `/machines` 画面へ提出してください。

## 4. 本番 VPS へ移行する場合

- VPS のファイアウォールで **UDP 51820** を開放し、`4400/tcp` は Next.js サーバーからのみ許可（またはリバースプロキシ＋TLS）。
- `WG_PUBLIC_ENDPOINT=<VPSのパブリックIPまたはドメイン>` と強力なランダム値の `LAB_ORCHESTRATOR_TOKEN` を設定して `docker compose up -d --build` するだけで本番稼働します。
