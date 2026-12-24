import {
  feeds,
  finishShift,
  note,
  priority,
  prioritize,
  ticketId,
  type Shift,
  type ShiftAction,
} from "./shift";
import { correlate, confirmSite, linkedChild } from "./correlation";
import { incidentOrder } from "./shift";
import { services } from "./range";
import { dutyFleet } from "./duty-fleet";

// All observations and response verbs below belong to the fictional training environment.
const playbooks = {
  space: [
    "ledger free=0MB / write rejected",
    "expand",
    "capacity",
    "台帳領域を拡張",
    "容量監視",
  ],
  dns: [
    "resolver upstream timeout / fallback disabled",
    "failover",
    "redundancy",
    "予備系へ切替",
    "二重化",
  ],
  replica: [
    "replica heartbeat lost / primary healthy",
    "resync",
    "heartbeat",
    "副系を再同期",
    "死活監視",
  ],
  cache: [
    "private response hit on shared key",
    "purge",
    "private",
    "共有応答を破棄",
    "個別応答を共有対象外に設定",
  ],
  roles: [
    "role revision 18 / expected 21",
    "reconcile",
    "drift",
    "権限を再照合",
    "同期ずれを監視",
  ],
  printer: [
    "line E spool stalled / standby ready",
    "reroute",
    "spool",
    "印刷先を切替",
    "待ち行列を監視",
  ],
  routing: [
    "line destination changed / route unavailable",
    "rollback",
    "pin",
    "承認済み経路に戻す",
    "宛先を固定",
  ],
  account: [
    "batch principal retired / job rejected",
    "rebind",
    "lifecycle",
    "ジョブ実行者を再設定",
    "異動時の確認を追加",
  ],
  package: [
    "manifest mismatch / internal.conf in public release",
    "withdraw",
    "approval",
    "配布物を回収",
    "公開前審査",
  ],
  snapshot: [
    "generation G8 checksum mismatch",
    "restore",
    "integrity",
    "検証済み世代を復元",
    "世代ごとに整合性を確認",
  ],
  approved: ["change ticket confirmed / scope matched", "", "", "", ""],
  monitor: ["independent probe OK / stale collector", "", "", "", ""],
};
const scenarios: (keyof typeof playbooks)[][] = [
  ["approved", "space", "dns", "monitor", "replica", "cache"],
  ["roles", "approved", "replica", "monitor", "printer", "routing"],
  ["account", "approved", "package", "space", "monitor", "snapshot"],
  ["dns", "approved", "package", "monitor", "printer", "space"],
];
export const guide = [
  "soc help  操作一覧（仮想端末専用）",
  "cat sensor.log  /  cat business.log  同一の取引を照合",
  "soc preserve E番号 B番号",
  "soc diagnose サービス 原因 p1|p2|p3",
  "誤検知の場合は soc dismiss approved|monitor",
  "soc isolate サービス → soc repair 対策",
  "6秒後、波及時は soc reconcile サービス（queue順）",
  "soc verify → soc prevent 予防策 → soc close",
  "cat runbook.txt  原因・対策・予防策の一覧",
  "cat duty.log  現在の状態",
].join("\n");
export const runbook = Object.entries(playbooks)
  .filter(([, v]) => v[1])
  .map(
    ([k, v]) =>
      k + " / " + v[1] + " (" + v[3] + ") / " + v[2] + " (" + v[4] + ")",
  )
  .join("\n");
