import { studyFlag } from "../branding";
import { terminalResponse } from "./manual";
import { traceFault } from "./duty-fleet";
import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { exercises } from "./content";
import {
  type Range,
  initialRange,
  orgFor,
  diagnostics,
  changeRange,
  previewRange,
  missingEvidence,
} from "./range";
import { passedDuty, advanceShift, updateShift, type Shift } from "./shift";
import { practical } from "./practical";
import { courseFor } from "./courses";
import { z } from "zod";
const key =
  process.env.LAB_SESSION_SECRET ||
  process.env.SUPABASE_SECRET_KEY ||
  randomBytes(32);
function mac(body: string) {
  return createHmac("sha256", key).update(body).digest();
}
export function sign(state: State, owner: string) {
  const body = Buffer.from(JSON.stringify(state)).toString("base64url");
  return body + "." + mac(owner + "|" + body).toString("base64url");
}
export function verify(proof: string, owner: string): State {
  const [body, sig] = proof.split(".");
  if (!timingSafeEqual(mac(owner + "|" + body), Buffer.from(sig, "base64url")))
    throw Error();
  return JSON.parse(Buffer.from(body, "base64url").toString());
}
export function checkCertificate(token: string) {
  const [body, sig, extra] = token.split(".");
  const signature = Buffer.from(sig, "base64url");
  const previous = process.env.LAB_PREVIOUS_CERT_SECRET;
  if (
    extra !== undefined ||
    signature.length !== 32 ||
    (!timingSafeEqual(mac("cert:" + body), signature) &&
      !(
        previous &&
        timingSafeEqual(
          createHmac("sha256", previous)
            .update("cert:" + body)
            .digest(),
          signature,
        )
      ))
  )
    throw Error();
  return JSON.parse(Buffer.from(body, "base64url").toString()) as {
    course: string;
    score: number;
    issued: number;
    serial: string;
  };
}
export type Run = {
  step: number;
  start: number;
  end: number;
  elapsed: number;
  best?: number;
  done?: number;
  due?: number;
  review: number;
  miss: number;
  hints: number[];
  report?: string;
  flag?: string;
  certificate?: string;
  score?: number;
  raceStart?: number;
  severity?: string;
  triageMs?: number;
};
export type State = {
  runs: Record<string, Run>;
  shift?: Shift;
  dutyPass?: Record<number, number>;
  terminalPass?: number;
  networkPass?: number;
  dutyBest?: Record<number, number>;
  practical?: Record<number, { at: number; event: string; score: number }>;
  ranges?: Record<number, Range>;
  races?: { id: string; at: number; ms: number; points: number }[];
  history: { at: number; id: string; event: string }[];
  version: number;
};
export const empty = (): State => ({ runs: {}, history: [], version: 0 });
export const request = z.object({
  guest: z.uuid(),
  change: z
    .object({
      op: z.enum([
        "power",
        "preserve",
        "fix",
        "probe",
        "reset",
        "scenario",
        "watch",
        "diagnose",
        "hold",
        "forward",
        "fallback",
        "divert",
        "repair",
      ]),
      node: z.number().int().min(0).max(14),
      cause: z.number().int().min(0).max(7).optional(),
      evidence: z
        .array(z.string().regex(/^E\d{3}$/))
        .length(2)
        .optional(),
      revision: z.number().int().nonnegative(),
    })
    .optional(),
  duty: z
    .object({
      op: z.enum([
        "begin",
        "inspect",
        "decide",
        "skip",
        "review",
        "contain",
        "trace",
        "terminal",
      ]),
      training: z.boolean().optional(),
      terminal: z
        .string()
        .max(96)
        .regex(/^soc [a-z0-9 -]+$/)
        .optional(),
      index: z.number().int().min(0).max(5),
      failed: z.number().int().min(0).max(14).optional(),
      blocked: z.number().int().min(0).max(14).optional(),
      rank: z.number().int().min(0).max(3).optional(),
      reason: z.number().int().min(0).max(4).optional(),
      version: z.number().int().nonnegative(),
    })
    .optional(),
  roomProof: z.string().max(900000).optional(),
  proof: z.string().max(500000).optional(),
  version: z.number().optional(),
  id: z.string().max(40).optional(),
  action: z
    .enum([
      "start",
      "stop",
      "restart",
      "reset",
      "hint",
      "answer",
      "sync",
      "range",
      "duty",
    ])
    .default("sync"),
  answer: z.string().max(256).default(""),
  report: z.string().max(1500).default(""),
  step: z.number().optional(),
});
export const catalog = exercises.map(
  ({ id, title, kind, topic, level, os, xp, story, minutes, questions }) => ({
    id,
    title,
    kind,
    topic,
    level,
    os,
    xp,
    story,
    minutes,
    count: questions.length,
  }),
);
export function play(
  s: State,
  b: z.infer<typeof request>,
  now: number,
  roomPassed = false,
  owner = "local",
) {
  for (const run of Object.values(s.runs))
    if (run.flag) run.flag = studyFlag(run.flag);
  const e = exercises.find((x) => x.id === b.id);
  let message = "",
    ok = false;
  if (!e && b.action !== "sync") throw Error();
  if (e) {
    const course = courseFor(e.id);
    if (
      course &&
      b.action === "start" &&
      (!roomPassed || !course.tasks.every((id) => s.runs[id]?.done))
    )
      throw Error("前提課題が未完了です");
    if (course && b.action !== "sync" && b.action !== "start" && !s.runs[e.id])
      throw Error();
    if (course && b.action === "restart") throw Error();
    const duration = e.minutes * 60000;
    const r = s.runs[e.id] ?? {
      step: 0,
      start: 0,
      end: 0,
      elapsed: 0,
      miss: 0,
      hints: [],
      review: 0,
    };
    const org = orgFor(e.id);
    const region =
      org >= 0
        ? previewRange(org, s.ranges?.[org] ?? initialRange(org, now), now)
        : undefined;
    const active = r.end > now;
    function stop() {
      if (r.end) r.elapsed += Math.min(now, r.end) - r.start;
      r.end = 0;
    }
    if (b.action === "duty") {
      if (e.id !== "soc1" || !b.duty || b.duty.version !== s.version)
        throw Error();
      const prior = s.shift && advanceShift(s.shift, now);
      const shift =
        b.duty.op === "terminal" && prior
          ? terminalResponse(prior, b.duty)
          : b.duty.op === "trace" && prior
            ? traceFault(prior, b.duty)
            : updateShift(s.shift, b.duty, now);
      s.shift = shift;
      if (
        shift.tickets.some(
          (t) => t.closed !== undefined && t.manual?.prevention !== undefined,
        )
      )
        s.terminalPass ??= now;
      for (const attempt of [prior, shift]) {
        if (attempt?.score === undefined) continue;
        if (attempt.index === 1 && attempt.tickets[5].trace?.valid)
          s.networkPass ??= attempt.start;
        if (passedDuty(attempt)) {
          s.dutyPass ??= {};
          s.dutyPass[attempt.index] ??= attempt.start;
        }
        s.dutyBest ??= {};
        s.dutyBest[attempt.index] = Math.max(
          attempt.score,
          s.dutyBest[attempt.index] ?? 0,
        );
      }
      message = "SOC当番 • " + shift.log[0];
    } else if (b.action === "range") {
      if (!region || !b.change) throw Error();
      message = changeRange(org, region, b.change, now);
      s.ranges ??= {};
      s.ranges[org] = region;
      const c = region.cascade;
      if (b.change.op === "probe" && c?.finish && practical(org, c)) {
        s.practical ??= {};
        if (!s.practical[org] || s.practical[org].score < c.finish.score)
          s.practical[org] = {
            at: now,
            event: diagnostics(org, region).event,
            score: c.finish.score,
          };
      }
    } else if (
      b.action === "start" ||
      b.action === "restart" ||
      b.action === "reset"
    ) {
      stop();
      if (e.kind === "CTF Arena" && b.action !== "reset" && !r.done)
        r.raceStart ??= now;
      if (
        b.action === "reset" ||
        r.step === e.questions.length ||
        (course && b.action === "start")
      ) {
        Object.assign(r, {
          step: 0,
          elapsed: 0,
          hints: r.raceStart && !r.done ? r.hints : [],
          miss: r.raceStart && !r.done ? r.miss : 0,
          flag: undefined,
          severity: undefined,
          triageMs: undefined,
        });
      }
      if (b.action !== "reset") {
        r.start = now;
        r.end = now + duration;
      }
      message = b.action === "reset" ? "演習を初期化" : "起動完了";
      s.runs[e.id] = r;
      if (region) {
        s.ranges ??= {};
        s.ranges[org] = region;
      }
    } else if (b.action === "stop" && active) {
      stop();
      message = "停止しました";
    } else if (b.action === "answer" || b.action === "hint") {
      const question = e.questions[r.step];
      if (!active || !question || b.step !== r.step) throw Error();
      if (b.action === "hint") {
        if (!r.hints.includes(r.step)) r.hints.push(r.step);
        message = "ヒントを表示";
      } else if (e.kind === "SOC" && now - r.start < 3000)
        message = "最終報を待ってください";
      else if (
        b.answer.trim().toLowerCase() !==
        (question.answer || r.flag)?.toLowerCase()
      ) {
        r.miss++;
        message = "不正解です。証拠を再確認してください。";
      } else if (course && r.miss + r.hints.length > 3) {
        stop();
        message = "70点未満です。復習して再受験してください";
      } else if (region && r.step === 4 && !diagnostics(org, region).ready)
        message = "報告前に証拠の保全・復旧対応・監視付き疎通テストが必要です";
      else if (
        region?.cascade &&
        r.step === 4 &&
        missingEvidence(org, region, b.report).length
      )
        message =
          "報告に不足している根拠　" +
          missingEvidence(org, region, b.report).join(" / ");
      else if (
        r.step === e.questions.length - 1 &&
        !course &&
        e.kind !== "CTF Arena" &&
        b.report.trim().length < 12
      )
        message = "根拠と対応を12文字以上で記入してください";
      else {
        ok = true;
        if (e.kind === "SOC" && r.step === 0) {
          r.severity = question.answer;
          r.triageMs = r.elapsed + now - r.start;
        }
        r.step++;
        message = "正解　" + question.why;
        if (e.kind === "Machines" && r.step === 4)
          r.flag = "STUDY{" + randomBytes(4).toString("hex") + "}";
        if (r.step === e.questions.length) {
          stop();
          message += "　" + (r.done ? "再挑戦完了" : "+" + e.xp + " XP");
          r.best = Math.min(r.best ?? Infinity, r.elapsed);
          if (!r.done || now >= (r.due ?? Infinity)) {
            if (r.miss || r.hints.length) r.review = 0;
            r.due = now + [1, 3, 7, 14, 30][Math.min(r.review++, 4)] * 86400000;
          }
          if (course) {
            const score = Math.max(0, 100 - r.miss * 10 - r.hints.length * 10);
            if (score > (r.score ?? -1)) {
              r.score = score;
              const serial = mac("serial:" + owner + e.id + now)
                .toString("hex")
                .slice(0, 16);
              const body = Buffer.from(
                JSON.stringify({
                  course: course.name,
                  score,
                  issued: now,
                  serial,
                }),
              ).toString("base64url");
              r.certificate =
                body + "." + mac("cert:" + body).toString("base64url");
            }
          }
          if (!r.done && r.raceStart && e.kind === "CTF Arena") {
            const ms = now - r.raceStart;
            const points =
              ms <= duration
                ? Math.max(
                    1,
                    500 -
                      Math.ceil(ms / 1000) -
                      r.miss * 50 -
                      r.hints.length * 100,
                  )
                : 0;
            s.races ??= [];
            s.races.unshift({ id: e.id, at: now, ms, points });
            message += "　初回競技 " + points + " pt";
          }
          r.done ??= now;
          r.report =
            b.report.trim() +
            (region ? "\n" + region.archive + "\n" + region.log[0] : "");
        }
      }
    }
    if (b.action !== "sync") {
      s.version++;
      s.history.unshift({ id: e.id, at: now, event: message });
      s.history.length = Math.min(300, s.history.length);
    }
  }
  const run = e && s.runs[e.id];
  const current = e && run && run.end > now ? e.questions[run.step] : null;
  const detail =
    e && run && (run.end > now || run.step === e.questions.length)
      ? {
          file: e.file,
          data: e.data,
          why: e.questions.slice(0, run.step).map((x) => x.why),
          prompt: current?.prompt,
          hint: run.hints.includes(run.step) ? current?.hint : undefined,
          options: current?.options?.toSorted((a, b) =>
            a.localeCompare(b, "ja"),
          ),
        }
      : undefined;
  return {
    state: s,
    earned: catalog.reduce((n, x) => n + (s.runs[x.id]?.done ? x.xp : 0), 0),
    now,
    message: b.action === "range" ? "" : message,
    ok,
    detail,
    items: b.id ? undefined : catalog,
  };
}
export type View = ReturnType<typeof play> & {
  proof?: string;
  receivedAt?: number;
};
export type Item = (typeof catalog)[number];
