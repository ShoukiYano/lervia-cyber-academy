import { useEffect, useRef } from "react";
import type { ViewProps } from "./NetworkMap";

export function Sequence({ r, i, seek, playing, light }: ViewProps) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const steps = r.events.filter((x) => x.packet);
  const current = r.events[i];
  useEffect(() => {
    const el = canvas.current;
    if (!el || !steps.length) return;
    const ctx = el.getContext("2d");
    if (!ctx) return;
    let raf = 0;
    const start = performance.now(),
      w = 620,
      h = 48 + steps.length * 32;
    function draw(now: number) {
      if (!ctx || !el?.clientWidth) return;
      ctx.clearRect(0, 0, w, h);
      ctx.font = "bold 15px monospace";
      ctx.textAlign = "center";
      ctx.fillStyle = "#93c5df";
      ctx.fillText("BOX", 68, 20);
      ctx.fillText("SERVER", 552, 20);
      for (const x of [68, 552]) {
        ctx.fillRect(x, 32, 1, h - 32);
      }
      steps.forEach((step, n) => {
        const y = 46 + n * 32,
          active = step === current,
          back = step.destination === r.end.network.ip;
        const a = back ? 552 : 68,
          b = back ? 68 : 552;
        ctx.globalAlpha = step.sequence > i ? 0.32 : 1;
        ctx.fillStyle = ctx.strokeStyle =
          step.status === "FAILED"
            ? "#ff4d6d"
            : step.packet?.protocol === "DNS"
              ? "#b194ff"
              : back
                ? "#39ff88"
                : "#00d9ff";
        ctx.lineWidth = active ? 3 : 1;
        ctx.beginPath();
        ctx.moveTo(a, y);
        ctx.lineTo(b, y);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(b, y);
        ctx.lineTo(b + (back ? 10 : -10), y - 6);
        ctx.lineTo(b + (back ? 10 : -10), y + 6);
        ctx.fill();
        if (active && playing && !light) {
          const x = a + (b - a) * (((now - start) / step.duration) % 1);
          ctx.beginPath();
          ctx.arc(x, y, 6, 0, 2 * Math.PI);
          ctx.fill();
        }
        const title = step.title + "  " + step.packet?.length + " B";
        const color = ctx.fillStyle;
        ctx.fillStyle = "#091826";
        const width = ctx.measureText(title).width + 18;
        ctx.fillRect(310 - width / 2, y - 12, width, 24);
        ctx.fillStyle = color;
        ctx.fillText(title, 310, y + 5);
        ctx.globalAlpha = 1;
      });
      if (playing && !light && current.packet)
        raf = requestAnimationFrame(draw);
    }
    draw(start);
    return () => cancelAnimationFrame(raf);
  }, [r, i, playing, light, current, steps]);
  if (!steps.length) return null;
  return (
    <canvas
      aria-label="通信順序 ・ 矢印を選択して移動"
      ref={canvas}
      width="620"
      height={48 + steps.length * 32}
      style={{
        width: "100%",
        maxHeight: "33%",
        background: "#091826",
        cursor: "pointer",
      }}
      onClick={(e) => {
        const el = e.currentTarget;
        const row = Math.round(
          ((e.nativeEvent.offsetY * el.height) / el.clientHeight - 46) / 32,
        );
        if (steps[row]) seek(steps[row].sequence);
      }}
    />
  );
}
