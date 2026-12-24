import { CheckCircle, Lock, PlayCircle } from "lucide-react";
const tracks = [
  { name: "Linux", ids: [0, 1, 2, 3, 4, 5] },
  { name: "File System", ids: [6, 7, 8, 9, 10] },
  { name: "Shell", ids: [11, 12, 13, 14, 15, 16, 17, 18, 19] },
  { name: "Networking", ids: [23, 24] },
  { name: "Web", ids: [25] },
  { name: "Security", ids: [20, 21, 22, 26] },
  { name: "Log Analysis", ids: [27, 32, 35] },
  { name: "Forensics", ids: [28, 37, 38] },
  { name: "Incident Response", ids: [29, 39] },
];
export function Skills({
  ids,
  go,
}: {
  ids: number[];
  go: (i: number) => void;
}) {
  return (
    <article>
      <p>
        各分野の最初の課題をクリアすると次のノードが開きます。ミッション一覧からは好きな順番で挑戦できます。
      </p>
      {tracks.map((track, i) => {
        const next = track.ids.find((j) => !ids.includes(j)),
          done = next === undefined,
          locked = !done && i > 0 && !ids.includes(tracks[i - 1].ids[0]);
        const Icon = done ? CheckCircle : locked ? Lock : PlayCircle;
        return (
          <div key={track.name} style={{ maxWidth: 520, margin: "auto" }}>
            {i > 0 && (
              <svg width="100%" height="28" style={{ display: "block" }}>
                <line
                  x1="50%"
                  x2="50%"
                  y2="28"
                  stroke={locked ? "#355579" : "#41dfff"}
                  strokeWidth="2"
                />
              </svg>
            )}
            <button
              className="rowcard"
              style={{
                margin: 0,
                color: done ? "#39ff88" : locked ? "#9db1cb" : "#41dfff",
              }}
              disabled={locked}
              onClick={() => go(100 + (next ?? track.ids[0]))}
            >
              <Icon />
              {track.name}
              <small className="push">
                {track.ids.filter((id) => ids.includes(id)).length} /{" "}
                {track.ids.length}
              </small>
            </button>
          </div>
        );
      })}
    </article>
  );
}
