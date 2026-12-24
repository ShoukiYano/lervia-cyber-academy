import { randomUUID } from "node:crypto";
import { initial, execute, home, type Result } from "../shell";
import {
  type Machine,
  type Room,
  type Session,
  type Action,
  type Task,
  type View,
  online,
  publicRoom,
} from "./model";
import { incident, needed, nodes, observations } from "./incidents";
import {
  visibleRecords as records,
  readTool,
  invalidate,
  recovered,
} from "./readings";
import { fieldFor, requiredTool } from "./field";
import { isLesson } from "../replay";
import {
  dispatchInfo,
  dispatchNodes,
  dispatchSummary,
  newRun,
  playDispatch,
  scenario,
  spend,
} from "./dispatch";
import {
  health,
  describe,
  sample,
  operate,
  inDrill,
  logLines,
  status,
} from "./operations";
function sitesFor(s: Session) {
  if (s.network !== connected) return {};
  const c = s.investigation;
  if (!c) return s.pages;
  const pages: Record<string, string> = {};
  for (const n of c.nodes) if (n.running) pages[n.host] = s.pages[n.host];
  if (s.dispatch?.decision !== undefined && pages.front)
    pages.front += "　／　対応後　" + dispatchInfo(s)?.result;
  if (recovered(s)) {
    const row = observations(s.room, true).at(-1)!;
    if (pages[row.host])
      pages[row.host] =
        "対応後の確認｜" +
        row.body +
        "　／　対応前の記録　" +
        pages[row.host].replace("｜", "　");
  }
  for (const h of health(c)) {
    if (h.code === 503) pages[h.host] = "503 Service Unavailable｜" + h.reason;
    if (h.cached && pages[h.host])
      pages[h.host] =
        (c.ops?.cache ?? pages[h.host]) + "　／　キャッシュ表示 ・ 更新保留";
  }
  return pages;
}
function syncHealth(s: Session) {
  const n = s.r.v.network,
    c = s.investigation;
  if (n?.connected && c) {
    n.services = health(c);
    n.health = [
      ...n.services.map(describe),
      "queue=" +
        (c.ops?.pending ?? 0) +
        " admission=" +
        (c.ops?.limited ? "priority" : "normal") +
        " rejected=" +
        (c.ops?.rejected ?? 0),
    ].join("\n");
    n.log = logLines(c).slice(0, 12).join("\n");
  }
}
function mountLogs(s: Session) {
  const c = s.investigation;
  if (!c) return;
  const v = s.r.v,
    rows = records(s);
  if (s.network === connected) v.files["/evidence"] = null;
  else {
    delete v.files["/evidence"];
    if (v.cwd === "/evidence") v.cwd = home;
  }
  for (const n of c.nodes) {
    const path = "/evidence/" + n.host + ".log";
    const data = rows.filter((r) => r.host === n.host);
    if (data.length)
      v.files[path] =
        data.map((r) => [r.id, r.stamp, r.trace, r.body].join(" ")).join("\n") +
        "\n";
    else delete v.files[path];
  }
}
const mount = home + "/lab";
export const connected = "接続完了";
export function blank(): Result {
  return { v: initial(), used: [], trace: [], out: "", error: "" };
}
export function createSession(room: Room, owner: string, now: number): Session {
  const sessionId = randomUUID();
  function machine(box: boolean): Machine {
    const type = box ? "box" : "lab";
    return {
      machineId: randomUUID(),
      sessionId,
      machineName: box ? "Lervia Box" : "Lab Machine",
      machineType: type,
      hostname: box ? "lervia" : "node-" + room.id + ".lab.test",
      virtualIpAddress: box
        ? "192.0.2.10"
        : "192.0.2." + (20 + (room.id % 200)),
      operatingSystem: box ? "Lervia Linux" : room.template,
      status: "OFF",
      createdAt: now,
      updatedAt: now,
      startedAt: 0,
      expiresAt: 0,
      virtualUsers: box ? ["student"] : ["operator", "observer"],
      virtualServices: box
        ? ["Terminal", "Browser"]
        : ["HTTPS", "Logs", room.template],
      virtualProcesses: box ? ["init", "terminal"] : ["init", "web", "logger"],
      virtualLogs: [],
      virtualNetwork: "未接続",
    };
  }
  return {
    sessionId,
    owner,
    room: room.id,
    dispatch: scenario(room.id) ? newRun() : undefined,
    investigation: scenario(room.id)
      ? { nodes: dispatchNodes(room.id), note: "", evidence: [] }
      : incident(room.id)
        ? { nodes: nodes(room.id), note: "", evidence: [] }
        : undefined,
    version: 0,
    box: machine(true),
    lab: machine(false),
    startedAt: 0,
    expiresAt: 0,
    network: "未接続",
    linkAt: 0,
    events: [],
    r: blank(),
    files: {},
    pages: {},
    done: 0,
    attempts: [],
    hints: [],
    explanations: [],
    earned: 0,
    visited: [],
    completedAt: 0,
  };
}
function log(s: Session, now: number, text: string) {
  s.events = [
    new Date(now).toISOString().slice(11, 19) + " UTC  " + text,
    ...s.events,
  ].slice(0, 80);
}
function persist(s: Session) {
  const files = s.r.v.files;
  if (files[mount] === null)
    s.disk = Object.fromEntries(
      Object.entries(files).filter(([k]) => k.startsWith(mount + "/")),
    );
}
function detach(s: Session) {
  const v = s.r.v;
  if (Object.hasOwn(v.files, mount)) {
    for (const p of Object.keys(v.files))
      if (p === mount || p.startsWith(mount + "/")) {
        delete v.files[p];
      }
    if (v.cwd === mount || v.cwd.startsWith(mount + "/")) v.cwd = home;
    s.r.out = "";
    s.r.trace = [];
  }
}
function sync(s: Session, now: number) {
  const before = s.network;
  const expired = !!s.expiresAt && s.expiresAt <= now;
  for (const m of [s.box, s.lab]) {
    m.expiresAt = s.expiresAt;
    if (expired) m.status = "EXPIRED";
    else if (m.status === "STOPPING" && now - m.updatedAt >= 350)
      m.status = "OFF";
    else if (
      ["RESTARTING", "BOOTING"].includes(m.status) &&
      now - m.updatedAt >= 1050
    ) {
      m.status = "RUNNING";
      m.startedAt = now;
      log(s, now, m.machineName + " 起動完了");
    }
  }
  if (expired) s.network = "タイムアウト";
  else if (online(s.box) && online(s.lab)) {
    if (!s.linkAt) s.linkAt = now;
    s.network = now - s.linkAt >= 450 ? connected : "接続中";
  } else {
    s.linkAt = 0;
    s.network = [s.box, s.lab].some((m) =>
      ["BOOTING", "RESTARTING"].includes(m.status),
    )
      ? "接続準備中"
      : s.startedAt
        ? "切断"
        : "未接続";
  }
  const ready = s.network === connected;
  if (!ready) {
    detach(s);
    invalidate(s);
  } else if (before !== connected) {
    const v = s.r.v;
    v.files[mount] = null;
    if (s.disk) Object.assign(v.files, s.disk);
    else
      for (const [k, data] of Object.entries(s.files))
        v.files[mount + "/" + k] = data;
  }
  for (const m of [s.box, s.lab]) {
    if (online(m)) m.status = ready ? "CONNECTED" : "RUNNING";
    m.virtualNetwork = s.network;
  }
  mountLogs(s);
  s.r.v.network = {
    ip: s.box.virtualIpAddress,
    target: s.lab.virtualIpAddress,
    host: s.lab.hostname,
    connected: ready,
  };
  if (ready && before !== connected && s.investigation)
    sample(s.investigation, now, "接続確認");
  syncHealth(s);
  if (before !== s.network)
    log(
      s,
      now,
      s.network +
        " ・ " +
        s.box.virtualIpAddress +
        " ⇄ " +
        s.lab.virtualIpAddress,
    );
}
function flag(s: Session) {
  return (
    Object.values(s.files)
      .join(" ")
      .match(/LERVIA\{[a-z0-9]+\}/)?.[0] ||
    "LERVIA{" + randomUUID().replaceAll("-", "").slice(0, 12) + "}"
  );
}
function loadFiles(s: Session, room: Room) {
  s.files = {};
  s.disk = undefined;
  const answer = flag(s);
  s.files = Object.fromEntries(
    Object.entries(room.files).map(([k, v]) => [
      k,
      v.replaceAll("{{FLAG}}", answer),
    ]),
  );
  s.pages = room.pages;
}
function validate(s: Session, t: Task, value: string) {
  switch (t.type) {
    case "AUTO_CHECK":
      return s.network === connected;
    case "NO_ANSWER": {
      if (t.answer.startsWith("site:"))
        return s.visited.includes(t.answer.slice(5));
      const line = s.r.v.history.at(-1) || "";
      if (!s.r.used.includes(t.answer) || s.r.error || s.r.v.status !== 0)
        return false;
      if (t.answer === "cd") return s.r.v.cwd === home;
      if (t.answer === "ls" && s.room === 3) return s.r.out.includes(".index");
      if (t.answer === "ls" && s.room === 2)
        return s.r.out.includes("report.txt");
      return line.trim().length > 0;
    }
    case "FILE_STATE": {
      const [kind, path, expected] = t.answer.split(":"),
        p = home + "/" + path,
        f = s.r.v.files[p];
      return kind === "dir"
        ? f === null
        : kind === "mode"
          ? typeof f === "string" && s.r.v.mode[p] === expected
          : kind === "copy"
            ? typeof f === "string" && f === s.files[expected]
            : kind === "content"
              ? f === expected
              : typeof f === "string";
    }
    case "NUMBER":
      return (
        !!value.trim() &&
        Number.isFinite(Number(value)) &&
        Number(value) === Number(t.answer)
      );
    case "FLAG":
      return value.trim() === flag(s);
    case "MULTIPLE_SELECT":
      return (
        value.split("|").sort().join("|") ===
        t.answer.split("|").sort().join("|")
      );
    case "TEXT":
      return (
        value.trim().normalize("NFKC").toLowerCase() === t.answer.toLowerCase()
      );
    default:
      return value === t.answer;
  }
}
const auto = ["AUTO_CHECK", "NO_ANSWER", "FILE_STATE"];
export function advance(s: Session, room: Room, a: Action, now: number) {
  sync(s, now);
  let feedback = "",
    wrong = false;
  const key = a.machine || "box",
    m = s[key],
    value = a.value || "";
  const expired = s.network === "タイムアウト";
  const duration = room.minutes * 60000;
  if (a.kind === "extend" && s.startedAt && duration && !expired) {
    s.expiresAt += 1800000;
    log(s, now, "30分延長");
  }
  if (a.kind === "resume" && expired) {
    s.expiresAt = now + duration;
    s.startedAt = now;
    s.linkAt = 0;
    for (const n of [s.box, s.lab]) n.status = "OFF";
    log(s, now, "セッション再開");
  }
  if (a.kind === "retry" && s.done === room.tasks.length) {
    const earned = s.earned,
      version = s.version;
    const prev = s.dispatch;
    Object.assign(s, createSession(room, s.owner, now), { earned, version });
    if (prev?.ending)
      s.dispatch = newRun(
        [
          prev.ending +
            " ・ " +
            prev.turn +
            "手 ・ " +
            scenario(s.room)!.response[prev.decision!],
          ...prev.previous,
        ].slice(0, 8),
      );
  }
  if (!expired) {
    const transition = () => {
      if (a.kind === "start" && ["OFF", "PAUSED", "ERROR"].includes(m.status)) {
        if (!s.startedAt) {
          s.startedAt = now;
          s.expiresAt = duration ? now + duration : 0;
        }
        if (key === "lab" && !Object.keys(s.files).length) loadFiles(s, room);
        m.status = m.status === "PAUSED" ? "RUNNING" : "BOOTING";
      } else if (a.kind === "restart" && (online(m) || m.status === "PAUSED"))
        m.status = "RESTARTING";
      else if (a.kind === "stop" && m.status !== "OFF") m.status = "STOPPING";
      else if (a.kind === "pause" && online(m)) m.status = "PAUSED";
      else if (a.kind === "reset") {
        if (key === "box") {
          const current = s.r.v;
          s.r = blank();
          for (const map of ["owners", "mode", "groups"] as const)
            for (const p in current[map])
              if (p.startsWith(mount + "/")) s.r.v[map][p] = current[map][p];
        } else {
          detach(s);
          for (const map of [s.r.v.owners, s.r.v.mode, s.r.v.groups])
            for (const p in map) if (p.startsWith(mount + "/")) delete map[p];
          loadFiles(s, room);
          s.visited = [];
          if (s.investigation) delete s.investigation.ops;
          if (s.investigation)
            s.investigation.nodes = s.dispatch
              ? dispatchNodes(s.room)
              : nodes(s.room);
        }
        m.status = "OFF";
        m.startedAt = 0;
      } else return;
      m.updatedAt = now;
      m.virtualLogs = [a.kind, ...m.virtualLogs].slice(0, 20);
      log(s, now, m.machineName + " / " + a.kind);
    };
    transition();
    sync(s, now);
    const c = s.investigation;
    if (c && s.network === connected) {
      if (a.kind === "ops" && operate(s, value, now, sitesFor(s).edge)) {
        log(s, now, c.ops!.samples[0].label);
      }
      if (a.kind === "node" && !s.dispatch?.ending) {
        const node = c.nodes.find((n) => n.host === value);
        if (node) {
          node.running = !node.running;
          sample(c, now, node.host + (node.running ? " 起動" : " 停止"));
          if (s.dispatch)
            spend(s, node.host + (node.running ? " を起動" : " を停止"));
          invalidate(s);
          log(s, now, node.host + (node.running ? " 起動" : " 停止"));
          if (!records(s).some((r) => r.id === c.selected))
            c.selected = undefined;
          mountLogs(s);
        }
      }
      if (
        a.kind === "apply" &&
        fieldFor(s.room) &&
        s.done === 7 &&
        !c.applied &&
        c.nodes.every((n) => n.running)
      ) {
        c.applied = true;
        invalidate(s);
        mountLogs(s);
        log(s, now, "変更を適用・確認記録を受信");
      }
      if (a.kind === "note") c.note = value;
      if (a.kind === "select" && a.index === s.done && needed(s.room, s.done)) {
        const tool = requiredTool(s.room, s.done);
        const last = c.readings?.[0];
        c.selected =
          !tool || (c.fresh && last?.tool === tool && last.ids.includes(value))
            ? records(s).find((r) => r.id === value)?.id
            : undefined;
      }
    }
    if (a.kind === "command" && online(s.box) && value.trim()) {
      const [name, mode] = value.trim().split(/\s+/);
      const run =
        s.dispatch &&
        s.network === connected &&
        s.done > 0 &&
        isLesson(name) &&
        ["--detail", "--speed", "--sample", "--find", "--save"].includes(mode);
      const before = run ? structuredClone(s.dispatch) : undefined;
      if (run) {
        spend(s, name + " で観測");
        mountLogs(s);
      }
      if (c && s.network === connected && value.trim() === "labstatus")
        sample(c, now, "端末監視");
      syncHealth(s);
      const r = execute(s.r.v, value, (tool) => readTool(s, tool).text);
      if (before && (r.error || JSON.stringify(r).length > 180000)) {
        s.dispatch = before;
        mountLogs(s);
      }
      if (JSON.stringify(r).length > 180000)
        feedback = "演習用の保存容量を超えました。";
      else {
        const [tool, opt] = value.trim().split(/\s+/);
        if (
          c &&
          s.network === connected &&
          isLesson(tool) &&
          !r.error &&
          ["--detail", "--sample", "--speed", "--find"].includes(opt) &&
          !s.dispatch?.ending
        ) {
          const { rows, phase, online } = readTool(s, tool);
          const ids = rows
            .filter((row) =>
              r.out.split("\n").some((line) => line.startsWith(row.id + " ")),
            )
            .map((row) => row.id);
          c.readings = [
            { tool, ids, phase, online, at: now },
            ...(c.readings || []),
          ].slice(0, 16);
          c.fresh = true;
          if (fieldFor(s.room)) c.selected = undefined;
        }
        s.r = r;
        if (s.network === connected) persist(s);
        s.box.virtualProcesses = r.v.jobs;
        log(s, now, "端末 ・ " + value.slice(0, 90));
      }
    }
    if (
      a.kind === "visit" &&
      s.network === connected &&
      (Object.hasOwn(sitesFor(s), value) ||
        c?.nodes.some((n) => n.host === value))
    ) {
      const h = c && health(c).find((n) => n.host === value);
      if (c) sample(c, now, "GET /", value);
      if (!h || h.code === 200) s.visited = [...new Set([...s.visited, value])];
      log(s, now, "GET " + value + ".lab.test / " + (h ? status(h) : "200 OK"));
    }
  }
  syncHealth(s);
  if (s.dispatch && s.done > 0) {
    if (
      a.kind === "dispatch" &&
      a.value === "finish" &&
      inDrill(s.investigation!)
    )
      feedback =
        "調査デスクの運用監視で復旧確認を行うか、追加訓練を終了してください。";
    else playDispatch(s, a, now);
    mountLogs(s);
    s.version++;
    return { feedback, wrong };
  }
  const i = s.done,
    t = room.tasks[i];
  if (t && a.kind === "hint" && a.index === i && s.network === connected) {
    const h = s.hints[i] || [];
    if (h.length < 5)
      s.hints[i] = [...h, t.hints[h.length].replaceAll("{{FLAG}}", flag(s))];
  }
  const relevant =
    t &&
    (t.type === "AUTO_CHECK" ||
      ((t.type === "NO_ANSWER" || t.type === "FILE_STATE") &&
        (a.kind === "command" || a.kind === "visit")) ||
      (a.kind === "answer" && a.index === i));
  if (t && s.network === connected && relevant) {
    if (a.kind === "answer" && a.index === i)
      s.attempts[i] = (s.attempts[i] || 0) + 1;
    const probe = needed(s.room, i),
      c = s.investigation;
    const row = c && records(s).find((r) => r.id === c.selected);
    const expected = requiredTool(s.room, i),
      reading = c?.readings?.[0];
    const measured =
      !expected ||
      !!(
        c?.fresh &&
        reading?.tool === expected &&
        row &&
        reading.ids.includes(row.id)
      );
    const validProof =
      !probe || row?.id === observations(s.room, i === 7)[probe[2]].id;
    const visited =
      !c ||
      t.type !== "NO_ANSWER" ||
      (a.kind === "visit" &&
        "site:" + value === t.answer &&
        Object.hasOwn(sitesFor(s), value));
    if (measured && validProof && visited && validate(s, t, value)) {
      if (c && row && probe) {
        c.evidence.push(row);
        if (expected) (c.sources ??= []).push(expected);
        c.selected = undefined;
      }
      s.explanations[i] = t.why;
      s.done++;
      if (c && fieldFor(s.room)) invalidate(s);
      if (c && s.done === 7 && !fieldFor(s.room)) {
        mountLogs(s);
        log(s, now, "対応を実施・検証記録を受信");
      }
      const old = s.earned;
      s.earned = Math.max(old, s.done * room.xp);
      feedback = "正解　+" + (s.earned - old) + " XP";
      if (s.done === room.tasks.length) s.completedAt = now;
      log(s, now, "Task " + (i + 1) + " 完了");
    } else if (a.kind === "answer") {
      feedback = !measured
        ? "現在の機器状態で " +
          expected +
          " を実行し、出力から証拠を選択してください。"
        : !validProof
          ? "設問の根拠となる通信ログを選び直してください。"
          : auto.includes(t.type)
            ? "操作を確認できません。教材の条件を確認してください。"
            : "不正解です。資料を確認して再挑戦しましょう。";
      wrong = true;
    }
  } else if (a.kind === "answer" && !online(s.lab))
    feedback = "2台を起動し、接続完了を待ってください。";
  s.version++;
  return { feedback, wrong };
}
export function present(
  s: Session,
  room: Room,
  now: number,
  result: { feedback: string; wrong: boolean },
): View {
  const data = {
    ...s,
    disk: undefined,
    files: undefined,
    owner: undefined,
    pages: sitesFor(s),
    observations: s.investigation ? records(s) : undefined,
    dispatchInfo: dispatchInfo(s),
    summary: s.dispatch
      ? dispatchSummary(s)
      : s.completedAt
        ? incident(s.room)?.summary
        : undefined,
    r: online(s.box) ? s.r : blank(),
  };
  return { ...data, now, ...result, roomData: publicRoom(room) };
}
