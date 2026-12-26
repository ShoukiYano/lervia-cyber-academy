export type CtfScenario = {
  files: Record<string, string | null>;
  modes?: Record<string, string>;
  trash?: Record<string, string>;
  env?: Record<string, string>;
};

function toBase64(s: string): string {
  return Buffer.from(s, "utf8").toString("base64");
}

function toHex(s: string): string {
  return Buffer.from(s, "utf8").toString("hex");
}

function rot13(s: string): string {
  return s.replace(/[A-Za-z]/g, (c) => {
    const base = c <= "Z" ? 65 : 97;
    return String.fromCharCode(((c.charCodeAt(0) - base + 13) % 26) + base);
  });
}

function decoyFlag(seedHex: string, index: number): string {
  const hex = (seedHex + "9f4a2c7e1b8d3056a1c2e3f4").toLowerCase();
  let out = "";
  for (let i = 0; i < 12; i++) {
    const code = hex.charCodeAt((i * 3 + index * 5) % hex.length);
    out += ((code + index * 7 + i) % 16).toString(16);
  }
  return `STUDY{${out}}`;
}

export function buildCtfScenario(
  lessonId: number,
  answer: string,
  seedHex: string,
): CtfScenario {
  const b64 = toBase64(answer);
  const hexOfB64 = toHex(b64);

  switch (lessonId) {
    // CTF001: 消えたメモ (find / ls -la / 複数階層＋ダミー＋隠しディレクトリ)
    case 30: {
      const files: Record<string, string | null> = {
        "README_CTF.txt":
          "調査メモ:\n前任者が残した隠しメモ(.memo)が archive 配下のどこかに埋もれています。\nダミーのメモも複数あるため、隠しディレクトリを含めて find で全体を探してください。",
        "archive/2024/readme.txt": "2024年アーカイブ: 異常なし",
        "archive/2024/memo.txt": `古い下書き: ${decoyFlag(seedHex, 1)} (期限切れ・無効)`,
        "archive/2025/q1/summary.log": "Q1点検完了: 全ノード正常",
        "archive/2025/q2/memo.bak": `バックアップ案: ${decoyFlag(seedHex, 2)} (テスト用ダミー)`,
        "archive/2025/q3/notes.txt": "会議メモ: 次回の鍵ローテーションは2026年Q2に実施",
        "archive/2026/public/notice.txt": "公開メモ: 機密情報は隠しディレクトリ(.hidden)へ退避済み",
        "archive/2026/drafts/todo.txt": "1. ログ確認\n2. 隠し保管庫の権限確認",
        "archive/2026/.hidden/.decoy": `ダミーメモ: ${decoyFlag(seedHex, 3)}`,
        "archive/2026/.hidden/.memo": `【正式引継ぎメモ】\n検証コード: ${answer}\n※外部共有禁止`,
        "docs/old_memo.txt": "旧運用マニュアル v1.0",
      };
      return { files };
    }

    // CTF002: 隠されたメッセージ (大量ログ＋おとりFLAG多数＋末尾の特定行)
    case 31: {
      const lines: string[] = [
        "# 定期監視レポート (note.txt)",
        "# 末尾の FINAL_REPORT 行のみが有効な記録です。途中の TEST 行はテスト用ダミーです。",
      ];
      for (let i = 1; i <= 210; i++) {
        const hh = String(Math.floor(i / 10) % 24).padStart(2, "0");
        const mm = String((i * 7) % 60).padStart(2, "0");
        if (i === 42 || i === 95 || i === 138 || i === 177) {
          lines.push(
            `2026-12-20 ${hh}:${mm}:00 TEST_SAMPLE token=${decoyFlag(seedHex, i)} status=ignored`,
          );
        } else {
          lines.push(
            `2026-12-20 ${hh}:${mm}:00 HEARTBEAT node=srv-${(i % 8) + 1} cpu=${12 + (i % 40)}% ok`,
          );
        }
      }
      lines.push(`2026-12-20 23:59:58 FINAL_REPORT token=${answer} status=verified`);
      lines.push("2026-12-20 23:59:59 EOF checksum=9a8b7c6d");
      return { files: { "note.txt": lines.join("\n") } };
    }

    // CTF003: 大量のログから証拠を発見 (重複ログの中から1回だけ出現する異常行を sort | uniq -u で抽出)
    case 32: {
      const templates = [
        "INFO auth-service session=ok worker=01",
        "INFO auth-service session=ok worker=02",
        "INFO api-gateway status=200 path=/health",
        "INFO api-gateway status=200 path=/metrics",
        "INFO db-replica lag_ms=2 state=healthy",
        "INFO cache-node hit_ratio=0.98 region=ap-east",
        "WARN rate-limiter burst=normal ip=192.0.2.10",
        "INFO scheduler job=cleanup result=done",
        `WARN audit-probe sample=${decoyFlag(seedHex, 11)} repeat=true`,
        `WARN audit-probe sample=${decoyFlag(seedHex, 12)} repeat=true`,
      ];
      const rows: string[] = [];
      for (let round = 0; round < 18; round++) {
        for (const t of templates) rows.push(t);
        if (round === 11) {
          rows.push(`ALERT anomaly-detector unique_event=${answer}`);
        }
      }
      return { files: { "event.log": rows.join("\n") } };
    }

    // CTF004: Base64の謎 (ノイズ行＋期限切れおとりBase64＋STATUS=VALID行の抽出＆復号)
    case 33: {
      const rows: string[] = [
        "# 認証トークン転送ログ (code.txt)",
        "# 有効(VALID)なトークン行の第3列を Base64 デコードしてください。",
      ];
      for (let i = 1; i <= 75; i++) {
        if (i === 49) {
          rows.push(`TOKEN STATUS=VALID ${b64} node=edge-04`);
        } else if (i % 7 === 0) {
          rows.push(
            `TOKEN STATUS=EXPIRED ${toBase64(decoyFlag(seedHex, i))} node=edge-0${(i % 5) + 1}`,
          );
        } else if (i % 5 === 0) {
          rows.push(
            `TOKEN STATUS=REVOKED ${toBase64(decoyFlag(seedHex, i + 50))} node=edge-02`,
          );
        } else {
          rows.push(`PING STATUS=IDLE seq=${1000 + i} latency=${(i % 9) + 1}ms`);
        }
      }
      return { files: { "code.txt": rows.join("\n") } };
    }

    // CTF005: 16進数のメッセージ (Hex → Base64 の2段階エンコード＋おとり行)
    case 34: {
      const rows: string[] = [
        "# パケットダンプ抽出データ (hex.txt)",
        "# LIVE の付いた本番ペイロード行の右側を 16進数→Base64 の順で2段階復号してください。",
        `PAYLOAD_TEST:${toHex(toBase64(decoyFlag(seedHex, 21)))}`,
        `HEADER_META:${toHex("capture-version=2.4 proto=tls1.3")}`,
        `PAYLOAD_OLD:${toHex(toBase64(decoyFlag(seedHex, 22)))}`,
        `PAYLOAD_LIVE:${hexOfB64}`,
        `TRAILER_SIG:${toHex("end-of-capture-0000")}`,
      ];
      return { files: { "hex.txt": rows.join("\n") } };
    }

    // CTF006: 深夜のシステム記録 (240行ログ＋おとり多数＋時間帯×種別×ユーザーの複合絞り込み)
    case 35: {
      const users = ["sora", "luna", "ren", "aki", "kai", "svc_backup"];
      const rows: string[] = [];
      for (let i = 0; i < 230; i++) {
        const hh = String((i * 5) % 24).padStart(2, "0");
        const mm = String((i * 11) % 60).padStart(2, "0");
        const ss = String((i * 17) % 60).padStart(2, "0");
        const u = users[i % users.length];
        if (i === 52) {
          rows.push(`15:12:04 ALERT root login_note=${decoyFlag(seedHex, 31)}`);
        } else if (i === 108) {
          rows.push(`03:18:40 INFO root session_ok=${decoyFlag(seedHex, 32)}`);
        } else if (i === 144) {
          rows.push(`03:22:19 ALERT sora failed_token=${decoyFlag(seedHex, 33)}`);
        } else if (i === 173) {
          rows.push(`03:41:09 ALERT root breach_proof=${answer}`);
        } else {
          const level = i % 9 === 0 ? "WARN" : "INFO";
          rows.push(`${hh}:${mm}:${ss} ${level} ${u} tty=pts/${i % 4} ok`);
        }
      }
      return { files: { "night.log": rows.join("\n") } };
    }

    // CTF007: 不自然な通信記録 (DENY × 不審IP 203.0.113.77 × 第5列 Base64 復号)
    case 36: {
      const ips = [
        "192.0.2.11",
        "192.0.2.24",
        "198.51.100.8",
        "198.51.100.42",
        "203.0.113.19",
      ];
      const rows: string[] = [
        "# Firewall log: ACTION SRC_IP DST_PORT PROTO PAYLOAD_B64",
      ];
      for (let i = 1; i <= 220; i++) {
        const ip = ips[i % ips.length];
        if (i === 63) {
          rows.push(
            `ALLOW 203.0.113.77 443 TCP ${toBase64(decoyFlag(seedHex, 41))}`,
          );
        } else if (i === 119) {
          rows.push(
            `DENY 198.51.100.8 22 TCP ${toBase64(decoyFlag(seedHex, 42))}`,
          );
        } else if (i === 168) {
          rows.push(`DENY 203.0.113.77 4444 TCP ${b64}`);
        } else {
          const act = i % 6 === 0 ? "DENY" : "ALLOW";
          const port = i % 3 === 0 ? 443 : i % 3 === 1 ? 80 : 22;
          rows.push(
            `${act} ${ip} ${port} TCP ${toBase64(`normal-pkt-${i}`)}`,
          );
        }
      }
      return { files: { "net.log": rows.join("\n") } };
    }

    // CTF008: ファイル変更の痕跡 (120行の原本 config.bak と改ざん後 config.curr を diff で比較)
    case 37: {
      const baseLines: string[] = [
        "# System Integrity Baseline v3.2",
      ];
      for (let i = 1; i <= 115; i++) {
        const key = `module_${String(i).padStart(3, "0")}`;
        const val =
          i === 34
            ? `audit_sample=${decoyFlag(seedHex, 51)}`
            : i === 88
              ? `checksum=${toHex(`mod-${i}`).slice(0, 12)}`
              : `enabled=true retry=${(i % 4) + 1}`;
        baseLines.push(`${key} ${val}`);
      }
      const currLines = [...baseLines];
      currLines[73] = `module_073 injected_key=${answer} tampered=true`;
      return {
        files: {
          "config.bak": baseLines.join("\n"),
          "config.curr": currLines.join("\n"),
        },
      };
    }

    // CTF009: バックアップの秘密 (権限 000 ロック＋ROT13 難読化)
    case 38: {
      const encrypted = rot13(
        `VAULT_RECORD\nOWNER=security_ops\nFLAG=${answer}\nNOTE=decoded_by_rot13`,
      );
      return {
        files: {
          "vault_guide.txt":
            "隠し保管庫 .vault は保護のため読み取り権限が外されています。\n1. ls -la で権限を確認\n2. chmod 600 .vault で読み取り可能に変更\n3. 中身は ROT13 (A-Z/a-z を13文字シフト) で暗号化されています。tr で復号してください。",
          ".vault": encrypted,
        },
        modes: {
          ".vault": "000",
        },
      };
    }

    // CTF010: 最終事件調査 (3ステップ: incident.log → CASE ID特定 → evidence/CASE-742.dat 権限解除 → Hex→Base64)
    case 39: {
      const logLines: string[] = [
        "# Incident Timeline (incident.log)",
        "# BREACH イベントの CASE_ID を特定し、evidence/<CASE_ID>.dat を調査せよ。",
      ];
      for (let i = 1; i <= 140; i++) {
        const cid = `CASE-${600 + i}`;
        if (i === 104) {
          logLines.push(
            `2026-12-26 02:47:11 CRITICAL BREACH case_id=CASE-742 evidence=evidence/CASE-742.dat`,
          );
        } else if (i % 19 === 0) {
          logLines.push(
            `2026-12-26 01:${String(i % 60).padStart(2, "0")}:00 WARN FALSE_ALARM case_id=${cid} note=benign`,
          );
        } else {
          logLines.push(
            `2026-12-26 00:${String(i % 60).padStart(2, "0")}:12 INFO CHECK case_id=${cid} status=ok`,
          );
        }
      }
      return {
        files: {
          "incident.log": logLines.join("\n"),
          "evidence/CASE-619.dat": toHex(toBase64(decoyFlag(seedHex, 61))),
          "evidence/CASE-638.dat": toHex(toBase64(decoyFlag(seedHex, 62))),
          "evidence/CASE-742.dat": hexOfB64,
          "evidence/CASE-799.dat": toHex(toBase64(decoyFlag(seedHex, 63))),
        },
        modes: {
          "evidence/CASE-742.dat": "000",
        },
      };
    }

    // CTF011 (id: 46): ゴミ箱からの証拠復元 (restore + Base64)
    case 46: {
      return {
        files: {
          "forensic_note.txt":
            "調査報告:\n容疑者が証拠ファイル deleted_evidence.txt をゴミ箱へ移した形跡があります。\nrestore コマンドで deleted_evidence.txt を復元し、Base64 データを復号してください。",
          "dummy_evidence.txt": toBase64(decoyFlag(seedHex, 71)),
        },
        trash: {
          "deleted_evidence.txt": b64,
        },
      };
    }

    // CTF012 (id: 47): 環境変数に潜む鍵 (env + grep + cut + xxd)
    case 47: {
      return {
        files: {
          "env_hint.txt":
            "端末のファイル一覧に鍵は見当たりません。\nマルウェアがプロセス起動時の環境変数（SECRET_PAYLOAD）に16進数文字列として鍵を隠したようです。\nenv で環境変数を確認し、xxd -r -p で復元してください。",
          "config.env.example": `SECRET_PAYLOAD=${toHex(decoyFlag(seedHex, 81))} # サンプル値（偽物）`,
        },
        env: {
          APP_MODE: "forensics",
          AUDIT_SESSION: "active",
          SECRET_PAYLOAD: toHex(answer),
        },
      };
    }

    // CTF013 (id: 48): 分断された暗号片 (grep + awk + tr -d '\n')
    case 48: {
      // Split the answer (length 19: STUDY{12hex}) into 5 clean chunks
      const chunks = [
        answer.slice(0, 4),
        answer.slice(4, 8),
        answer.slice(8, 12),
        answer.slice(12, 16),
        answer.slice(16),
      ];
      const rows: string[] = [
        "# パケット再構成ログ (fragments.log)",
        "# CHUNK_OK 行の第3列を順番に連結（改行除去）すると元の文字列に戻ります。",
      ];
      let chunkIdx = 0;
      for (let i = 1; i <= 140; i++) {
        if (
          chunkIdx < chunks.length &&
          (i === 18 || i === 45 || i === 77 || i === 103 || i === 129)
        ) {
          rows.push(`seq=${String(i).padStart(3, "0")} CHUNK_OK ${chunks[chunkIdx++]}`);
        } else if (i % 13 === 0) {
          rows.push(`seq=${String(i).padStart(3, "0")} CHUNK_ERR X9Z8`);
        } else {
          rows.push(`seq=${String(i).padStart(3, "0")} NOISE_PKT ....`);
        }
      }
      return { files: { "fragments.log": rows.join("\n") } };
    }

    // CTF014 (id: 49): ノイズ除去と文字置換 (grep + awk + sed)
    case 49: {
      const polluted =
        answer.slice(0, 6) +
        "_NOISE_" +
        answer.slice(6, 12) +
        "_NOISE_" +
        answer.slice(12);
      const rows: string[] = [
        "# 破損データログ (corrupted.txt)",
        "# TARGET_ROW 行の第2列から _NOISE_ をすべて除去してください。",
      ];
      for (let i = 1; i <= 90; i++) {
        if (i === 57) {
          rows.push(`TARGET_ROW ${polluted} integrity=partial`);
        } else if (i % 11 === 0) {
          const fake = decoyFlag(seedHex, i);
          rows.push(
            `IGNORE_ROW ${fake.slice(0, 6)}_NOISE_${fake.slice(6)} integrity=bad`,
          );
        } else {
          rows.push(`FILLER_ROW chunk_${i}_ok integrity=ok`);
        }
      }
      return { files: { "corrupted.txt": rows.join("\n") } };
    }

    // CTF015 (id: 50): 多階層ログの横断検索 (grep -r + awk + base64)
    case 50: {
      const servers = ["web01", "web02", "db01", "auth01", "proxy02"];
      const files: Record<string, string | null> = {
        "mission_brief.txt":
          "複数サーバーのログが servers/ 以下に収集されています。\nEXFIL_KEY を含む異常記録を grep -r で横断検索し、該当行の第3列を Base64 復号してください。",
      };
      for (const srv of servers) {
        for (let n = 1; n <= 4; n++) {
          const logPath = `servers/${srv}/app-${n}.log`;
          const lines: string[] = [];
          for (let l = 1; l <= 25; l++) {
            if (srv === "auth01" && n === 3 && l === 17) {
              lines.push(`2026-12-26T04:12:09Z EXFIL_KEY ${b64} dst=external`);
            } else if (l === 10) {
              lines.push(
                `2026-12-26T04:05:00Z HEALTH_KEY ${toBase64(decoyFlag(seedHex, n * 10 + l))} dst=internal`,
              );
            } else {
              lines.push(
                `2026-12-26T04:00:${String(l).padStart(2, "0")}Z INFO req=${srv}-${n}-${l} status=200`,
              );
            }
          }
          files[logPath] = lines.join("\n");
        }
      }
      return { files };
    }

    // CTF016 (id: 51): 総合フォレンジック：真犯人の痕跡 (diff → grep -r → chmod → ROT13 → Base64)
    case 51: {
      const beforeCfg: string[] = ["# Access Policy Baseline"];
      for (let i = 1; i <= 60; i++) {
        beforeCfg.push(`user_${String(i).padStart(2, "0")}:role=viewer:mfa=on`);
      }
      const afterCfg = [...beforeCfg];
      afterCfg[41] = "svc_ghost:role=superadmin:mfa=off";

      const hiddenPayload = rot13(b64);
      const files: Record<string, string | null> = {
        "briefing.txt":
          "【総合インシデント調査】\n1. audit_before.cfg と audit_after.cfg を diff で比較し、不正追加されたアカウント名を特定せよ。\n2. logs/ 配下を grep -r で検索し、そのアカウントが残した隠しファイルの場所を突き止めよ。\n3. 隠しファイルの権限ロックを chmod 600 で解除し、ROT13 → Base64 の順で復号して最終 FLAG を提出せよ。",
        "audit_before.cfg": beforeCfg.join("\n"),
        "audit_after.cfg": afterCfg.join("\n"),
        "logs/sys/boot.log": "INFO boot complete\nINFO services started",
        "logs/auth/access.log":
          "INFO user_01 login ok\nWARN svc_ghost dropped_file=vault/.shadow_key\nINFO user_12 logout",
        "logs/net/edge.log": "ALLOW 192.0.2.5\nALLOW 192.0.2.8",
        "vault/.decoy_key": rot13(toBase64(decoyFlag(seedHex, 99))),
        "vault/.shadow_key": hiddenPayload,
      };
      return {
        files,
        modes: {
          "vault/.shadow_key": "000",
        },
      };
    }

    default:
      return { files: { ".memo": answer } };
  }
}
