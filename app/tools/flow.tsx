import { useState, useEffect } from "react";
import { flows } from "../../lib/toolkit";
import { Play, Pause, SkipForward, Rewind } from "lucide-react";
export function Flow({ start }: { start: number }) {
  const [index, I] = useState(start),
    [step, S] = useState(0),
    [playing, P] = useState(false);
  const [title, ...items] = flows[index];
  useEffect(() => {
    if (!playing) return;
    const timer = setTimeout(() => {
      if (step < 2) S(step + 1);
      else P(false);
    }, 1550);
    return () => clearTimeout(timer);
  }, [playing, step]);
  return (
    <div className="tl-flow">
      <select
        aria-label="処理フロー"
        value={index}
        onChange={(e) => {
          I(+e.target.value);
          S(0);
          P(false);
        }}
      >
        {flows.map(([name], i) => (
          <option key={name} value={i}>
            {name}
          </option>
        ))}
      </select>
      <svg viewBox="0 0 300 64" role="img" aria-label={title}>
        <path d="M36 32H264" stroke="#324b65" strokeWidth="3" />
        <path
          d={"M36 32H" + (36 + 114 * step)}
          stroke="#4ce2ce"
          strokeWidth="3"
        />
        {items.map((label, i) => (
          <g key={label} transform={"translate(" + (36 + i * 114) + " 32)"}>
            <circle
              r="17"
              fill={i === step ? "#53ebd2" : "#16334a"}
              stroke={i <= step ? "#53ebd2" : "#34536b"}
            />
            <text
              textAnchor="middle"
              y="5"
              fill={step === i ? "#051825" : "white"}
            >
              {i + 1}
            </text>
          </g>
        ))}
        {step < 2 && (
          <circle
            key={index + "-" + step}
            cx={56 + 114 * step}
            cy="32"
            r="4"
            fill="#fff"
            style={{
              animation: "tl-pulse 1.55s linear infinite",
              animationPlayState: playing ? "running" : "paused",
            }}
          />
        )}
      </svg>
      {items.map((v, i) => (
        <div className={i === step ? "tl-on" : ""} key={v}>
          {i + 1}　{v}
        </div>
      ))}
      <div className="tl-row">
        <button
          aria-label="巻き戻し"
          onClick={() => {
            P(false);
            S(0);
          }}
        >
          <Rewind />
        </button>
        <button
          onClick={() => {
            if (!playing && step === 2) S(0);
            P(!playing);
          }}
        >
          {playing ? <Pause /> : <Play />}
          {playing ? "一時停止" : "再生"}
        </button>
        <button
          aria-label="ステップ実行"
          onClick={() => {
            P(false);
            S((step + 1) % 3);
          }}
        >
          <SkipForward />
        </button>
      </div>
    </div>
  );
}
