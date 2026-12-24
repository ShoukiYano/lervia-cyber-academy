import {
  type Cascade,
  begin,
  advance,
  finish,
  recordEvent,
  stories,
  reserve,
} from "./cascade";
import { signals, line, corroborated, causes } from "./soc";
export const orgs = [
  "Lervia Bank",
  "Nova Commerce",
  "Axis Technologies",
  "Blue Harbor Logistics",
  "Orion Medical",
  "Vertex Manufacturing",
  "Horizon Education",
  "Stellar Cloud",
];
export const business = [
  "決済照合",
  "顧客注文",
  "配布管理",
  "配送追跡",
  "予約受付",
  "工場計測",
  "履修登録",
  "クラウド保管",
];
export const nodes = [
  "Router",
  "Firewall",
  "Web Server",
  "Mail Server",
  "Application",
  "Database",
  "Switch",
  "Employee PC",
  "File Server",
  "Authentication",
  "Monitoring",
  "Linux Server",
  "Windows Server",
  "DNS Server",
  "Guest PC",
];
export const services = [
  "route",
  "policy",
  "https",
  "smtp",
  "orders",
  "postgres",
  "bridge",
  "browser",
  "share",
  "identity",
  "collector",
  "jobs",
  "directory",
  "resolver",
  "guest",
];
export const segments = [
  "Internet Simulation",
  "DMZ",
  "DMZ",
  "DMZ",
  "Server Network",
  "Server Network",
  "Corporate LAN",
  "Corporate LAN",
  "Corporate LAN",
  "Corporate LAN",
  "Monitoring Network",
  "Management Network",
  "Management Network",
  "DMZ",
  "Guest Network",
];

export const routes = [
  [2, 4, 5, 9],
  [2, 4, 5],
  [7, 11, 8],
  [13, 2, 4],
  [7, 9, 5],
  [7, 6, 11],
  [7, 12, 9],
  [2, 11, 8],
];

