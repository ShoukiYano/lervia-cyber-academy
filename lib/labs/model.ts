import { z } from "zod";
import type { Result } from "../shell";
export const formats = [
  "TEXT",
  "NUMBER",
  "FLAG",
  "MULTIPLE_CHOICE",
  "MULTIPLE_SELECT",
  "TRUE_FALSE",
  "NO_ANSWER",
  "AUTO_CHECK",
  "FILE_STATE",
  "ORDERING",
] as const;
export const templates = [
  "Linux Server",
  "Web Server",
  "File Server",
  "Database Server",
  "Mail Server",
  "Monitoring Server",
  "Corporate Network",
  "Incident Investigation Server",
];
export const sites: Record<string, string> = {
  portal: "社内ポータル｜案内番号は ORBIT。社員向けの情報を掲載します。",
  shop: "商品管理｜倉庫 A / 商品コード N-08 / 在庫 24",
  docs: "ファイル管理｜report.txt と service.txt を保管中",
  monitor: "監視センター｜直近の応答 200 / 12 ms",
  login:
    "サインイン｜本人確認を認証、アクセスの可否の判定を認可と呼びます。ログイン試行の制限と多要素認証を利用します。",
  support: "お問い合わせ管理｜受付番号 T-204 / 調査中",
  company: "企業案内｜Lervia Observatory は観測データを管理しています。",
};
const short = z.string().trim().min(1).max(450);
export const definition = z.object({
  id: z.number().int().min(1).max(9999),
  title: short,
  description: short,
  level: short,
  category: short,
  template: z.enum(templates as [string, ...string[]]),
  minutes: z.number().refine((n) => [0, 30, 60, 90, 120].includes(n)),
  xp: z.number().int().min(1).max(500),
  published: z.boolean(),
  files: z.record(
    z
      .string()
      .regex(/^[a-zA-Z0-9_.-]{1,60}$/)
      .refine(
        (x) =>
          ![".", "..", "__proto__", "Documents", "constructor"].includes(x),
      ),
    z.string().max(4096),
  ),
  pages: z.record(z.string().regex(/^[a-z]{1,24}$/), short),
  tasks: z
    .array(
      z.object({
        title: short,
        question: short,
        type: z.enum(formats),
        answer: short,
        options: z.array(short).max(10),
        hints: z.array(short).length(5),
        why: short,
      }),
    )
    .min(2)
    .max(30),
});
export type Room = z.infer<typeof definition>;
export type Task = Room["tasks"][number];
export type PublicRoom = Omit<Room, "files" | "tasks" | "pages"> & {
  tasks: Omit<Task, "hints" | "answer" | "why">[];
};
export type Status =
  | "OFF"
  | "BOOTING"
  | "RUNNING"
  | "CONNECTED"
  | "PAUSED"
  | "RESTARTING"
  | "STOPPING"
  | "EXPIRED"
  | "ERROR";
export type Machine = {
  machineId: string;
  sessionId: string;
  machineName: string;
  machineType: "box" | "lab";
  hostname: string;
  virtualIpAddress: string;
  operatingSystem: string;
  status: Status;
  startedAt: number;
  expiresAt: number;
  createdAt: number;
  updatedAt: number;
  virtualUsers: string[];
  virtualProcesses: string[];
  virtualServices: string[];
  virtualLogs: string[];
  virtualNetwork: string;
};
export type CaseNode = {
  host: string;
  role: string;
  ip: string;
  skew: number;
  running: boolean;
};
export type Observation = {
  id: string;
  host: string;
  stamp: string;
  time: string;
  trace: string;
  body: string;
};
export type Session = {
  trail?: import("./voyage").Leg[];
  dispatch?: import("./dispatch").Run;
  investigation?: {
    ops?: import("./operations").Operations;
    applied?: boolean;
    readings?: {
      tool: string;
      ids: string[];
      phase: string;
      online: string[];
      at: number;
    }[];
    fresh?: boolean;
    sources?: string[];
    nodes: CaseNode[];
    selected?: string;
    evidence: Observation[];
    note: string;
  };
  sessionId: string;
  owner: string;
  room: number;
  version: number;
  box: Machine;
  lab: Machine;
  startedAt: number;
  expiresAt: number;
  network: string;
  linkAt: number;
  events: string[];
  r: Result;
  files: Record<string, string>;
  disk?: Record<string, string | null>;
  pages: Record<string, string>;
  done: number;
  attempts: number[];
  hints: string[][];
  explanations: string[];
  earned: number;
  visited: string[];
  completedAt: number;
};
export type View = Omit<Session, "owner" | "files" | "disk"> & {
  observations?: Observation[];
  dispatchInfo?: ReturnType<typeof import("./dispatch").dispatchInfo>;
  summary?: string;
  proof?: string;
  now: number;
  feedback: string;
  wrong: boolean;
  roomData: PublicRoom;
};
export type Action = {
  kind:
    | "sync"
    | "start"
    | "pause"
    | "stop"
    | "restart"
    | "reset"
    | "resume"
    | "extend"
    | "answer"
    | "hint"
    | "command"
    | "visit"
    | "ops"
    | "node"
    | "apply"
    | "dispatch"
    | "select"
    | "note"
    | "retry";
  machine?: "box" | "lab";
  value?: string;
  index?: number;
};
export const online = (m: Machine) =>
  ["RUNNING", "CONNECTED"].includes(m.status);
export function publicRoom(room: Room): PublicRoom {
  const {
    id,
    title,
    description,
    level,
    category,
    template,
    minutes,
    xp,
    published,
    tasks,
  } = room;
  return {
    id,
    title,
    description,
    level,
    category,
    template,
    minutes,
    xp,
    published,
    tasks: tasks.map(({ title, question, type, options }) => ({
      title,
      question,
      type,
      options,
    })),
  };
}
export const urlFor = (host: string) => "http://" + host + ".lab.test";
export const formatTime = (seconds: number) =>
  [Math.floor(seconds / 60), seconds % 60]
    .map((n) => String(n).padStart(2, "0"))
    .join(":");
