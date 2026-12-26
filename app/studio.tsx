import { useState, useEffect, useRef } from "react";
import { type Exercise, evaluate, schema } from "../lib/exercise";
import { initial, type InitialOptions, type Result } from "../lib/shell";
import { Console } from "./terminal";
import { Plus, Trash, Play } from "lucide-react";
const sample: Exercise = {
  story: "report.txt の内容を端末に表示しましょう。",
  files: [{ name: "report.txt", body: "Station 07 online" }],
  rule: "read",
  target: "report.txt",
  hint: "cat で内容を読めます。",
};
export function ExerciseLab({
  x,
  hideResult = false,
  initOpts,
}: {
  x: Exercise;
  hideResult?: boolean;
  initOpts?: InitialOptions;
}) {
  const [r, A] = useState<Result>(() => ({
    v: initial(
      Object.fromEntries(x.files.map((f) => [f.name, f.body])),
      initOpts,
    ),
    trace: [],
    out: "",
    error: "",
    used: [],
  }));
  const ref = useRef<Worker | null>(null);
  useEffect(() => {
    const w = new Worker(new URL("../lib/worker.ts", import.meta.url));
    ref.current = w;
    w.onmessage = (e) => A(e.data);
    return () => w.terminate();
  }, []);
  return (
    <article>
      <h3>実習</h3>
      {x.story}
      <details>
        <summary>ヒント</summary>
        {x.hint}
      </details>
      <div className="stack" style={{ height: 300 }}>
        <Console
          r={r}
          ghost=""
          typing={() => {}}
          send={(line) => ref.current?.postMessage({ v: r.v, line })}
        />
      </div>
      <strong>
        {hideResult
          ? ""
          : evaluate(x, r)
            ? "達成しました（練習用）"
            : r.used.length
              ? "条件をもう一度確認しましょう"
              : ""}
      </strong>
    </article>
  );
}
export function Studio({
  value = sample,
  save,
}: {
  value?: Exercise;
  save?: (x: Exercise) => void;
}) {
  const [x, X] = useState(value),
    [test, T] = useState<Exercise>(),
    [msg, M] = useState("");
  function check(publish: boolean) {
    const result = schema.safeParse(x);
    if (!result.success)
      return M("課題文、ファイル名の重複、達成条件を確認してください。");
    M("");
    if (publish) save?.(result.data);
    else T({ ...result.data });
  }
  return (
    <article>
      <div className="tag">EXERCISE STUDIO</div>
      <h3>自作ミッション</h3>
      <label>
        課題文
        <textarea
          style={{ minHeight: 90 }}
          value={x.story}
          onChange={(e) => X({ ...x, story: e.target.value })}
        />
      </label>
      <h3>教材ファイル</h3>
      {x.files.map((f, i) => (
        <div key={i} className="row wrap my-2">
          <input
            aria-label="ファイル名"
            value={f.name}
            onChange={(e) =>
              X({
                ...x,
                files: x.files.map((a, j) =>
                  j === i ? { ...a, name: e.target.value } : a,
                ),
              })
            }
          />
          <button
            onClick={() =>
              X({ ...x, files: x.files.filter((_, j) => i !== j) })
            }
          >
            <Trash />
            外す
          </button>
          <textarea
            style={{ minHeight: 90 }}
            value={f.body}
            onChange={(e) =>
              X({
                ...x,
                files: x.files.map((a, j) =>
                  j === i ? { ...a, body: e.target.value } : a,
                ),
              })
            }
          />
        </div>
      ))}
      <button
        disabled={x.files.length >= 12}
        onClick={() =>
          X({
            ...x,
            files: [
              ...x.files,
              { name: "data" + x.files.length + ".txt", body: "" },
            ],
          })
        }
      >
        <Plus />
        追加
      </button>
      <h3>達成条件</h3>
      <div className="row wrap">
        <select
          value={x.rule}
          onChange={(e) =>
            X({ ...x, rule: e.target.value as Exercise["rule"] })
          }
        >
          {Object.entries({
            read: "全内容を表示",
            file: "ファイルが存在",
            directory: "フォルダが存在",
            output: "抽出結果が一致",
          }).map(([k, v]) => (
            <option key={k} value={k}>
              {v}
            </option>
          ))}
        </select>
        <input
          aria-label="対象名または期待出力"
          value={x.target}
          onChange={(e) => X({ ...x, target: e.target.value })}
        />
        <input
          aria-label="ヒント"
          value={x.hint}
          onChange={(e) => X({ ...x, hint: e.target.value })}
        />
      </div>
      <p>{msg}</p>
      <div className="row wrap">
        <button className="primary" onClick={() => check(false)}>
          <Play />
          プレビュー実行
        </button>
        {save && <button onClick={() => check(true)}>教材に反映</button>}
        <a
          style={{ color: "#41dfff" }}
          download="exercise.json"
          href={
            "data:application/json;charset=utf-8," +
            encodeURIComponent(JSON.stringify(x))
          }
        >
          JSON出力
        </a>
        <input
          type="file"
          accept=".json"
          onChange={async (e) => {
            const f = e.target.files?.[0];
            if (f)
              try {
                X(schema.parse(JSON.parse(await f.text())));
                M("");
              } catch {
                M("教材形式を確認してください");
              }
          }}
        />
      </div>
      {test && <ExerciseLab key={JSON.stringify(test)} x={test} />}
    </article>
  );
}
