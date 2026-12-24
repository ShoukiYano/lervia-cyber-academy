import { useState } from "react";
import type { View } from "../../lib/labs/model";
import "./voyage.css";

export function Voyage({ s, chapter }: { s?: View; chapter: number }) {
  const [paused, pause] = useState(false);
  const link = s?.dispatchInfo?.link;
  return (
    <section className={"voyage" + (paused ? " still" : "")}>
      <div className="row wrap">
        <strong>霧の群島</strong>
        <small>
          長編調査　/　
          {chapter > 4 ? "全章報告済み" : "第 " + chapter + " 章 ・ 全4章"}
        </small>
        <button
          className="push"
          aria-pressed={paused}
          onClick={() => pause(!paused)}
        >
          {paused ? "再生" : "動きを止める"}
        </button>
      </div>
      <svg
        viewBox="0 0 620 136"
        role="img"
        aria-label="岬から北島、南島、灯台へ続く調査航路"
      >
        <defs>
          <linearGradient id="sea" x2="0" y2="1">
            <stop stopColor="#101d39" />
            <stop offset="1" stopColor="#135066" />
          </linearGradient>
          <linearGradient id="beam">
            <stop stopColor="#ffe6a1" stopOpacity="0" />
            <stop offset="1" stopColor="#ffe6a1" stopOpacity=".86" />
          </linearGradient>
        </defs>
        <rect width="620" height="136" rx="12" fill="url(#sea)" />
        <circle cx="440" cy="29" r="15" fill="#ffe6b5" />
        <path
          fill="#1b3950"
          d="M0 57L73 16 132 41 178 29 261 56 310 33 387 54 498 43 576 22 620 40V67H0Z"
        />
        <path
          fill="#0c293d"
          d="M0 44L120 60 175 41 254 65 350 56 400 67 505 56 585 31 620 52V68H0Z"
        />
        <g stroke="#72dce5" strokeOpacity=".3">
          {Array.from({ length: 55 }, (_, i) => (
            <path
              key={i}
              d={
                "M" +
                ((i * 113) % 600) +
                " " +
                (70 + ((i * 17) % 63)) +
                "h" +
                (8 + (i % 19))
              }
            />
          ))}
        </g>
        <path className="beacon" d="M549 31L310 4V58Z" fill="url(#beam)" />
        <path fill="#e3f5f6" d="M536 76L542 34H556L562 76Z" />
        <path
          d="M541 42H557L559 53H539Z M538 23L549 14 560 23Z"
          fill="#ff8c6c"
        />
        <path stroke="#f9d679" strokeWidth="9" d="M543 29H555" />
        <path
          className="route"
          d="M68 84Q146 91 220 56T382 89Q480 123 549 76"
          fill="none"
          stroke="#68e7ef"
          strokeWidth="2"
          strokeDasharray="6 7"
        />
        {["岬", "北島", "南島", "灯台"].map((name, i) => (
          <g
            key={name}
            transform={
              "translate(" +
              [68, 220, 382, 549][i] +
              " " +
              [84, 56, 89, 76][i] +
              ")"
            }
          >
            <path d="M-42 5L-20 -6 14 -9 42 4 23 10 -30 10Z" fill="#091d2e" />
            {chapter === i + 1 && (
              <circle className="signal" r="20" stroke="#ffdb88" fill="none" />
            )}
            <circle
              r="12"
              fill={
                chapter > i + 1
                  ? "#a3e635"
                  : chapter === i + 1
                    ? "#ffdb88"
                    : "#ABC4D7"
              }
            />
            <text
              y="5"
              textAnchor="middle"
              fontSize="15"
              fill="#112538"
              fontWeight="bold"
            >
              {i + 1}
            </text>
            <text y="34" fill="#fff" fontSize="17" textAnchor="middle">
              {name}
            </text>
          </g>
        ))}
      </svg>
      {!s ? (
        <p>
          一枚の写真から始まる、四つの島の調査。各章の報告と保全した証拠を次の当直へ渡し、全6通りの結末をたどります。
        </p>
      ) : s.dispatch?.ending ? (
        <p>
          <strong>{s.dispatch.ending}</strong>　{s.summary}
        </p>
      ) : (
        link && (
          <>
            <p>{link.impact}</p>
            <small>{link.hint}</small>
          </>
        )
      )}
      {s?.trail?.map((l) => (
        <details key={l.room}>
          <summary>
            {l.title}　／　{l.ending} ・ 証拠 {l.records.length} 件
          </summary>
          <p>
            {l.decision}　／　暫定措置{l.protected ? "あり" : "なし"}
          </p>
          {l.records.map((r) => (
            <p key={r.id}>
              <code>
                {r.id} ・ {r.tool}
              </code>
              　{r.body}
            </p>
          ))}
        </details>
      ))}
      {link && (
        <p>
          引き継ぎは開始時に固定されます。以前の判断を変えた場合は、次の章から順に「前章の最新報告で再挑戦」を選んでください。進行中の章は報告後に再挑戦できます。
        </p>
      )}
    </section>
  );
}
