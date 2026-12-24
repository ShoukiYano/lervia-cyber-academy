import { lookup } from "../toolkit";
import { fieldFor } from "./field";
import type { Session, Observation } from "./model";
import { observations } from "./incidents";

// Numbers refer to authored records, never to a network address or a user supplied target.
import { dispatchRows, matchesTool } from "./dispatch";
const views: Record<number, Record<string, number[]>> = {
  14: {
    nmap: [7, 8, 10],
    wireshark: [1, 2, 3, 4, 10],
    tcpdump: [2, 3, 9, 10],
    netcat: [3, 4, 9, 10],
    zeek: [2, 5, 6, 10],
    suricata: [5, 6, 8, 10],
    metasploit: [7, 8, 9, 10],
  },
  15: {
    ffuf: [1, 2, 3, 10],
    gobuster: [1, 5, 6, 9, 10],
    burpsuite: [1, 2, 3, 10],
    zap: [2, 3, 6, 10],
    nikto: [5, 7, 10],
    sqlmap: [4, 6, 9, 10],
    lynis: [7, 8, 10],
  },
  16: {
    hydra: [1, 2, 9, 10],
    john: [2, 3, 10],
    hashcat: [3, 4, 10],
    wazuh: [1, 2, 9, 10],
    autopsy: [4, 5, 8, 10],
    volatility: [6, 7, 10],
    ghidra: [4, 5, 6, 10],
    yara: [5, 8, 10],
  },
};
export function recovered(s: Session) {
  return fieldFor(s.room)
    ? !!s.investigation?.applied
    : !!s.investigation && s.done >= 7;
}
export function visibleRecords(s: Session) {
  const c = s.investigation;
  if (!c || s.network !== "接続完了") return [];
  return (
    s.dispatch ? dispatchRows(s) : observations(s.room, recovered(s))
  ).filter((r) => c.nodes.some((n) => n.running && n.host === r.host));
}
export function invalidate(s: Session) {
  const c = s.investigation;
  if (!c) return;
  c.fresh = false;
  if (fieldFor(s.room)) c.selected = undefined;
}
const patterns = [
  /TCP|GET|POST|→|接続|転送|宛先|応答|ACK|通知|SENT|RETRY/,
  /HTTP|GET|POST|200|画面|公開|配信|権限/,
  /認証|ログイン|失敗|制限|同期/,
  /変更|承認|APPLY|PUBLISH|DENY|権限|確認/,
  /保存|保全|COMMIT|CAPTURED|CHECKSUM|版|履歴|記録/,
  /DENY|503|監視|失敗|拒否|通知|TIMEOUT|ERROR/,
];
import { health, describe } from "./operations";
export function readTool(s: Session, tool: string) {
  const t = lookup(tool)!,
    c = s.investigation;
  const online = c
    ? c.nodes.filter((n) => n.running).map((n) => n.host)
    : [s.lab.hostname];
  const phase = s.dispatch
    ? s.dispatch.decision === undefined
      ? "調査中"
      : "対応後"
    : recovered(s)
      ? "変更後"
      : s.done === 7 && fieldFor(s.room)
        ? "承認済・未適用"
        : "観測中";
  const rows: Observation[] = [];
  const report = [t.name + " ｜ ROOM " + s.room + " ｜ " + s.network];
  if (s.network === "接続完了") {
    report.push(
      phase +
        " ｜ 稼働 " +
        online.length +
        "/" +
        (c?.nodes.length ?? 1) +
        " " +
        online.join(" "),
    );
    if (c) {
      if (["wazuh", "zeek", "suricata", "wireshark"].includes(tool) && c.ops) {
        report.push(
          "運用監視 ・ queue=" + c.ops.pending,
          ...health(c).map(describe),
        );
      }
      const subset = views[s.room]?.[tool];
      rows.push(
        ...visibleRecords(s)
          .filter((r) =>
            s.dispatch
              ? matchesTool(s.room, tool, r.id)
              : subset
                ? subset.includes(Number(r.id.slice(1)))
                : patterns[t.category].test(r.body),
          )
          .sort((a, b) => a.time.localeCompare(b.time)),
      );
      report.push(
        ...c.nodes
          .filter((n) => !n.running)
          .map((n) => n.host + " 停止中・記録なし"),
      );
      if (!rows.length)
        report.push(
          "対象の記録なし。機器の稼働状態と教材の対象を確認してください。",
        );
      for (const r of rows)
        report.push([r.id, r.time, r.host, r.trace, r.body].join(" "));
    } else {
      const files = Object.keys(s.r.v.files).filter((k) =>
        k.startsWith("/home/student/lab/"),
      );
      const visits = s.events.filter((e) => e.includes("GET ")).slice(0, 4);
      report.push(
        "教材ファイル " +
          files.length +
          " ｜ 閲覧サイト " +
          s.visited.length +
          " ｜ 達成 " +
          s.done,
      );
      if (t.category === 1 || t.category === 0) report.push(...visits);
      else if (t.category === 3 || t.category === 4)
        report.push(...files.slice(0, 8));
      else
        report.push(
          ...s.events.filter((e) => !e.includes("端末 ・")).slice(0, 4),
        );
    }
  } else report.push("ラボ接続後に再実行してください。");
  return { text: report.join("\n"), rows, online, phase };
}