export const incidents = [5, 2, 11, 13, 9, 6, 12, 8];
export const assignments = [
  ["Blackout", "Oracle"],
  ["Mirage"],
  ["Phantom"],
  ["Echo"],
  ["Shadow"],
  ["Genesis"],
  ["Sentinel"],
  ["Archive", "Nightmare"],
];
export function orgFor(id: string) {
  return assignments.findIndex((set) => set.includes(id));
}
const symptoms = [
  "DB領域枯渇で書込が中断",
  "共有キャッシュに他会員の応答",
  "配布物に社内設定が混入",
  "配送先の名前解決に失敗",
  "権限同期の停止で予約を保留",
  "作業指示ファイルが未着",
  "異動後の定期処理で認証失敗",
  "バックアップ整合性を確認できず",
];
export const remediations = [
  "領域確保と台帳照合",
  "個別応答をキャッシュから除外",
  "承認済み配布物へ戻す",
  "予備の名前解決系へ切替",
  "権限を再照合して同期",
  "出力先を固定し指示を再送",
  "サービス実行者を更新",
  "検証済みの世代から復元",
];
export function topology(org: number) {
  return {
    ip: nodes.map(
      (_, i) =>
        "10." +
        (org + 1) +
        "." +
        segments.indexOf(segments[i]) +
        "." +
        (10 + i),
    ),
    parent: [
      -1,
      0,
      1,
      1,
      2,
      4,
      1,
      6,
      org === 7 ? 11 : 6,
      org === 4 ? 12 : 6,
      1,
      6,
      6,
      org === 3 ? 0 : 1,
      1,
    ],
  };
}
export type Range = {
  off: number[];
  revision: number;
  log: string[];
  fixed: boolean;
  checked: boolean;
  archive?: string;
  opened: number;
  cascade?: Cascade;
  standard?: Range;
};
export function initialRange(org: number, now = 0): Range {
  return {
    off: [incidents[org]],
    revision: 0,
    fixed: false,
    checked: false,
    opened: now,
    log: [
      business[org] +
        " " +
        nodes[incidents[org]] +
        " heartbeat lost • " +
        symptoms[org],
    ],
  };
}
export function reachable(
  parent: number[],
  off: number[],
  node: number,
): boolean {
  return (
    node < 0 || (!off.includes(node) && reachable(parent, off, parent[node]))
  );
}
export function diagnostics(org: number, r: Range) {
  const { ip, parent } = topology(org),
    flow = routes[org];
  const online = (n: number) => reachable(parent, r.off, n);
  const failed = flow.find((n) => !online(n));
  const c = r.cascade;
  const healthy =
    failed === undefined &&
    r.fixed &&
    !c?.held &&
    !c?.pending.length &&
    !Object.keys(c?.boot ?? {}).length;
  const status = healthy
    ? "応答正常"
    : failed !== undefined
      ? nodes[failed] + " 応答なし"
      : c?.pending.length
        ? "二次障害 " + c.pending.length + "件"
        : c?.held
          ? "受付保留中"
          : r.fixed
            ? "起動処理中"
            : "業務検証失敗";
  const trace = flow.map(
    (n) =>
      ip[n] +
      " " +
      services[n] +
      " " +
      (online(n)
        ? c?.pending.includes(n)
          ? "DEGRADED"
          : "UP"
        : c?.boot[n]
          ? "BOOTING"
          : r.off.includes(n)
            ? "OFF"
            : "UNREACHABLE"),
  );
  const event =
    "INC-" +
    (org + 1) +
    "-" +
    (r.opened ? r.opened.toString(36).toUpperCase() : "受付前");
  const snapshot = event + " " + nodes[incidents[org]] + " " + symptoms[org];
  return {
    online,
    healthy,
    status,
    trace,
    event,
    snapshot,
    ready: !!r.archive && r.checked && healthy && online(10),
  };
}
export function mountedFiles(org: number, r: Range) {
  const { online, trace, snapshot, status } = diagnostics(org, r),
    { ip, parent } = topology(org);
  const files: Record<string, string | null> = {
    fleet: null,
    "incident.log": snapshot + "\n" + status,
    "route.log": trace.join("\n"),
    "monitor.log": online(10) ? r.log.join("\n") : "collector unavailable",
  };
  if (r.cascade) {
    const c = r.cascade;
    files["soc.log"] = online(10)
      ? signals(org, incidents[org], c, r.opened)
          .map((s) => line(s, ip, services))
          .join("\n")
      : "collector unavailable";
    files["timeline.log"] = c.records.toReversed().join("\n");
    files["impact.log"] = [
      "case=" + snapshot.split(" ")[0],
      "affected=" + (c.impact.map((n) => services[n]).join(",") || "none"),
      "pending=" + (c.pending.map((n) => services[n]).join(",") || "none"),
      "containment=" + c.held,
      "diverted=" + (c.diverted ? services[reserve[org][0]] : "none"),
      "fallback=" + c.fallback,
      "sla=" + (c.breached ? "BREACH" : "OK"),
      "outcome=" + (c.finish?.title ?? "active"),
    ].join("\n");
  }
  if (r.archive) files["evidence.txt"] = r.archive;
  nodes.forEach((host, i) => {
    const dir = "fleet/" + services[i];
    files[dir] = null;
    files[dir + "/status.log"] =
      host +
      " " +
      ip[i] +
      " " +
      (online(i)
        ? r.cascade?.pending.includes(i)
          ? "DEGRADED"
          : "ONLINE"
        : r.cascade?.boot[i]
          ? "BOOTING"
          : r.off.includes(i)
            ? "STOPPED"
            : "UNREACHABLE");
    if (online(i)) {
      files[dir + "/service.conf"] =
        "host=" +
        host +
        "\naddress=" +
        ip[i] +
        "\nupstream=" +
        (ip[parent[i]] || "simulation") +
        "\nservice=" +
        services[i] +
        "\nrole=operator/read";
      files[dir + "/events.log"] =
        r.log.filter((s) => s.includes(host) || i === 10).join("\n") ||
        "No events";
    }
  });
  return files;
}
export type Change = {
  op:
    | "power"
    | "preserve"
    | "fix"
    | "probe"
    | "reset"
    | "scenario"
    | "watch"
    | "diagnose"
    | "hold"
    | "fallback"
    | "divert"
    | "forward"
    | "repair";
  node: number;
  cause?: number;
  evidence?: string[];
  revision: number;
};
export function previewRange(org: number, range: Range, now: number) {
  if (!range.cascade || range.cascade.finish) return range;
  const clone = structuredClone(range);
  advance(org, clone, now, nodes);
  return clone;
}
export function requiredEvidence(org: number, r: Range) {
  return [
    diagnostics(org, r).event,
    services[incidents[org]],
    ...(r.cascade?.impact.map((n) => services[n]) ?? []),
  ];
}
export function missingEvidence(org: number, r: Range, text: string) {
  const tokens = text.toLowerCase().split(/[^a-z0-9-]+/);
  return requiredEvidence(org, r).filter(
    (token) => !tokens.includes(token.toLowerCase()),
  );
}
export function changeRange(org: number, r: Range, cmd: Change, now: number) {
  if (cmd.revision !== r.revision) throw Error("stale");
  advance(org, r, now, nodes);
  const c = r.cascade;
  if (c?.finish && !["reset", "scenario", "watch"].includes(cmd.op))
    return "演習終了。新しい事件を開始してください";
  const { op, node } = cmd,
    d = diagnostics(org, r);
  let message = "";
  switch (op) {
    case "diagnose": {
      if (!c || c.soc?.identified !== undefined) throw Error();
      if (!d.online(10)) {
        message = "監視経路を復旧してください";
        break;
      }
      const soc = (c.soc ??= { required: false, misses: 0 });
      const evidence = cmd.evidence ?? [];
      if (
        !corroborated(
          signals(org, incidents[org], c, r.opened),
          evidence,
          incidents[org],
        )
      ) {
        soc.misses++;
        message =
          "根拠を再確認 • 同一取引の初期警報と失敗した通信を選択してください";
      } else if (node !== incidents[org] || cmd.cause !== org) {
        soc.misses++;
        message = "原因を再確認 • 通信先と最初の異常値を照合してください";
      } else {
        soc.identified = c.last;
        soc.evidence = evidence;
        message =
          "原因特定 • " +
          nodes[node] +
          " / " +
          causes[org] +
          " / " +
          evidence.join(" + ");
      }
      break;
    }
    case "watch":
    case "scenario":
      Object.assign(r, initialRange(org, now), {
        revision: r.revision,
        standard: r.standard ?? structuredClone(r),
        archive: undefined,
        cascade: begin(),
      });
      if (op === "watch") r.cascade!.soc = { required: true, misses: 0 };
      message = stories[org].name + " • " + nodes[incidents[org]] + " 停止";
      break;
    case "forward":
      if (!c) throw Error();
      c.offset += 30000;
      advance(org, r, now, nodes);
      message = "演習時計を30秒進めました";
      break;
    case "hold":
      if (!c) throw Error();
      c.held = !c.held;
      r.checked = false;
      message = c.held ? stories[org].hold + " • 波及を抑制" : "通常受付を再開";
      break;
    case "divert": {
      if (!c) throw Error();
      const other = reserve[org][0];
      if (c.diverted || c.impact.length || r.fixed)
        message = "切替可能な時間を過ぎています";
      else if (!d.online(other) || !d.online(10))
        message = "迂回先と監視機器の状態を確認してください";
      else {
        c.diverted = true;
        message = nodes[other] + " に処理を迂回 • 猶予を20秒延長";
      }
      break;
    }
    case "fallback":
      if (!c) throw Error();
      if (!c.held || !r.archive || !d.online(10))
        message = "受付保留、証拠保全、監視経路を確認してください";
      else {
        c.fallback = true;
        message = "代替窓口を開設。保留時間の加算を停止";
      }
      break;
    case "repair":
      if (!c) throw Error();
      if (!r.fixed) message = "先に発端機器の対策を適用してください";
      else if (c.pending[0] !== node)
        message = "最初に影響した未復旧サービスから順に点検してください";
      else if (!d.online(node)) message = "先に機器と経路を復旧してください";
      else {
        c.pending.shift();
        message = nodes[node] + " 滞留処理を再照合しサービス復旧";
      }
      break;
    case "power": {
      if (c?.boot[node]) {
        message = nodes[node] + " 起動処理中";
        break;
      }
      if (c && r.off.includes(node)) {
        c.boot[node] = c.last + 6000;
        r.checked = false;
        message = nodes[node] + " 起動開始（6秒）";
        if (node === incidents[org] && !r.archive) c.early = false;
        if (!r.fixed && !c.held && node === incidents[org]) {
          c.exposure += 15000;
          recordEvent(r, "未抑制の再送が増加 • 波及までの猶予が15秒短縮");
          advance(org, r, now, nodes);
        }
        break;
      }
      const stop = !r.off.includes(node);
      r.off = stop ? [...r.off, node] : r.off.filter((n) => n !== node);
      r.checked = false;
      message = nodes[node] + (stop ? " 停止" : " 起動");
      break;
    }
    case "preserve":
      if (node !== incidents[org] || !d.online(10))
        message = "対象機器を選択し、監視サーバーを復旧してください";
      else if (!r.archive) {
        if (c) c.early ??= true;
        r.archive =
          d.snapshot +
          "\n" +
          d.trace.join("\n") +
          "\n" +
          new Date(now).toISOString() +
          (c ? "\n" + c.records.toReversed().join("\n") : "");
        message = "証拠保全 " + d.event;
      } else message = "保全済み " + d.event;
      break;
    case "fix":
      if (c?.soc?.required && c.soc.identified === undefined)
        message = "SOCで根拠と原因を確定してください";
      else if (!r.archive) message = "先に障害発生時の記録を保全してください";
      else if (!d.online(incidents[org]))
        message = "対象機器と上流経路の復旧が必要です";
      else if (node !== org) {
        message = "変更審査で差し戻し • 障害の原因を再確認";
        if (c && !c.held && !r.fixed) {
          c.exposure += 30000;
          message += " • 猶予が30秒短縮";
          advance(org, r, now, nodes);
        }
      } else {
        if (c && !r.fixed) c.fixedAt = c.last;
        r.fixed = true;
        r.checked = false;
        message = nodes[incidents[org]] + " 対応済み " + remediations[org];
      }
      break;
    case "probe":
      r.checked = d.healthy && d.online(10);
      if (r.checked && c?.soc?.required) {
        c.soc.stable ??= c.last;
        if (c.last - c.soc.stable < 10000) {
          r.checked = false;
          message =
            "安定性を監視中 • 10秒経過後に再度、業務疎通テストを実施してください";
          break;
        }
      }
      message =
        business[org] +
        " " +
        d.status +
        (d.online(10) ? " / 監視記録済み" : " / 監視未達");
      break;
    case "reset":
      if (c && r.standard) {
        Object.assign(r, { archive: undefined }, r.standard, {
          revision: r.revision,
          cascade: undefined,
          standard: undefined,
        });
        message = "通常演習の構成を復元";
        break;
      }
      Object.assign(r, initialRange(org, now), {
        revision: r.revision,
        archive: undefined,
        cascade: undefined,
      });
      message = "演習を初期化";
  }
  r.revision++;
  if (r.cascade) {
    if (
      r.cascade.soc &&
      (!diagnostics(org, r).healthy || !diagnostics(org, r).online(10))
    )
      delete r.cascade.soc.stable;
    recordEvent(r, message);
    if (op === "probe" && r.checked && r.archive) {
      finish(org, r);
      message += "　" + r.cascade.finish!.title;
    }
    return message;
  }
  r.log.unshift(new Date(now).toISOString().slice(11, 19) + " UTC " + message);
  r.log.length = Math.min(r.log.length, 32);
  return message;
}
