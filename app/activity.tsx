import { useState } from "react";
import { motion } from "motion/react";
import { ChevronLeft, ChevronRight, CalendarDays } from "lucide-react";
import { Button } from "./ui/button";
import { all } from "../lib/course";
import { create } from "zustand";
import { get, set } from "idb-keyval";
import { useQuery } from "@tanstack/react-query";
export type Stats = {
  commands: number;
  errors: number;
  submissions: number;
  correct: number;
  failed: Record<number, number>;
};
const blank: Stats = {
  commands: 0,
  errors: 0,
  submissions: 0,
  correct: 0,
  failed: {},
};
export const useStats = create<Stats>(() => blank);
export function resetStats() {
  useStats.setState({ ...blank, failed: {} });
}
export async function readStats(user: string) {
  useStats.setState((await get(user + "stats")) || { ...blank, failed: {} });
}
export function record(
  user: string,
  id: number,
  type: "command" | "error" | "correct" | "wrong",
) {
  const s = useStats.getState(),
    fail = type === "wrong" || type === "error",
    command = type === "command" || type === "error";
  const data = {
    commands: s.commands + Number(command),
    errors: s.errors + Number(type === "error"),
    submissions: s.submissions + Number(!command),
    correct: s.correct + Number(type === "correct"),
    failed:
      fail && id >= 0
        ? { ...s.failed, [id]: (s.failed[id] || 0) + 1 }
        : s.failed,
  };
  useStats.setState(data);
  return set(user + "stats", data);
}
type Entry = {
  room?: number;
  mission?: number;
  time: number;
  id: number;
  seconds: number;
  task?: number;
  title?: string;
};
export function Activity({
  history,
  go,
}: {
  history: Entry[];
  go: (i: number) => void;
}) {
  const [date, D] = useState(new Date()),
    y = date.getFullYear(),
    m = date.getMonth();
  const { data: days = {} } = useQuery({
    queryKey: ["calendar", history.map((a) => a.time), y, m],
    queryFn: () => {
      const records: Record<number, Entry[]> = {};
      for (const a of history) {
        const d = new Date(a.time);
        if (d.getMonth() === m && d.getFullYear() === y)
          (records[d.getDate()] ??= []).push(a);
      }
      return records;
    },
    staleTime: 60000,
  });
  const ids = new Set(history.filter((a) => !a.task).map((a) => a.id));
  const goals = [0, 6, 11, 23, 25, 20, 27, 28, 29],
    names = [
      "File System",
      "Shell",
      "Networking",
      "Web",
      "Security",
      "Log Analysis",
      "Forensics",
      "Incident Response",
      "総合修了",
    ];
  const next = goals.findIndex((i) => !ids.has(i));
  const s = useStats();
  return (
    <section className="grid my-4">
      <article>
        <div className="row">
          <CalendarDays size={18} />
          <b>
            {y}年 {m + 1}月
          </b>
          <div className="push" />
          {[-1, 1].map((k) => (
            <Button
              aria-label={k === 1 ? "翌月" : "前月"}
              variant="ghost"
              key={k}
              onClick={() => D(new Date(y, m + k, 1))}
            >
              {k === 1 ? <ChevronRight /> : <ChevronLeft />}
            </Button>
          ))}
        </div>
        <motion.div
          key={m}
          initial={{ opacity: 0.4 }}
          animate={{ opacity: 1 }}
          className="month"
        >
          {[..."日月火水木金土"].map((x) => (
            <small key={x}>{x}</small>
          ))}
          {Array.from({ length: new Date(y, m, 1).getDay() }, (_, i) => (
            <span key={"s" + i} />
          ))}
          {Array.from({ length: new Date(y, m + 1, 0).getDate() }, (_, i) => (
            <button
              key={i}
              aria-pressed={date.getDate() === i + 1}
              className={days[i + 1] ? "learned" : ""}
              onClick={() => D(new Date(y, m, i + 1))}
            >
              {i + 1}
            </button>
          ))}
        </motion.div>
        <p>
          {date.getDate()}日のクリア　{days[date.getDate()]?.length || 0} 件
        </p>
        <div style={{ maxHeight: 165, overflowY: "auto" }}>
          {days[date.getDate()]?.map((a) => (
            <button
              key={a.time}
              className="rowcard"
              onClick={() =>
                a.id === 91
                  ? a.mission !== undefined
                    ? go(100 + a.mission)
                    : location.assign(
                        a.room
                          ? "/labs?room=" + a.room
                          : "/tools?mission=" + a.task,
                      )
                  : a.id === 90
                    ? location.assign("/tools?mission=" + a.task)
                    : a.task
                      ? location.assign("/labs?room=" + a.id)
                      : go(100 + a.id)
              }
            >
              {a.id === 91
                ? a.title
                : a.task
                  ? a.title + " ・ Task " + a.task
                  : all[a.id]?.title + "　" + a.seconds + "秒"}
            </button>
          ))}
        </div>
      </article>
      <article>
        <div className="tag">NEXT UNLOCK</div>
        <h2>{names[next] || "全分野を解放済み"}</h2>
        {next >= 0 && (
          <>
            <p>次の課題をクリアしましょう。</p>
            <Button onClick={() => go(100 + goals[next])}>
              {all[goals[next]].title}
            </Button>
          </>
        )}
        <h3>操作の記録</h3>
        <p>
          端末入力 {s.commands} 回 ・ エラー {s.errors} 回
        </p>
        <p>
          FLAG 正答率　
          {s.submissions
            ? Math.round((s.correct * 100) / s.submissions) + "%"
            : "未提出"}
          （{s.correct}/{s.submissions}）
        </p>
        <small>集計機能の導入以降の記録</small>
      </article>
    </section>
  );
}
