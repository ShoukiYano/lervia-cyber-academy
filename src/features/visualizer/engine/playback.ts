import type { Recording, SimulationEvent } from "./events";
export class SimulationClock {
  private frame = 0;
  start(
    events: SimulationEvent[],
    index: number,
    speed: number,
    once: boolean,
    onStep: (i: number, stop: boolean) => void,
  ) {
    let elapsed = 0,
      previous = performance.now();
    const tick = (now: number) => {
      if (!document.hidden) elapsed += Math.min(100, now - previous) * speed;
      previous = now;
      if (elapsed >= events[index].duration) {
        elapsed -= events[index].duration;
        index++;
        const stop = once || index === events.length - 1;
        onStep(index, stop);
        if (stop) return;
      }
      this.frame = requestAnimationFrame(tick);
    };
    if (index < events.length - 1) this.frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(this.frame);
  }
}
export function frameAt(r: Recording, i: number) {
  const event = r.events[i];
  let vm = event.applied ? r.end : r.start;
  if (!event.applied && event.stage?.delta) {
    const tree = { ...r.start.tree };
    for (const step of r.events.slice(0, i + 1)) {
      const s = step.stage;
      if (!s?.delta) continue;
      for (const [path, body] of Object.entries(s.delta)) {
        if (body === null) delete tree[path];
        else tree[path] = body;
      }
    }
    vm = {
      ...r.start,
      tree,
      jobs: event.stage.jobs ?? r.start.jobs,
      cwd: event.stage.cwd,
    };
  }
  return {
    event,
    vm,
    packets: r.events.slice(0, i + 1).filter((e) => e.packet),
    next: r.events[i + 1]?.title,
  };
}
