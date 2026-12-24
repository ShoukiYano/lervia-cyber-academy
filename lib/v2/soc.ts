import type { Cascade } from "./cascade";
import { chain, stamp } from "./cascade";

export const causes = [
  "台帳の書き込み領域が不足",
  "個別の応答を共有キャッシュに保存",
  "承認外の設定を配布物に同梱",
  "配送先の名前解決系が停止",
  "予約権限の同期が停止",
  "指示ファイルの転送先が変更",
  "異動前の実行者で定期処理を継続",
  "保管世代の整合性が破損",
];
const clues: [number, string, string][] = [
  [4, "volume=ledger free=0MB", "SQL COMMIT / no space left"],
  [7, "cache=SHARED scope=personal", "HTTP 200 / session=B owner=A HIT"],
  [
    7,
    "manifest=unapproved extra=internal.conf",
    "SYNC package / policy mismatch",
  ],
  [2, "resolver heartbeat=lost", "DNS tracking / response timeout"],
  [7, "roles revision=18 expected=21", "AUTH booking / stale grant"],
  [
    7,
    "output=staging expected=line",
    "TRANSFER instruction / wrong destination",
  ],
  [9, "scheduler principal=retired", "SSO batch / inactive principal"],
  [11, "snapshot=G8 verify=failed", "STORAGE G8 / checksum mismatch"],
];

export type Signal = {
  id: string;
  at: number;
  level: "INFO" | "WARN" | "HIGH";
  from: number;
  to: number;
  detail: string;
  trace: string;
};
export function signals(org: number, root: number, c: Cascade, opened: number) {
  const [client, alert, flow] = clues[org];
  const rows: Signal[] = [];
  let index = 0;
  const trace = "TX-" + (1000 + (opened % 9000));
  const add = (
    at: number,
    level: Signal["level"],
    from: number,
    to: number,
    detail: string,
    ref = trace,
  ) => {
    index++;
    if (at <= c.last)
      rows.push({
        at,
        level,
        from,
        to,
        detail,
        trace: ref,
        id: "E" + (100 + (((opened % 700) + index * 37) % 800)),
      });
  };
  add(0, "HIGH", root, 10, alert);
  add(0, "WARN", 14, 13, "DNS retry / guest", "BG-21");
  add(1500, "INFO", 13, 14, "DNS response 12ms / resolved", "BG-21");
  add(3000, "HIGH", client, root, flow);
  add(5000, "INFO", 1, 10, "policy sync OK", "BG-37");
  c.impact.forEach((n, i) =>
    add(
      c.impactAt?.[i] ?? c.last,
      "HIGH",
      n,
      i ? c.impact[i - 1] : root,
      chain(org, c)[i][1],
    ),
  );
  index = 9;
  if (c.soc?.identified !== undefined)
    add(c.soc.identified, "INFO", 10, 10, "調査確定 • " + causes[org]);
  if (c.fixedAt !== undefined)
    add(c.fixedAt, "INFO", root, 10, "対策適用 • 業務疎通は別途確認");
  if (c.finish)
    add(c.finish.at, "INFO", client, root, "業務疎通 OK • " + c.finish.title);
  return rows.sort((a, b) => a.at - b.at);
}
export function line(s: Signal, ip: string[], services: string[]) {
  return [
    "T+" + stamp(s.at),
    s.id,
    s.level,
    s.trace,
    ip[s.from] + "/" + services[s.from],
    "→",
    ip[s.to] + "/" + services[s.to],
    s.detail,
  ].join(" ");
}
export function corroborated(rows: Signal[], ids: string[], root: number) {
  const alert = rows.find(
    (s) => s.from === root && s.to === 10 && s.level === "HIGH",
  );
  const flow = rows.find(
    (s) =>
      s.trace === alert?.trace &&
      s.to === root &&
      s.at === 3000 &&
      s.level === "HIGH",
  );
  return (
    !!alert &&
    !!flow &&
    ids.length === 2 &&
    ids.includes(alert.id) &&
    ids.includes(flow.id)
  );
}
