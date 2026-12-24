import {
  incidentOrder,
  advanceShift,
  clock,
  feeds,
  priority,
  ticketId,
  type Shift,
  type ShiftAction,
} from "./shift";
import { begin } from "./cascade";
import {
  topology,
  nodes,
  services,
  reachable,
  initialRange,
  mountedFiles,
} from "./range";

// Per alert: first service and the downstream workloads in order of exposure.
const paths = [
  [
    [8, 11, 2],
    [5, 4, 2, 9],
    [13, 2, 4, 7],
    [12, 9, 7],
    [11, 8, 7],
    [2, 4, 5, 3],
  ],
  [
    [9, 7, 5, 3],
    [11, 8, 7],
    [8, 11, 2],
    [5, 4, 2],
    [2, 4, 7],
    [6, 4, 2, 3],
  ],
  [
    [12, 9, 7, 2],
    [4, 5, 2],
    [11, 8, 7, 12],
    [5, 9, 7],
    [10, 4, 2],
    [8, 11, 2, 4],
  ],
  [
    [13, 2, 4, 7],
    [8, 11, 2],
    [11, 8, 7, 12],
    [10, 4, 2],
    [4, 5, 2],
    [5, 9, 7],
  ],
];

export function dutyFleet(s: Shift, i: number) {
  const a = feeds[s.index][i],
    t = s.tickets[i],
    p = priority(a);
  const [root, ...chain] = paths[s.index][i];
  const { ip, parent } = topology(a.org);
  const at = t.closed ?? s.elapsed;
  const m = t.manual;
  const fixed = t.closed !== undefined || m?.verified !== undefined;
  const correct = t.rank === p && t.reason === a.reason;
  const end =
    m?.identified !== undefined
      ? m.repair === undefined
        ? undefined
        : m.repair + 6
      : correct
        ? (t.closed ?? t.until)
        : undefined;
  const responding = end !== undefined && !fixed;
  const upstream =
    s.linked !== undefined && incidentOrder.slice(1).includes(i)
      ? s.tickets[incidentOrder[0]].manual
      : undefined;
  const cutoff =
    upstream?.isolation !== undefined
      ? Math.max(a.at, upstream.isolation)
      : m?.identified !== undefined
        ? (m.isolation ?? at)
        : end !== undefined && p
          ? end - 20
          : at;
  const isolated =
    !fixed &&
    (m?.isolation !== undefined ||
      (t.contained !== undefined && at < t.contained + 45));
  function pressure(time: number) {
    const start = t.contained ?? Infinity;
    // A 45-second hold can overlap the start of manual isolation.
    const paused = (m?.holds ?? []).reduce((sum, [from, to]) => {
      const begin = start <= from ? Math.max(from, start + 45) : from;
      return sum + Math.max(0, Math.min(to, time) - begin);
    }, 0);
    const effective = time - Math.min(45, Math.max(0, time - start)) - paused;
    const bonus = (event: number | undefined, amount: number) =>
      event !== undefined &&
      event <= time &&
      !(event >= start && time < start + 45)
        ? amount
        : 0;
    return effective - a.at + bonus(t.delayed, 20) + bonus(t.missedAt, 30);
  }
  const step = [0, 30, 50, 70][p];
  const impact = p
    ? chain.filter((_, j) => pressure(cutoff) >= (j + 1) * step)
    : [];
  const disrupted = t.interrupted !== undefined;
  const booting =
    responding &&
    (p === 1 || disrupted || isolated) &&
    end - at <= 6 &&
    end > at;
  const awaiting = responding && m?.repair !== undefined && end <= at;
  const stopped = !awaiting && (p === 1 || disrupted || isolated);
  const off = fixed
    ? []
    : [
        ...(stopped || booting ? [root] : []),
        ...(impact.length >= 2 && !awaiting ? [impact[0]] : []),
      ];
  const pending = fixed
    ? []
    : [...(!stopped && p ? [root] : []), ...impact.slice(m?.reconciled ?? 0)];
  const status = nodes.map((_, n) =>
    booting && n === root
      ? "BOOTING"
      : off.includes(n)
        ? "STOPPED"
        : !reachable(parent, off, n)
          ? "UNREACHABLE"
          : pending.includes(n)
            ? "DEGRADED"
            : "ONLINE",
  );
  const affected = status.filter((v) => v !== "ONLINE").length;
  const exposed =
    p || disrupted || t.contained !== undefined ? [root, ...impact] : [];
  const everStopped = [
    ...(p === 1 ||
    disrupted ||
    t.contained !== undefined ||
    m?.isolation !== undefined ||
    !!m?.relapses
      ? [root]
      : []),
    ...(impact.length >= 2 ? [impact[0]] : []),
  ];
  const indirect = nodes.flatMap((_, n) =>
    !exposed.includes(n) && !reachable(parent, everStopped, n) ? [n] : [],
  );
  const id = ticketId(i);
  const log = s.log.filter((line) => line.includes(id));
  impact.forEach((n, j) => {
    let lo = a.at,
      hi = cutoff;
    while (lo < hi) {
      const mid = Math.floor((lo + hi) / 2);
      if (pressure(mid) >= (j + 1) * step) hi = mid;
      else lo = mid + 1;
    }
    log.push(clock(lo) + "　" + id + " 波及 • " + nodes[n]);
  });
  if (t.contained !== undefined && at >= t.contained + 45)
    log.push(clock(t.contained + 45) + "　" + id + " 一時隔離を解除");
  log.sort((a, b) => b.slice(0, 5).localeCompare(a.slice(0, 5)));
  const summary =
    id +
    " / " +
    a.title +
    " / " +
    (t.closed !== undefined
      ? "対応完了"
      : fixed
        ? m?.prevention !== undefined
          ? "完了報告待ち"
          : "再発防止待ち"
        : awaiting
          ? "復旧検証待ち"
          : booting
            ? "起動中"
            : isolated
              ? "一時隔離中"
              : responding
                ? "復旧作業中"
                : "監視中");
  const range = initialRange(a.org, s.start + a.at * 1000);
  range.off = off;
  range.fixed = fixed;
  range.checked = fixed;
  range.log = [summary, ...log];
  range.cascade = {
    ...begin(),
    impact,
    pending,
    last: at * 1000,
    records: log,
    boot: booting ? { [root]: end * 1000 } : {},
  };
  const report = [
    ...(upstream
      ? [
          "upstream=" +
            (upstream.prevention !== undefined
              ? "READY"
              : upstream.isolation !== undefined
                ? "CONTAINED"
                : "UNRESOLVED"),
        ]
      : []),
    summary,
    "received=" + clock(a.at) + " time=" + clock(at),
    "source=" + services[root] + " status=" + status[root],
    ...(m?.repair !== undefined && m.verified === undefined
      ? [
          "queue=" +
            (impact
              .slice(m.reconciled ?? 0)
              .map((n) => services[n])
              .join(",") || "empty"),
        ]
      : []),
    "affected=" +
      affected +
      " spread=" +
      (impact.map((n) => services[n]).join(",") || "none"),
    "indirect=" + (indirect.map((n) => services[n]).join(",") || "none"),
    "containment=" +
      isolated +
      " delayed=" +
      (t.delayed !== undefined) +
      " sla=" +
      (t.late ? "BREACH" : "OK"),
    ...(m ? ["manual=true relapses=" + m.relapses] : []),
    ...log,
  ];
  return {
    id,
    i,
    a,
    t,
    root,
    impact,
    range,
    status,
    affected,
    exposed,
    indirect,
    isolated,
    summary,
    report,
    ip,
    responding,
  };
}
export function traceFault(s: Shift, cmd: ShiftAction) {
  const { index: i, failed, blocked } = cmd;
  const a = feeds[s.index][i];
  if (!a || s.elapsed < a.at || failed === undefined || blocked === undefined)
    throw Error();
  const f = dutyFleet(s, i);
  if (
    f.t.closed !== undefined ||
    f.t.trace?.valid ||
    !f.status.includes("UNREACHABLE")
  )
    throw Error();
  const valid =
    f.status[failed] === "STOPPED" &&
    f.status[blocked] === "UNREACHABLE" &&
    !reachable(topology(a.org).parent, [failed], blocked);
  f.t.trace = { failed, blocked, at: s.elapsed, valid };
  s.log.unshift(
    clock(s.elapsed) +
      "　" +
      f.id +
      " 経路照合 • " +
      nodes[failed] +
      " → " +
      nodes[blocked] +
      (valid ? " 確認済み" : " 再調査"),
  );
  s.log = s.log.slice(0, 60);
  return s;
}
export type Fleet = ReturnType<typeof dutyFleet>;
export function fleetAt(source: Shift | undefined, org: number, now: number) {
  if (!source) return;
  const s = advanceShift(source, now);
  const i = feeds[s.index].findIndex((a) => a.org === org && a.at <= s.elapsed);
  if (i >= 0) return dutyFleet(s, i);
}
export function dutyFiles(f: Fleet) {
  const files = mountedFiles(f.a.org, f.range);
  const report = f.report.join("\n");
  if (f.t.manual?.archive) files["evidence.txt"] = f.t.manual.archive;
  files["incident.log"] = f.summary + "\n" + f.a.signal;
  files["soc.log"] = f.a.signal + "\n" + f.range.log.join("\n");
  files["monitor.log"] = files["soc.log"];
  files["duty.log"] = files["impact.log"] = report;
  files["route.log"] = nodes
    .map((_, i) => [f.ip[i], services[i], f.status[i]].join(" "))
    .join("\n");
  return files;
}
