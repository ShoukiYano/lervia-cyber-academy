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

function resolvePath(cwd: string, target: string): string {
  if (!target || target === "~") return "/home/student";
  const base = target.startsWith("/")
    ? target
    : (cwd === "/" ? "" : cwd) + "/" + target;
  const parts: string[] = [];
  for (const seg of base.split("/")) {
    if (!seg || seg === ".") continue;
    if (seg === "..") parts.pop();
    else parts.push(seg);
  }
  return "/" + parts.join("/");
}

function directorySet(paths: string[]): Set<string> {
  const dirs = new Set<string>(["/", "/home", "/home/student"]);
  for (const p of paths) {
    const segs = p.split("/").filter(Boolean);
    let cur = "";
    for (let i = 0; i < segs.length - 1; i++) {
      cur += "/" + segs[i];
      dirs.add(cur);
    }
  }
  return dirs;
}

export type MachineExecResult = {
  output: string;
  cwd: string;
  paths: string[];
};

export function explainTerminalError(output: string): string | null {
  if (!output) return null;
  if (/no such file or directory/i.test(output)) {
    return "💡 やさしい解説: ファイル名やフォルダ名のスペルミスか、今いる場所が違う可能性があります。「pwd」で現在地を確認し、「ls」や「find」で正しいパスを探してみましょう。";
  }
  if (/command not found/i.test(output)) {
    return "💡 やさしい解説: コマンド名が誤っているか、この環境では使えないコマンドです。「help」と入力すると使えるコマンド一覧を確認できます。";
  }
  if (/not a directory/i.test(output)) {
    return "💡 やさしい解説: 「cd」はフォルダへ移動するコマンドです。ファイルの中身を読むには「cat ファイル名」を使います。";
  }
  if (/permission denied/i.test(output)) {
    return "💡 やさしい解説: 今のユーザー権限では開けません。「id」や「sudo -l」で権限設定を確認してみましょう。";
  }
  if (output.includes("[LOCKED]")) {
    return "💡 やさしい解説: まずは Stage 1（User Flag）を見つけて右側のフォームから提出すると、Stage 2 の資料が自動で開きます。";
  }
  return null;
}

function withFriendlyAdvice(res: MachineExecResult): MachineExecResult {
  const advice = explainTerminalError(res.output);
  if (!advice) return res;
  return { ...res, output: `${res.output}\n${advice}` };
}

export function runMachineCommandWithState(
  spec: MachineSpec,
  ownerId: string,
  rootUnlocked: boolean,
  rawInput: string,
  currentCwd = "/home/student",
  targetIp = "10.10.42.10",
): MachineExecResult {
  return withFriendlyAdvice(
    execMachineRaw(spec, ownerId, rootUnlocked, rawInput, currentCwd, targetIp),
  );
}

