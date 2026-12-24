import { useState } from "react";
export function Quiz({
  title,
  fact,
  action,
}: {
  title: string;
  fact: string;
  action: string;
}) {
  const [choice, C] = useState("");
  const wrong = [
    "証拠を残さずログを消す",
    "全端末の設定をすぐに初期化する",
    "記録の時刻を確認せず障害と断定する",
  ];
  const options = [wrong[title.length % 3], wrong[(title.length + 1) % 3]];
  options.splice(title.charCodeAt(0) % 3, 0, action);
  return (
    <details>
      <summary>分析演習　{fact}</summary>
      <p>
        {title} の架空の記録で「{fact}」を見つけました。次に取る行動は？
      </p>
      {options.map((o) => (
        <button className="rowcard" key={o} onClick={() => C(o)}>
          {o}
        </button>
      ))}
      {choice && (
        <p aria-live="polite">
          {choice === action
            ? "正解です。観測した事実と通常時の差を記録しましょう。"
            : "この情報だけでは原因を断定できません。証拠を保全しながら確認できる操作を選びましょう。"}
        </p>
      )}
    </details>
  );
}
