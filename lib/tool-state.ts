export type Mission = {
  id: number;
  tools: string[];
  title: string;
  story: string;
  data: string;
  question: string;
  hint: string;
  why: string;
  review: string;
  xp: number;
};
export type Attempt = {
  id: number;
  time: number;
  review: boolean;
  ok: boolean;
  gain: number;
};
export type Progress = {
  done: number[];
  reviews: number[];
  history: Attempt[];
  xp: number;
};
export const emptyProgress = (): Progress => ({
  done: [],
  reviews: [],
  history: [],
  xp: 0,
});
export function grade(
  p: Progress,
  m: Mission,
  ok: boolean,
  review: boolean,
  time: number,
) {
  const done = p.done.includes(m.id),
    gain = ok && !done && !review ? m.xp : 0;
  return {
    done: gain ? [...p.done, m.id] : p.done,
    reviews:
      review && ok && done && !p.reviews.includes(m.id)
        ? [...p.reviews, m.id]
        : p.reviews,
    xp: p.xp + gain,
    history: [{ id: m.id, time, review, ok, gain }, ...p.history].slice(0, 500),
  };
}
export type Course = {
  missions: Mission[];
  progress?: Progress;
  admin: boolean;
  ok?: boolean;
  why?: string;
  drafts?: unknown[];
  profiles?: import("./toolkit").Tool[];
};
