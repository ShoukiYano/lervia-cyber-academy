import type { VM } from "./shell";

export type StateChangeKind =
  | "created_file"
  | "created_dir"
  | "deleted"
  | "modified"
  | "chmod"
  | "cwd"
  | "env";

export type StateChange = {
  kind: StateChangeKind;
  target: string;
  before?: string;
  after?: string;
  summary: string;
};

function digitToRwx(d: string): string {
  const n = Number(d);
  if (!Number.isInteger(n) || n < 0 || n > 7) return "---";
  return (n & 4 ? "r" : "-") + (n & 2 ? "w" : "-") + (n & 1 ? "x" : "-");
}

export function formatPerm(octal: string): string {
  const clean = octal.trim().slice(-3);
  if (!/^[0-7]{3}$/.test(clean)) return octal;
  const rwx =
    digitToRwx(clean[0]) + digitToRwx(clean[1]) + digitToRwx(clean[2]);
  return `${clean} (${rwx})`;
}

export function explainPerm(octal: string): string {
  const clean = octal.trim().slice(-3);
  if (clean === "600")
    return "所有者のみ読み書き可能・他のユーザーからは閲覧不可";
  if (clean === "644")
    return "所有者は読み書き可能・他のユーザーは閲覧のみ可能";
  if (clean === "700")
    return "所有者のみ読み書き・実行可能・他者はアクセス不可";
  if (clean === "755")
    return "所有者は全権限・他者は閲覧と実行が可能";
  if (clean === "400")
    return "所有者のみ閲覧可能（書き込み・他者閲覧を禁止）";
  if (clean === "777")
    return "全員が読み書き・実行可能（セキュリティ上もっとも危険）";
  return "ファイルのアクセス権限が更新されました";
}

export function computeVmDiff(
  before: VM | undefined,
  after: VM,
): StateChange[] {
  if (!before) return [];
  const changes: StateChange[] = [];

  // 1. Working directory change
  if (before.cwd !== after.cwd) {
    changes.push({
      kind: "cwd",
      target: after.cwd,
      before: before.cwd,
      after: after.cwd,
      summary: `作業場所（現在地）が ${before.cwd} → ${after.cwd} に移動しました`,
    });
  }

  // 2. Files & directories created / deleted / modified
  const allPaths = new Set([
    ...Object.keys(before.files),
    ...Object.keys(after.files),
  ]);
  for (const p of Array.from(allPaths).sort()) {
    const had = Object.hasOwn(before.files, p);
    const has = Object.hasOwn(after.files, p);
    const prevVal = before.files[p];
    const nextVal = after.files[p];

    if (!had && has) {
      if (nextVal === null) {
        changes.push({
          kind: "created_dir",
          target: p,
          summary: `新しいフォルダ「${p}」が作成されました`,
        });
      } else {
        changes.push({
          kind: "created_file",
          target: p,
          after: nextVal.slice(0, 80),
          summary: `新しいファイル「${p}」が作成されました`,
        });
      }
    } else if (had && !has) {
      changes.push({
        kind: "deleted",
        target: p,
        summary: `「${p}」が削除されました`,
      });
    } else if (had && has && prevVal !== nextVal) {
      changes.push({
        kind: "modified",
        target: p,
        before: typeof prevVal === "string" ? prevVal.slice(0, 60) : "",
        after: typeof nextVal === "string" ? nextVal.slice(0, 60) : "",
        summary: `ファイル「${p}」の内容が書き換わりました`,
      });
    }
  }

  // 3. Permission (chmod) changes
  const modePaths = new Set([
    ...Object.keys(before.mode || {}),
    ...Object.keys(after.mode || {}),
  ]);
  for (const p of Array.from(modePaths).sort()) {
    const prevMode = before.mode?.[p] || (before.files[p] === null ? "755" : "644");
    const nextMode = after.mode?.[p] || (after.files[p] === null ? "755" : "644");
    if (prevMode !== nextMode && Object.hasOwn(after.files, p)) {
      changes.push({
        kind: "chmod",
        target: p,
        before: formatPerm(prevMode),
        after: formatPerm(nextMode),
        summary: `「${p}」の権限が ${formatPerm(prevMode)} → ${formatPerm(nextMode)} に変わりました（${explainPerm(nextMode)}）`,
      });
    }
  }

  // 4. Environment variable changes
  const envKeys = new Set([
    ...Object.keys(before.env || {}),
    ...Object.keys(after.env || {}),
  ]);
  for (const k of Array.from(envKeys).sort()) {
    if (before.env?.[k] !== after.env?.[k]) {
      changes.push({
        kind: "env",
        target: k,
        before: before.env?.[k] ?? "(未設定)",
        after: after.env?.[k] ?? "(削除)",
        summary: `環境変数 ${k} が ${before.env?.[k] ?? "(未設定)"} → ${after.env?.[k] ?? "(削除)"} に変わりました`,
      });
    }
  }

  return changes;
}
