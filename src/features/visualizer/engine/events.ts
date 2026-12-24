import {
  commands,
  type Result,
  type VM,
  type Stage,
  previewTree,
} from "../../../../lib/shell";
import { replay } from "../../../../lib/replay";
import { status, type Health } from "../../../../lib/labs/operations";
import { lookup } from "../../../../lib/toolkit";
export type Category =
  | "COMMAND"
  | "PROCESS"
  | "NETWORK"
  | "PACKET"
  | "HTTP"
  | "AUTHENTICATION"
  | "FILESYSTEM"
  | "OUTPUT"
  | "ERROR"
  | "COMPLETE";
export type Packet = {
  protocol: string;
  length: number;
  data: string;
  layers: string[];
};
export type SimulationEvent = {
  id: string;
  sessionId: string;
  executionId: string;
  sequence: number;
  timestamp: number;
  duration: number;
  category: Category;
  type: string;
  title: string;
  description: string;
  status: "RUNNING" | "SUCCESS" | "WARNING" | "FAILED";
  source?: string;
  destination?: string;
  packet?: Packet;
  stage?: Stage;
  screen: string;
  applied: boolean;
};
export type Input = {
  nodes?: import("../../../../lib/labs/model").CaseNode[];
  before: VM;
  result: Result;
  line: string;
  sessionId: string;
  page?: { url: string; body: string; service?: Health };
};
export function snapshot(v: VM) {
  const tree = previewTree(v);
  return {
    tree,
    cwd: v.cwd,
    jobs: v.jobs,
    network: v.network ?? {
      ip: "192.0.2.7",
      target: "192.0.2.8",
      connected: true,
      host: "lab.test",
    },
    mask: v.mask,
  };
}
export type Snapshot = ReturnType<typeof snapshot>;
export function differences(
  a: Record<string, string>,
  b: Record<string, string>,
) {
  return [...new Set([...Object.keys(a), ...Object.keys(b)])]
    .filter((k) => a[k] !== b[k])
    .map((key) => ({ key, before: a[key], after: b[key] }));
}
export function build(
  { before, result: r, line, sessionId, page, nodes = [] }: Input,
  executionId: string,
) {
  const events: SimulationEvent[] = [],
    start = snapshot(before),
    end = snapshot(r.v),
    net = end.network;
  const cmd = page
      ? "browser"
      : (r.stages?.[0]?.command ?? line.split(/\s/)[0]),
    tool = lookup(cmd);
  if (
    sessionId.startsWith("tools-") &&
    !Object.hasOwn(start.tree, "/brief.txt") &&
    end.tree["/brief.txt"]
  )
    start.tree["/brief.txt"] = end.tree["/brief.txt"];
  const output = page?.body ?? (r.error || r.out);
  let timestamp = 0,
    screen = "",
    applied = false;
  function emit(
    category: Category,
    title: string,
    description: string,
    extra: Partial<SimulationEvent> = {},
  ) {
    const sequence = events.length,
      duration =
        category === "COMPLETE" ? 0 : category === "OUTPUT" ? 520 : 940;
    events.push({
      id: executionId + "-" + sequence,
      sessionId,
      executionId,
      sequence,
      timestamp,
      duration,
      category,
      type: category,
      title,
      description,
      status: "RUNNING",
      screen,
      applied,
      ...extra,
    });
    timestamp += extra.duration ?? duration;
  }
  emit(
    "COMMAND",
    page ? "URL を読み取る" : "入力を分解",
    page
      ? page.url + " は教材内のページです。"
      : (tool?.goal ?? commands[cmd] ?? "登録された命令と引数を確認します。"),
  );
  const { ip } = net,
    target =
      nodes.find((n) => page?.url.split("/")[2] === n.host + ".lab.test")?.ip ??
      net.target,
    dns = "192.0.2.53";
  function packet(
    protocol: string,
    title: string,
    description: string,
    source: string,
    destination: string,
    length: number,
    data = title,
    failed = false,
  ) {
    const layers = [
      "Ethernet",
      "IP",
      ...(protocol === "DNS"
        ? ["UDP", "DNS"]
        : protocol === "HTTP"
          ? ["TCP", "HTTP", "Application"]
          : [protocol]),
    ];
    emit(protocol === "HTTP" ? "HTTP" : "PACKET", title, description, {
      source,
      destination,
      status: failed
        ? "FAILED"
        : protocol === "DNS"
          ? "SUCCESS"
          : title === "SYN"
            ? "WARNING"
            : "SUCCESS",
      packet: { protocol, length, data, layers },
    });
  }
  const service = page?.service;
  const success = !!page || !r.error;
  const timeout = service?.code === 0;
  const failed = service?.code === 503;
  if (cmd === "labstatus" && success) {
    for (const h of r.v.network?.services ?? []) {
      emit("NETWORK", "応答確認 ・ " + h.host, h.reason, {
        source: ip,
        destination: h.ip,
      });
      if (h.code === 0)
        emit(
          "ERROR",
          h.host + " ・ TIMEOUT",
          "応答なし。機器の稼働状態を確認します。",
          { status: "FAILED" },
        );
      else
        packet(
          "HTTP",
          h.host + " ・ " + status(h),
          h.reason,
          h.ip,
          ip,
          96,
          "HTTP/1.1 " + status(h) + "\n" + h.ms + " ms",
          h.code === 503,
        );
    }
  }
  if (tool && success && /\s--(?:detail|speed)(?:\s|$)/.test(line)) {
    const lesson = replay(
      cmd,
      line.split(/\s+/).slice(1),
      r.v.network ? "仮想ラボ" : undefined,
    );
    for (const title of lesson.frames)
      emit("PROCESS", title, tool.goal, { duration: 1600 / lesson.speed });
  }
  const example =
    !!page ||
    (["wireshark", "tcpdump", "burpsuite"].includes(cmd) &&
      /--sample|--detail/.test(line) &&
      !r.v.network);
  const http = !!page || (example && cmd === "burpsuite");
  const url = page?.url ?? "http://portal.lab.test/profile";
  const name = page ? url.split("/")[2] : http ? "portal.lab.test" : net.host;
  if (
    success &&
    (example || ["dig", "nslookup", "ping", "traceroute"].includes(cmd))
  ) {
    if (cmd !== "tcpdump" && !/^\d+\./.test(line.split(/\s+/)[1] ?? "")) {
      packet(
        "DNS",
        "名前を問い合わせる",
        "名前から宛先の番号を調べるため、DNS に質問します。",
        ip,
        dns,
        72,
        "A " + name,
      );
      packet(
        "DNS",
        "アドレスを受け取る",
        "宛先が分かりました。返った値と教材の機器を照合します。",
        dns,
        ip,
        88,
        name + " → " + target,
      );
    }
    if (["ping", "traceroute"].includes(cmd)) {
      packet(
        "ICMP",
        "到達確認",
        "仮想機器が応答できるか確認します。",
        ip,
        target,
        64,
      );
      packet(
        "ICMP",
        "応答",
        "応答が返りました。サイトの正常動作まで保証するものではありません。",
        target,
        ip,
        64,
      );
    }
  }
  if (success && example) {
    packet(
      "TCP",
      "SYN",
      "接続の開始を提案して相手の返答を待ちます。",
      ip,
      target,
      60,
    );
    if (timeout) {
      emit(
        "ERROR",
        "接続タイムアウト",
        "名前解決は成功しましたが、接続要求に応答がありません。機器の状態を確認してください。",
        { status: "FAILED", duration: service.ms },
      );
    } else {
      packet(
        "TCP",
        "SYN-ACK",
        "相手の提案を確認し、こちらの開始番号も伝えます。",
        target,
        ip,
        60,
      );
      packet(
        "TCP",
        "ACK",
        "返答を受け取ったことを知らせます。",
        ip,
        target,
        52,
      );
      emit(
        "NETWORK",
        "ESTABLISHED",
        "双方向の確認が済み、データを送れる状態です。",
        { source: ip, destination: target, status: "SUCCESS" },
      );
      if (cmd === "wireshark")
        packet(
          "TCP",
          "教材例 ・ 旧倉庫への通信拒否",
          "旧宛先への繰り返しを確認。廃止済みの設定と照合します。",
          ip,
          "192.0.2.64",
          52,
          "拒否 ×12 の代表例",
          true,
        );
    }
  }
  if (http && success && !timeout) {
    const get =
      "GET " +
      url +
      " HTTP/1.1\nHost: " +
      name +
      (page ? "" : "\nCookie: sid=教材ID") +
      "\nBody: なし";
    packet(
      "HTTP",
      "HTTP 要求",
      "読みたいページを指定します。Host は対象サイト名です。",
      ip,
      target,
      142,
      get,
    );
    emit(
      "PROCESS",
      service ? "サービス応答の確認" : "閲覧条件を確認",
      service
        ? service.reason
        : "本人確認と、ページを閲覧する権限の判定を分けます。",
    );
    if (!service) {
      emit(
        "PROCESS",
        "Controller • 入力検証",
        "画面からの要求を読み、必要な入力の型と範囲を検証します。",
      );
      emit(
        "PROCESS",
        "Service • 認可",
        "教材の利用者が閲覧できる範囲を判定します。",
      );
      emit(
        "PROCESS",
        "Repository • データ取得",
        "許可された範囲で教材データを取得します。",
      );
      emit(
        "PROCESS",
        "Response • 応答生成",
        "画面で必要な項目だけを返します。",
      );
    }
    const response =
      "HTTP/1.1 " +
      (service ? status(service) : "200 OK") +
      "\nContent-Type: text/plain; charset=utf-8\n" +
      (page ? "" : "Set-Cookie: sid=更新ID; Secure; HttpOnly\n") +
      "\n" +
      (page?.body ?? "会員画面");
    packet(
      "HTTP",
      "HTTP 応答",
      service
        ? service.reason + " ・ " + service.ms + " ms"
        : "要求に対する状態と本文が返ります。200 は処理成功を表します。",
      target,
      ip,
      54 + new TextEncoder().encode(response).length,
      response,
      failed,
    );
    emit("HTTP", "ブラウザ描画", "受け取った本文を教材画面に表示します。");
  }
  for (const stage of page ? [] : (r.stages ?? [])) {
    const c = stage.command,
      t = lookup(c);
    const category =
      t?.category === 2
        ? "AUTHENTICATION"
        : /^(mkdir|touch|cp|mv|rm|chmod|cd|ls|cat|grep|wc|sort)$/.test(c)
          ? "FILESYSTEM"
          : "PROCESS";
    emit(
      category,
      c + " ・ " + (t?.scene ?? commands[c] ?? "処理"),
      t?.read ?? commands[c] ?? "命令の処理結果を確認します。",
      {
        stage,
        status: stage.error ? "FAILED" : stage.status ? "WARNING" : "SUCCESS",
      },
    );
    for (const note of stage.notes.slice(0, 12))
      emit(
        category,
        note.slice(0, 100),
        c === "grep"
          ? "入力を1行ずつ比較し、条件を満たした行だけを次へ渡します。"
          : "仮想端末が記録した中間結果です。",
        { stage, duration: 550 },
      );
  }
  applied = true;
  const changes = differences(start.tree, end.tree);
  if (changes.length || start.cwd !== end.cwd)
    emit(
      "FILESYSTEM",
      "仮想ディスクを更新",
      changes.length + " 件の差分 ・ 現在地 " + end.cwd,
      { status: "SUCCESS" },
    );
  if (!page && start.jobs.join() !== end.jobs.join())
    emit(
      "PROCESS",
      "プロセス一覧を更新",
      "処理中のプログラムに変化がありました。",
    );
  if (r.error && !page) {
    screen = r.error;
    emit("ERROR", "実行エラー", r.error, { status: "FAILED" });
  } else if (output) {
    const rows = output.split("\n"),
      step = Math.ceil(rows.length / (output.length > 8192 ? 4 : 30));
    for (let i = 0; i < rows.length; i += step) {
      screen = rows.slice(0, i + step).join("\n");
      emit(
        "OUTPUT",
        "出力 " + (i + 1) + " 行目",
        rows
          .slice(i, i + step)
          .join("\n")
          .slice(0, 240),
        { status: "SUCCESS" },
      );
    }
  }
  const error = page
    ? service && (timeout || failed)
      ? service.reason
      : ""
    : r.error;
  emit(
    "COMPLETE",
    error ? "エラーで終了" : "処理終了",
    error ||
      service?.reason ||
      tool?.read ||
      "出力と仮想環境の変化を確認してください。",
    { status: error ? "FAILED" : !page && r.v.status ? "WARNING" : "SUCCESS" },
  );
  return {
    executionId,
    nodes,
    cmd,
    line,
    events,
    start,
    end,
    error,
    output,
    example,
    changes,
    created: Date.now(),
  };
}
export type Recording = ReturnType<typeof build>;
