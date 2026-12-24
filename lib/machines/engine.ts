import { createHmac, randomUUID } from "node:crypto";
import type { MachineSpec } from "./catalog";
import type { RuntimeInstance } from "../runtime-provider";

const FLAG_KEY =
  process.env.LAB_SESSION_SECRET ||
  process.env.SUPABASE_SECRET_KEY ||
  randomUUID();

export type MachineProgressEntry = {
  userSolvedAt?: number;
  rootSolvedAt?: number;
};

export type MachinesState = {
  progress: Record<string, MachineProgressEntry>;
  active?: RuntimeInstance;
  xp: number;
};

export function emptyMachinesState(): MachinesState {
  return { progress: {}, xp: 0 };
}

/**
 * Generates deterministic, per-user unique flags for each machine and stage
 * so one user's flag cannot be reused by another user.
 */
export function deriveMachineFlag(
  ownerId: string,
  slug: string,
  stage: "user" | "root",
): string {
  const digest = createHmac("sha256", FLAG_KEY)
    .update(`machine:${ownerId}:${slug}:${stage}`)
    .digest("hex")
    .slice(0, 12);
  return `STUDY{${stage}_${digest}}`;
}

export function buildMachineFiles(
  spec: MachineSpec,
  ownerId: string,
  rootUnlocked: boolean,
): Record<string, string> {
  const userFlag = deriveMachineFlag(ownerId, spec.slug, "user");
  const rootFlag = deriveMachineFlag(ownerId, spec.slug, "root");
  const files: Record<string, string> = {
    "/etc/hostname": `${spec.slug}.lab.internal\n`,
    "/home/student/README.txt": [
      `=== ${spec.name} (${spec.difficulty} / ${spec.os}) ===`,
      `Category: ${spec.category}`,
      `Stage 1 (User): ${spec.userObjective}`,
      `Stage 2 (Root): ${spec.rootObjective}`,
      "",
      "利用可能な監査コマンド: help, ls, cat, grep, find, id, sudo -l, ss, env, ps, clear",
    ].join("\n"),
    [spec.userCluePath]: spec.userArtifact.replaceAll(
      "{{USER_FLAG}}",
      userFlag,
    ),
  };

  // Stage 2 artifact is accessible once Stage 1 (User) is solved (or visible for audit when unlocked)
  if (rootUnlocked) {
    files[spec.rootCluePath] = spec.rootArtifact.replaceAll(
      "{{ROOT_FLAG}}",
      rootFlag,
    );
  } else {
    files[spec.rootCluePath] =
      "[LOCKED] 先に Stage 1 (User Flag) を取得・提出すると、権限境界（Stage 2）の監査資料が解放されます。\n";
  }

  return files;
}

export function runMachineCommand(
  spec: MachineSpec,
  ownerId: string,
  rootUnlocked: boolean,
  rawInput: string,
): string {
  const line = rawInput.trim();
  if (!line) return "";
  const files = buildMachineFiles(spec, ownerId, rootUnlocked);
  const paths = Object.keys(files).sort();
  const [cmd, ...args] = line.split(/\s+/);

  switch (cmd) {
    case "help":
      return [
        "利用可能なコマンド（教材内シミュレータ）:",
        "  ls [dir]          ディレクトリ内の監査対象ファイルを表示",
        "  cat <path>        ファイル内容を表示",
        "  grep <word> <path> キーワード検索",
        "  find              マシン内の全監査対象パスを一覧表示",
        "  id                現在の仮想ユーザー権限を表示",
        "  sudo -l           特権実行ルール・監査対象パスを表示",
        "  ss                公開ポート・サービス一覧を表示",
        "  env               仮想環境変数を表示",
        "  ps                稼働プロセス一覧を表示",
      ].join("\n");

    case "id":
      return rootUnlocked
        ? `uid=1000(operator) gid=1000(operator) groups=1000(operator),27(audit) [Stage 2 Unlocked]`
        : `uid=1000(student) gid=1000(student) groups=1000(student) [Stage 1]`;

    case "ss":
    case "netstat":
      return [
        "State   Local Address:Port   Service",
        ...spec.services.map((s) => `LISTEN  0.0.0.0:${s}`),
      ].join("\n");

    case "ps":
      return [
        "PID  USER     COMMAND",
        "  1  root     /sbin/init",
        " 42  operator /usr/sbin/auditd",
        ...spec.services.map((s, idx) => `${100 + idx}  service  ${s}`),
      ].join("\n");

    case "env":
      return [
        `HOST=${spec.slug}.lab.internal`,
        `OS=${spec.os}`,
        `STAGE=${rootUnlocked ? "2-ROOT-AUDIT" : "1-USER-AUDIT"}`,
        `USER_CLUE=${spec.userCluePath}`,
        ...(rootUnlocked ? [`ROOT_CLUE=${spec.rootCluePath}`] : []),
      ].join("\n");

    case "sudo":
      if (args[0] === "-l") {
        return rootUnlocked
          ? `Matching Defaults entries:\n  audit_target=${spec.rootCluePath}\n  Hint: ${spec.rootHint}`
          : "Stage 1 (User Flag) を先に提出すると、Stage 2 の権限監査対象を確認できます。";
      }
      return "sudo: 監査には `sudo -l` を使用してください。";

    case "find":
      return paths.join("\n");

    case "ls": {
      const target = args.find((a) => !a.startsWith("-")) || "/";
      const normalized = target === "/" ? "/" : target.replace(/\/+$/, "");
      const matched = paths.filter((p) =>
        normalized === "/" ? true : p === normalized || p.startsWith(normalized + "/"),
      );
      return matched.length
        ? matched.join("\n")
        : `ls: cannot access '${target}': No such file or directory`;
    }

    case "cat": {
      const target = args[0];
      if (!target) return "usage: cat <path>";
      if (Object.hasOwn(files, target)) return files[target].trimEnd();
      return `cat: ${target}: No such file or directory`;
    }

    case "grep": {
      const cleanArgs = args.filter((a) => !a.startsWith("-"));
      const term = cleanArgs[0]?.toLowerCase();
      const target = cleanArgs[1];
      if (!term || !target) return "usage: grep <keyword> <path>";
      if (!Object.hasOwn(files, target))
        return `grep: ${target}: No such file or directory`;
      const lines = files[target]
        .split("\n")
        .filter((l) => l.toLowerCase().includes(term));
      return lines.length ? lines.join("\n") : "(no match)";
    }

    default:
      return `${cmd}: command not found (type 'help' for available audit commands)`;
  }
}
