import { useState } from "react";
import {
  LockKeyhole,
  Activity,
  Package,
  Folder,
  MessagesSquare,
} from "lucide-react";
import type { View } from "../../lib/labs/model";
export function SitePanel({
  s,
  host,
  go,
  send,
}: {
  s: View;
  host: string;
  go: (url: string) => void;
  send: (command: string) => void;
}) {
  const [role, change] = useState("未認証"),
    [qty, Q] = useState("1"),
    [item, I] = useState("");
  const docs = Object.keys(s.r.v.files).filter(
    (p) => p.startsWith("/home/student/lab/") && s.r.v.files[p] !== null,
  );
  if (host === "login")
    return (
      <>
        <div className="row">
          <LockKeyhole />
          教材ユーザーの権限比較
        </div>
        <p>認証済みでも、権限によって画面が変わります。</p>
        <div className="row wrap">
          {["未認証", "閲覧者", "編集者"].map((r) => (
            <button
              key={r}
              className={role === r ? "selected" : ""}
              onClick={() => change(r)}
            >
              {r}
            </button>
          ))}
        </div>
        <pre>
          編集操作 →{" "}
          {role === "未認証"
            ? "401 本人確認が必要です"
            : role === "閲覧者"
              ? "403 編集権限がありません"
              : "200 編集を許可しました"}
        </pre>
      </>
    );
  if (host === "shop")
    return (
      <>
        <div className="row">
          <Package />
          商品 N-08
        </div>
        <label>
          引当数量（1〜24の整数）
          <input
            style={{ width: 90 }}
            value={qty}
            onChange={(e) => Q(e.target.value)}
          />
        </label>
        <pre>
          {/^([1-9]|1\d|2[0-4])$/.test(qty)
            ? "引当後の在庫 " + (24 - Number(qty))
            : "数量を確認してください。"}
        </pre>
      </>
    );
  if (host === "docs")
    return (
      <>
        <div className="row">
          <Folder />
          配布資料
        </div>
        {docs.map((path) => (
          <button
            key={path}
            className="rowcard"
            onClick={() => {
              I(path);
              send("cat " + JSON.stringify(path));
            }}
          >
            {path.split("/").pop()}
          </button>
        ))}
        {item && <pre>{s.r.error || s.r.out}</pre>}
      </>
    );
  if (host === "monitor")
    return (
      <>
        <div className="row">
          <Activity />
          {s.lab.hostname} ・ {s.lab.status}
        </div>
        {s.lab.virtualServices.map((a) => (
          <p key={a}>● {a}</p>
        ))}
        <pre>
          {s.events
            .filter((a) => a.includes("GET"))
            .slice(0, 5)
            .join("\n")}
        </pre>
      </>
    );
  if (host === "support")
    return (
      <>
        <div className="row">
          <MessagesSquare />
          受付 T-204
        </div>
        <details>
          <summary>報告を開く</summary>
          <p>
            観測日誌の表示が遅れています。担当班で監視記録を照合してください。
          </p>
          <button onClick={() => go("http://monitor.lab.test")}>
            監視画面へ
          </button>
        </details>
      </>
    );
  if (host === "company")
    return (
      <button onClick={() => go("http://support.lab.test")}>
        お問い合わせ一覧
      </button>
    );
  if (host === "portal")
    return (
      <div className="row wrap">
        {["docs", "monitor", "login"].map((name) => (
          <button key={name} onClick={() => go("http://" + name + ".lab.test")}>
            {name}
          </button>
        ))}
      </div>
    );
  return null;
}
