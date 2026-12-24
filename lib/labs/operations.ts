import type { Session } from "./model";
type Case = NonNullable<Session["investigation"]>;
export type Health = {
  host: string;
  ip: string;
  code: 200 | 503 | 0;
  ms: number;
  reason: string;
  cached: boolean;
};
type Sample = {
  id: string;
  time: number;
  label: string;
  rows: Health[];
  queue: number;
};
export type Operations = {
  phase: "normal" | "fault" | "starting" | "draining" | "verified";
  limited?: boolean;
  rejected?: number;
  outcomes?: string[];
  pending: number;
  peak: number;
  elapsed: number;
  sequence: number;
  samples: Sample[];
  cache?: string;
  errors: number;
  requests: number;
};
function empty(): Operations {
  return {
    phase: "normal",
    pending: 0,
    peak: 0,
    elapsed: 0,
    sequence: 0,
    samples: [],
    errors: 0,
    requests: 0,
  };
}
export function health(c: Case): Health[] {
  const ops = c.ops;
  const ledger = c.nodes.find((n) => n.host === "ledger");
  const unavailable =
    !!ledger &&
    (!ledger.running || ops?.phase === "fault" || ops?.phase === "starting");
  const behind = unavailable || !!ops?.pending;
  return c.nodes.map((n, index) => {
    const base = { host: n.host, ip: n.ip, cached: false };
    if (!n.running)
      return {
        ...base,
        code: 0,
        ms: 3000,
        reason: "機器停止 ・ 接続タイムアウト",
      };
    if (n.host === "ledger" && unavailable)
      return {
        ...base,
        code: 503,
        ms: 12,
        reason:
          ops?.phase === "starting" ? "サービス起動中" : "台帳サービス応答不可",
      };
    if (n.host === "front" && unavailable)
      return {
        ...base,
        code: 503,
        ms: 1500,
        reason: "台帳の応答待ちが上限を超過",
      };
    if (n.host === "edge" && behind)
      return {
        ...base,
        code: 200,
        ms: 6,
        cached: true,
        reason: "キャッシュ応答 ・ 更新保留",
      };
    return {
      ...base,
      code: 200,
      ms: 18 + index * 7 + (ops?.pending ?? 0) * 3,
      reason: ops?.pending ? "滞留分を処理中" : "正常",
    };
  });
}
export function status(h: Health) {
  return h.code === 0
    ? "TIMEOUT"
    : h.code === 503
      ? "503 Service Unavailable"
      : "200 OK";
}
export function describe(h: Health) {
  return [h.host, h.ip, status(h), h.ms + "ms", h.reason].join("  ");
}
export function logLines(c: Case) {
  return (c.ops?.samples ?? []).flatMap((s) =>
    s.rows.map((h) =>
      [
        new Date(s.time).toISOString().slice(11, 19) + "Z",
        s.id,
        s.label,
        describe(h),
        "queue=" + s.queue,
      ].join(" "),
    ),
  );
}
export function sample(c: Case, now: number, label: string, host?: string) {
  const ops = (c.ops ??= empty());
  const rows = health(c).filter((h) => !host || host === h.host);
  if (!rows.length) return;
  const id = "REQ-" + String(++ops.sequence).padStart(4, "0");
  ops.samples = [
    { id, time: now, label, rows, queue: ops.pending },
    ...ops.samples,
  ].slice(0, 36);
  ops.requests += rows.length;
  ops.errors += rows.filter((h) => h.code !== 200).length;
}
export function operate(s: Session, value: string, now: number, edge?: string) {
  const c = s.investigation!;
  const state = (c.ops ??= empty());
  const up = c.nodes.every((n) => n.running);
  const canDrill = !!s.dispatch && !s.dispatch.ending && s.done > 0;
  let label = "";
  if (value === "check") {
    label = "手動監視";
  } else if (
    value === "incident" &&
    canDrill &&
    up &&
    ["normal", "verified"].includes(state.phase)
  ) {
    c.ops = {
      ...empty(),
      sequence: state.sequence,
      outcomes: state.outcomes,
      cache: edge,
      phase: "fault",
      pending: 6,
      peak: 6,
    };
    label = "更新要求の滞留を検知";
  } else if (
    canDrill &&
    inDrill(c) &&
    (value === "limit" || value === "release")
  ) {
    state.limited = value === "limit";
    label = state.limited ? "優先受付に変更" : "通常受付に復帰";
  } else if (
    value === "restore" &&
    canDrill &&
    state.phase === "fault" &&
    c.nodes.find((n) => n.host === "ledger")?.running
  ) {
    state.phase = "starting";
    label = "台帳サービスの再起動を開始";
  } else if (
    value === "tick" &&
    canDrill &&
    ["fault", "starting", "draining"].includes(state.phase)
  ) {
    state.elapsed += 10;
    // Each simulated interval adds six updates. A healthy pipeline can commit twelve.
    const delivered = up && state.phase === "draining";
    const accepted = state.limited ? 2 : 6;
    state.rejected = (state.rejected ?? 0) + 6 - accepted;
    state.pending = Math.max(
      0,
      state.pending + accepted - (delivered ? 12 : 0),
    );
    state.peak = Math.max(state.peak, state.pending);
    if (
      state.phase === "starting" &&
      c.nodes.find((n) => n.host === "ledger")?.running
    )
      state.phase = "draining";
    label =
      (delivered ? "更新処理" : "保留") +
      " ・ 受付" +
      accepted +
      "件" +
      (state.limited ? "／再申請4件" : "");
  } else if (
    value === "verify" &&
    canDrill &&
    up &&
    state.phase === "draining" &&
    !state.pending &&
    !state.limited
  ) {
    state.phase = "verified";
    delete state.cache;
    label = "全経路の復旧を確認";
    state.outcomes = [
      state.elapsed +
        "秒で復旧 ・ 最大滞留 " +
        state.peak +
        " 件 ・ 再申請 " +
        (state.rejected ?? 0) +
        " 件",
      ...(state.outcomes ?? []),
    ].slice(0, 5);
  } else if (
    value === "cancel" &&
    canDrill &&
    ["fault", "starting", "draining"].includes(state.phase)
  ) {
    state.phase = "normal";
    state.limited = false;
    state.rejected = 0;
    state.elapsed = 0;
    state.pending = 0;
    delete state.cache;
    label = "追加訓練を終了";
  } else return false;
  sample(c, now, label);
  return true;
}
export function inDrill(c: Case) {
  return !!c.ops && ["fault", "starting", "draining"].includes(c.ops.phase);
}