function execMachineRaw(
  spec: MachineSpec,
  ownerId: string,
  rootUnlocked: boolean,
  rawInput: string,
  currentCwd = "/home/student",
  targetIp = "10.10.42.10",
): MachineExecResult {
  const files = buildMachineFiles(spec, ownerId, rootUnlocked);
  const paths = Object.keys(files).sort();
  const dirs = directorySet(paths);
  const cwd = dirs.has(currentCwd) ? currentCwd : "/home/student";
  const line = rawInput.trim();
  if (!line) return { output: "", cwd, paths };
  const [cmd, ...args] = line.split(/\s+/);

  switch (cmd) {
    case "help":
      return {
        cwd,
        paths,
        output: [
          "利用可能なコマンド（ブラウザ仮想端末）:",
          "  pwd               現在のディレクトリを表示",
          "  cd <dir>          ディレクトリを移動（.. や ~ にも対応）",
          "  ls [dir]          ファイル・フォルダ一覧を表示",
          "  cat <path>        ファイル内容を表示（相対パス対応）",
          "  grep <word> <path> キーワード検索",
          "  find              マシン内の全監査対象パスを一覧表示",
          "  nmap <ip>         対象マシンの開放ポートを調査",
          "  curl <url>        Web サービスの応答を確認",
          "  id / whoami       現在の仮想ユーザー権限を表示",
          "  sudo -l           特権実行ルール・Stage 2 監査対象を確認",
          "  ss / ps / env     ポート・プロセス・環境変数を確認",
          "  clear             画面をクリア（Tab 補完・↑↓履歴にも対応）",
        ].join("\n"),
      };

    case "pwd":
      return { cwd, paths, output: cwd };

    case "whoami":
      return { cwd, paths, output: rootUnlocked ? "operator" : "student" };

    case "hostname":
      return { cwd, paths, output: `${spec.slug}.lab.internal` };

    case "cd": {
      const dest = resolvePath(cwd, args[0] || "~");
      if (dirs.has(dest)) return { cwd: dest, paths, output: "" };
      if (Object.hasOwn(files, dest)) {
        return { cwd, paths, output: `cd: not a directory: ${args[0]}` };
      }
      return {
        cwd,
        paths,
        output: `cd: no such file or directory: ${args[0] || ""}`,
      };
    }

    case "nmap": {
      const host = args.find((a) => !a.startsWith("-")) || targetIp;
      return {
        cwd,
        paths,
        output: [
          `Starting Nmap (simulated audit) for ${host} (${spec.slug}.lab.internal)`,
          "PORT       STATE  SERVICE",
          ...spec.services.map((s) => {
            const [port, svc = "unknown"] = s.split(" ");
            return `${port.padEnd(10)} open   ${svc}`;
          }),
          `Nmap done: 1 IP address (1 host up)`,
        ].join("\n"),
      };
    }

    case "curl": {
      return {
        cwd,
        paths,
        output: [
          "HTTP/1.1 200 OK",
          `Server: StudyLab/${spec.os}`,
          `X-Lab-Host: ${spec.slug}.lab.internal`,
          "",
          `<h1>${spec.name} — STUDY CYBER ACADEMY</h1>`,
          `<p>Audit hint: ${spec.userHint}</p>`,
        ].join("\n"),
      };
    }

    case "id":
      return {
        cwd,
        paths,
        output: rootUnlocked
          ? `uid=1000(operator) gid=1000(operator) groups=1000(operator),27(audit) [Stage 2 Unlocked]`
          : `uid=1000(student) gid=1000(student) groups=1000(student) [Stage 1]`,
      };

    case "ss":
    case "netstat":
      return {
        cwd,
        paths,
        output: [
          "State   Local Address:Port   Service",
          ...spec.services.map((s) => `LISTEN  0.0.0.0:${s}`),
        ].join("\n"),
      };

    case "ps":
      return {
        cwd,
        paths,
        output: [
          "PID  USER     COMMAND",
          "  1  root     /sbin/init",
          " 42  operator /usr/sbin/auditd",
          ...spec.services.map((s, idx) => `${100 + idx}  service  ${s}`),
        ].join("\n"),
      };

    case "env":
      return {
        cwd,
        paths,
        output: [
          `HOST=${spec.slug}.lab.internal`,
          `OS=${spec.os}`,
          `PWD=${cwd}`,
          `STAGE=${rootUnlocked ? "2-ROOT-AUDIT" : "1-USER-AUDIT"}`,
          `USER_CLUE=${spec.userCluePath}`,
          ...(rootUnlocked ? [`ROOT_CLUE=${spec.rootCluePath}`] : []),
        ].join("\n"),
      };

    case "sudo":
      if (args[0] === "-l") {
        return {
          cwd,
          paths,
          output: rootUnlocked
            ? `Matching Defaults entries:\n  audit_target=${spec.rootCluePath}\n  Hint: ${spec.rootHint}`
            : "Stage 1 (User Flag) を先に提出すると、Stage 2 の権限監査対象を確認できます。",
        };
      }
      return {
        cwd,
        paths,
        output: "sudo: 監査には `sudo -l` を使用してください。",
      };

    case "find":
      return { cwd, paths, output: paths.join("\n") };

    case "ls": {
      const rawTarget = args.find((a) => !a.startsWith("-"));
      const target = rawTarget ? resolvePath(cwd, rawTarget) : cwd;
      if (Object.hasOwn(files, target)) {
        return { cwd, paths, output: target };
      }
      if (!dirs.has(target)) {
        return {
          cwd,
          paths,
          output: `ls: cannot access '${rawTarget || target}': No such file or directory`,
        };
      }
      const prefix = target === "/" ? "/" : target + "/";
      const entries = new Set<string>();
      for (const p of paths) {
        if (!p.startsWith(prefix)) continue;
        const rest = p.slice(prefix.length);
        const first = rest.split("/")[0];
        entries.add(rest.includes("/") ? first + "/" : first);
      }
      return {
        cwd,
        paths,
        output: Array.from(entries).sort().join("  "),
      };
    }

    case "cat": {
      const rawTarget = args[0];
      if (!rawTarget) return { cwd, paths, output: "usage: cat <path>" };
      const target = resolvePath(cwd, rawTarget);
      if (Object.hasOwn(files, target))
        return { cwd, paths, output: files[target].trimEnd() };
      return {
        cwd,
        paths,
        output: `cat: ${rawTarget}: No such file or directory`,
      };
    }

    case "grep": {
      const cleanArgs = args.filter((a) => !a.startsWith("-"));
      const term = cleanArgs[0]?.toLowerCase();
      const rawTarget = cleanArgs[1];
      if (!term || !rawTarget)
        return { cwd, paths, output: "usage: grep <keyword> <path>" };
      const target = resolvePath(cwd, rawTarget);
      if (!Object.hasOwn(files, target))
        return {
          cwd,
          paths,
          output: `grep: ${rawTarget}: No such file or directory`,
        };
      const lines = files[target]
        .split("\n")
        .filter((l) => l.toLowerCase().includes(term));
      return {
        cwd,
        paths,
        output: lines.length ? lines.join("\n") : "(no match)",
      };
    }

    default:
      return {
        cwd,
        paths,
        output: `${cmd}: command not found (type 'help' for available commands)`,
      };
  }
}

export function runMachineCommand(
  spec: MachineSpec,
  ownerId: string,
  rootUnlocked: boolean,
  rawInput: string,
): string {
  return runMachineCommandWithState(spec, ownerId, rootUnlocked, rawInput)
    .output;
}