export function evidence(
  start: number,
  index: number,
  i: number,
  service: string,
) {
  const a = feeds[index][i],
    cause = scenarios[index][i],
    record = playbooks[cause];
  const seed = (((start % 700) + i * 47) % 800) + 100;
  const sensor = "e" + seed,
    business = "b" + (999 - seed),
    tx = "TX-" + (seed + 1000);
  return {
    sensor,
    business,
    cause,
    record,
    files: {
      "sensor.log": [
        "E001 BG-01 collector pulse normal",
        sensor + " " + tx + " " + service + " " + record[0],
        a.signal,
      ].join("\n"),
      "business.log": [
        "B002 BG-01 定期確認済み",
        business + " " + tx + " " + a.proof,
      ].join("\n"),
      "runbook.txt": runbook,
    },
  };
}
export function terminalResponse(s: Shift, cmd: ShiftAction) {
  const i = cmd.index,
    t = s.tickets[i],
    a = feeds[s.index][i];
  if (
    !a ||
    s.elapsed < a.at ||
    t.closed !== undefined ||
    t.until !== undefined ||
    !cmd.terminal
  )
    throw Error();
  const now = s.elapsed,
    id = ticketId(i),
    fleet = dutyFleet(s, i),
    service = services[fleet.root];
  const { sensor, business, cause, record, files } = evidence(
    s.start,
    s.index,
    i,
    service,
  );
  const p = priority(a);
  function result(msg: string) {
    note(s, now, id + " " + msg);
    if (t.closed !== undefined) finishShift(s, now);
    return s;
  }
  function mistake(msg: string) {
    t.misses++;
    return result("再調査 • " + msg);
  }
  const [, op, ...args] = cmd.terminal.split(" ");
  const arg = args.join(" ");
  if (s.index === 3) {
    if (op === "pin" || op === "link") return result(correlate(s, i, op, args));
    if (s.linked === undefined)
      return result(
        "先に3台の証拠を soc pin で収集し、soc link で相関を確定してください",
      );
    if (linkedChild(s, i))
      return result(
        op === "confirm"
          ? confirmSite(s, i, arg)
          : "波及先です。発端の予防策適用後に cat receipt.log と soc confirm 確認番号 で業務を再確認",
      );
    if (
      i === incidentOrder[0] &&
      op === "close" &&
      t.manual?.prevention !== undefined &&
      incidentOrder.slice(1).some((j) => s.tickets[j].closed === undefined)
    )
      return result("両拠点で soc confirm を実行してから完了してください");
  }
  if (op === "preserve") {
    if (arg !== sensor + " " + business)
      return result("番号不一致 • 共通の取引IDを持つ警報と業務記録を順に指定");
    t.manual ??= {
      saved: now,
      relapses: 0,
      archive: [
        id + " / T+" + now + "s",
        files["sensor.log"],
        files["business.log"],
        ...fleet.report.slice(0, 5),
      ].join("\n"),
    };
    t.read ??= now;
    return result(
      "証拠保全 " + sensor + " + " + business + " • 原因と重要度を判定",
    );
  }
  const m = t.manual;
  if (!m) return result("先に soc preserve で証拠を保全してください");
  if (m.identified === undefined) {
    if (op === "dismiss") {
      if (p || arg !== cause) {
        if (p) t.missedAt ??= now;
        return mistake("誤検知の根拠が不一致。業務影響を再確認");
      }
      t.rank = 0;
      t.reason = a.reason;
      t.closed = now;
      return result("誤検知を確認 • " + cause);
    }
    if (op !== "diagnose")
      return result("soc diagnose または soc dismiss が必要です");
    if (!p || arg !== service + " " + cause + " p" + p)
      return mistake("発端サービス・原因・影響範囲を照合してください");
    m.identified = now;
    t.rank = p;
    t.reason = a.reason;
    prioritize(s, i, p);
    return result("原因特定 " + service + " / " + cause + " • 手動対応を開始");
  }
  if (m.isolation === undefined) {
    if (op !== "isolate" || arg !== service)
      return result("発端サービスを soc isolate で隔離してください");
    m.isolation = now;

    return result("手動隔離 " + service + " • 新規処理を保留");
  }
  if (m.repair === undefined) {
    if (op !== "repair") return result("cat runbook.txt で復旧策を選択");
    if (arg !== record[1])
      return mistake("原因に合わない復旧策を差し戻しました");
    m.repair = now;
    return result("復旧処理開始 • " + record[3] + " / 6秒後に soc verify");
  }
  if (m.verified === undefined) {
    if (now < m.repair + 6)
      return result("起動中 • 残り " + (m.repair + 6 - now) + " 秒");
    const queue = fleet.impact.slice(m.reconciled ?? 0);
    if (queue.length) {
      if (op !== "reconcile" || arg !== services[queue[0]])
        return result(
          "未照合の滞留処理あり • soc status の queue 順に soc reconcile サービス名 を実行",
        );
      m.reconciled = (m.reconciled ?? 0) + 1;
      return result(
        "滞留処理を再照合 " + arg + " / 残り " + (queue.length - 1) + " 件",
      );
    }
    if (op !== "verify" || arg)
      return result("soc verify で疎通と整合性を確認してください");
    m.verified = now;
    return result("疎通・滞留処理の照合 OK • 予防策を適用してください");
  }
  if (m.prevention === undefined) {
    if (op !== "prevent") return result("soc prevent で再発防止策が必要です");
    if (arg !== record[2])
      return mistake("原因を防げない設定です。対策表を確認してください");
    m.prevention = now;
    return result("再発防止を適用 • " + record[4] + " / soc close で完了");
  }
  if (op !== "close" || arg)
    return result("soc close で対応を確定してください");
  t.closed = now;
  return result(
    "手動復旧完了 • " +
      service +
      " / " +
      cause +
      " / " +
      record[1] +
      " / " +
      record[2],
  );
}
