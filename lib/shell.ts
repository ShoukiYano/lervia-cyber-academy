import { toolkit, lookup } from "./toolkit";
import { matches } from "./glob";
import { isLesson, replay, replayOptions } from "./replay";
export const home = "/home/student";
export type Files = Record<string, string | null>;
export type InitialOptions = {
  modes?: Record<string, string>;
  trash?: Record<string, string>;
  env?: Record<string, string>;
};
function expandTrSet(raw: string): string {
  const s = raw.replaceAll("\\n", "\n").replaceAll("\\t", "\t");
  let out = "";
  for (let i = 0; i < s.length; i++) {
    if (i + 2 < s.length && s[i + 1] === "-") {
      const start = s.charCodeAt(i);
      const end = s.charCodeAt(i + 2);
      if (start <= end && end - start <= 128) {
        for (let c = start; c <= end; c++) out += String.fromCharCode(c);
        i += 2;
        continue;
      }
    }
    out += s[i];
  }
  return out;
}
export function initial(extra: Files = {}, opts?: InitialOptions) {
  const files: Files = {
    "/": null,
    "/home": null,
    [home]: null,
    "/tmp": null,
    "/etc": null,
    "/etc/hostname": "study",
  };
  for (const [k, v] of Object.entries({
    Documents: null,
    "Documents/report.txt": "Station 07 online",
    "welcome.txt": "Welcome to STUDY",
    "application.log": "INFO start\nERROR disk\nINFO ready\nERROR link\nOK end",
    "names.txt": "kai\naki\naki\nren",
    ".signal": "orbit",
    "old.txt": "archive",
    "status.txt": "HTTP/1.1 200 OK",
    "message.txt": "T1JCSVQ=",
    "auth.log": "13:00 sora\n02:14 luna",
    ".backup": "recovered",
    "tools.txt": "Wireshark packet\nLynis settings",
    "traffic.log": "ALLOW 192.0.2.8\nDENY 192.0.2.16",
    "checks.log": "name ACCEPT\nlength REJECT",
    "dispatch.txt": "incident summary\nQ0FTRS0xNw==",
    ...extra,
  })) {
    const full = k.startsWith("/") ? k : home + "/" + k;
    const segs = full.split("/").filter(Boolean);
    let acc = "";
    for (let i = 0; i < segs.length - 1; i++) {
      acc += "/" + segs[i];
      if (!Object.hasOwn(files, acc)) files[acc] = null;
    }
    files[full] = v;
  }
  const mode: Record<string, string> = {};
  if (opts?.modes) {
    for (const [k, m] of Object.entries(opts.modes)) {
      const full = k.startsWith("/") ? k : home + "/" + k;
      mode[full] = m;
    }
  }
  const trash: Record<
    string,
    { body: string; mode: string; owner: string; group: string }
  > = {};
  if (opts?.trash) {
    for (const [k, body] of Object.entries(opts.trash)) {
      const full = k.startsWith("/") ? k : home + "/" + k;
      trash[full] = { body, mode: "644", owner: "student", group: "student" };
    }
  }
  return {
    files,
    cwd: home,
    network: undefined as
      | undefined
      | {
          ip: string;
          target: string;
          connected: boolean;
          host: string;
          health?: string;
          log?: string;
          services?: import("./labs/operations").Health[];
        },
    env: {
      USER: "student",
      HOME: home,
      HOSTNAME: "study",
      ...(opts?.env || {}),
    } as Record<string, string>,
    savedReports: {} as Record<string, string>,
    trash,
    owners: {} as Record<string, string>,
    groups: {} as Record<string, string>,
    mask: "022",
    mode,
    commandCount: 0 as number | undefined,
    history: [] as string[],
    jobs: ["1 init", "42 terminal", "78 observer"],
    status: 0,
  };
}
export type VM = ReturnType<typeof initial>;
export function path(c: string, p: string) {
  const parts: string[] = [];
  p = p.replace(/^~(?=\/|$)/, home);
  for (const x of (p.startsWith("/") ? p : c + "/" + p).split("/"))
    if (x === "..") parts.pop();
    else if (x && x !== ".") parts.push(x);
  return "/" + parts.join("/");
}
export const parent = (p: string) => path(p, "..");
export const base = (p: string) => p.split("/").pop() || "/";
export const children = (v: VM, p = v.cwd) =>
  Object.keys(v.files)
    .filter((k) => k !== p && parent(k) === p)
    .sort();
export const commands: Record<string, string> = Object.fromEntries(
  `pwd 現在位置を絶対パスで表示
ls ディレクトリの内容を一覧表示
cd 作業ディレクトリを移動
mkdir 新しいディレクトリを作成
touch 空ファイルを作成
rm ファイルを削除
rmdir 空のディレクトリを削除
cp ファイルを複製
mv ファイルを移動または改名
cat ファイルの内容を連結表示
less テキストを表示
head 先頭から指定行を表示
tail 末尾から指定行を表示
grep 指定した文字列を含む行を検索
sort 文字順に行を並べ替え
uniq 隣接する重複行をまとめる
wc 行数・単語数・バイト数を集計
cut 区切り文字で列を抽出
tr 文字を置換
sed s/旧/新/gで文字列を置換
awk {print $1}形式で列を表示
diff 2ファイルの異なる行を比較
tee 出力をファイルにも保存
echo 引数を表示
printf %sに値を挿入して表示
whoami 操作中のユーザー名を確認
id ユーザー番号とグループを表示
hostname 端末名を確認
uname OS名を確認
date 現在時刻を確認
clear 画面を消去
history 入力履歴を表示
env 環境変数を表示
export 名前=値で変数を設定
alias 短縮名を登録
help コマンド一覧を表示
man 指定したコマンドの意味を確認
which コマンドの仮想パスを表示
type コマンドの種類を確認
tree 階層を表示
find パスを一覧表示
file ファイル種別を表示
stat 属性とサイズを確認
basename パス末尾の名前を取得
dirname 親ディレクトリを表示
du 使用量を集計
df 仮想ディスクの空きを表示
groups 所属グループを確認
trash ファイルをゴミ箱に移す
restore ゴミ箱から元の場所に戻す
chown 仮想教材の所有者を変更
chgrp 仮想教材のグループを変更
chmod 3桁の8進数で権限を変更
umask 作成時のマスクを表示
ps プロセス一覧を表示
top 仮想プロセスを確認
jobs ジョブを確認
kill 仮想ジョブを停止
base64 データをBase64に変換・復元
xxd 16進表記に変換・復元
od バイトを8進表記で表示
ip 仮想IPアドレスを表示
labstatus 調査対象のサービス状態と滞留件数を確認
lablog 直近の運用ログを表示
ping 教材ホストの応答を確認
ss 仮想接続を表示
netstat 仮想接続を表示
dig 教材の名前とIPの対応を確認
nslookup 教材DNSを参照
traceroute 仮想経路を確認`
    .split("\n")
    .map((x) => x.split(" ")),
);
for (const t of toolkit) commands[t.id] = "教材・" + t.goal;
export const tokens = (s: string) =>
  s.match(/"[^"]*"|'[^']*'|&&|\|\||>>|[|>;]|[^\s|>&;]+/g) || [];
export function suggest(s: string) {
  function distance(x: string) {
    let d = Array.from({ length: x.length + 1 }, (_, i) => i);
    for (const a of s.slice(0, 32)) {
      const n = [d[0] + 1];
      [...x].forEach((b, i) =>
        n.push(Math.min(n[i] + 1, d[i + 1] + 1, d[i] + Number(a !== b))),
      );
      d = n;
    }
    return d[x.length];
  }
  return Object.keys(commands).sort((a, b) => distance(a) - distance(b))[0];
}
export function complete(v: VM, s: string) {
  const a = s.split(" "),
    t = a.pop()!;
  if (a.length && isLesson(a[0]))
    return [...a, replayOptions.find((o) => o.startsWith(t)) || t].join(" ");
  return [
    ...a,
    (a.length ? children(v).map(base) : Object.keys(commands)).find((x) =>
      x.startsWith(t),
    ) || t,
  ].join(" ");
}
function fail(msg: string): never {
  throw Error(msg);
}
export function previewTree(v: VM) {
  const tree: Record<string, string> = {};
  for (const [k, val] of Object.entries(v.files)) {
    const mode = v.mode[k] ?? (val === null ? "755" : "644");
    const body = val === null ? "📁" : Number(mode[0]) & 4 ? val : "非公開";
    tree[k] =
      mode +
      " " +
      (v.owners[k] ?? "student") +
      ":" +
      (v.groups[k] ?? "student") +
      " " +
      body;
  }
  return tree;
}
export interface Stage {
  delta?: Record<string, string | null>;
  jobs?: string[];
  command: string;
  args: string[];
  input: string;
  output: string;
  inputLines: number;
  outputLines: number;
  error: string;
  cwd: string;
  status: number;
  notes: string[];
}
export function execute(
  input: VM,
  line: string,
  report?: (tool: string) => string,
): Result {
  const v = structuredClone(input),
    f = v.files,
    trace: string[] = [],
    used: string[] = [],
    stages: Stage[] = [];
  let source = "",
    remaining = 12288;
  const countLines = (s: string) => (s ? s.split("\n").length : 0);
  function excerpt(s: string) {
    const part = s.slice(0, Math.min(3072, remaining));
    remaining -= part.length;
    return part;
  }
  let out = "",
    error = "",
    op = ";",
    pipe = "",
    args: string[] = [];
  v.savedReports ??= {};
  v.trash ??= {};
  v.owners ??= {};
  v.groups ??= {};
  v.mask ??= "022";
  v.commandCount = (v.commandCount ?? 0) + 1;
  v.history = [...v.history, line.slice(0, 1024)].slice(-150);
  const resolve = (x: string) => path(v.cwd, x || ".");
  const check = (p: string) =>
    Object.hasOwn(f, p) ? f[p] : fail(p + " が見つかりません");
  const dir = (p: string) =>
    check(p) === null || fail("ディレクトリではありません");
  const access = (p: string, n: number) => {
    const bits = (k: string) =>
      Number(
        (v.mode[k] ?? (f[k] === null ? "755" : "644"))[
          !v.owners[k] || v.owners[k] === "student"
            ? 0
            : !v.groups[k] || v.groups[k] === "student"
              ? 1
              : 2
        ],
      );
    for (let k = parent(p); k !== "/"; k = parent(k))
      if (!(bits(k) & 1)) fail("親ディレクトリへのアクセス権がありません");
    if (Object.hasOwn(f, p) && !(bits(p) & n)) fail("権限がありません");
  };
  const write = (p: string, data: string | null) => {
    dir(parent(p));
    if (![home, "/tmp"].some((x) => p.startsWith(x + "/")) || f[p] === null)
      fail("書き込み不可");
    access(parent(p), 1);
    access(parent(p), 2);
    access(p, 2);
    if ((data?.length || 0) > 65536 || Object.keys(f).length > 300)
      fail("容量上限");
    if (!Object.hasOwn(f, p)) {
      v.mode[p] = ((data === null ? 511 : 438) & ~parseInt(v.mask, 8))
        .toString(8)
        .padStart(3, "0");
      v.groups[p] = v.groups[parent(p)] || "student";
    }
    f[p] = data;
  };
  const read = (p: string) => {
    access(p, 4);
    return check(p) ?? fail("ディレクトリです");
  };
  function run(c: string, a: string[]) {
    if (isLesson(c)) {
      if (
        tokens(line).some((x) => [";", "&&", "||", "|", ">", ">>"].includes(x))
      )
        fail("教材は単独で再生してください");
      const sample = report?.(c);
      const output = replay(c, a, sample).out;
      const file = home + "/" + c + "-sample.txt";
      const data = sample ?? lookup(c)!.sample;
      if (a[0] === "--save") {
        if (
          Object.hasOwn(f, file) &&
          f[file] !== data &&
          f[file] !== v.savedReports[c]
        )
          fail("同名ファイルがあるため保存できません");
        write(file, data);
        v.savedReports[c] = data;
      }
      if (a[0] === "--reset") {
        if (!Object.hasOwn(f, file) || f[file] !== (v.savedReports[c] ?? data))
          fail("未保存または変更済みです");
        delete v.savedReports[c];
        delete f[file];
      }
      return output;
    }
    let flags = "",
      count = 10;
    const opt = (x: string) => flags.includes(x);
    if (
      [
        "ls",
        "grep",
        "wc",
        "head",
        "tail",
        "base64",
        "xxd",
        "sort",
        "uniq",
        "mkdir",
        "rm",
        "ip",
        "ps",
        "uname",
      ].includes(c)
    )
      a = a.filter((x, i) => {
        if (i && a[i - 1] === "-n" && ["head", "tail"].includes(c)) {
          if (!/^\d+$/.test(x)) fail("行数は整数で指定してください");
          count = Number(x);
          return false;
        }
        if (x.startsWith("-")) {
          const options: Record<string, string> = {
            ls: "al",
            grep: "invr",
            wc: "lwc",
            head: "n",
            tail: "n",
            base64: "d",
            xxd: "rp",
            sort: "r",
            uniq: "ucd",
            mkdir: "p",
            rm: "",
            ip: "",
            ps: "",
            uname: "",
          };
          if ([...x.slice(1)].some((o) => !options[c]?.includes(o)))
            fail("未対応のオプション " + x);
          flags += x;
          return false;
        }
        return true;
      });
    if (
      ["head", "tail"].includes(c) &&
      flags &&
      ((!count && count !== 0) || flags !== "-n")
    )
      fail("行数の指定を確認してください");
    if (
      flags.includes("n") &&
      ["head", "tail"].includes(c) &&
      tokens(line).at(-1) === "-n"
    )
      fail("行数を指定してください");
    if (
      !flags &&
      a.some((b) => b.startsWith("-")) &&
      !["cut", "printf", "echo", "tr", "sed", "awk"].includes(c)
    )
      fail("未対応のオプションです");
    const [x, y] = a,
      p = resolve(x),
      q = resolve(y),
      src = (list = a) =>
        (source = list.length
          ? list.map((t) => read(resolve(t))).join("\n")
          : pipe);
    if (a.length > 32 && a.some((t) => (f[resolve(t)]?.length || 0) > 1024))
      fail("入力上限");
    const info = (k: string) =>
      (f[k] === null ? "d" : "-") +
      [...(v.mode[k] || (f[k] === null ? "755" : "644"))]
        .map((b) =>
          [4, 2, 1].map((n, i) => (Number(b) & n ? "rwx"[i] : "-")).join(""),
        )
        .join("") +
      " " +
      (v.owners[k] || "student") +
      " " +
      base(k);
    switch (c) {
      case "pwd":
        return v.cwd;
      case "cd":
        dir(x ? p : home);
        access(x ? p : home, 1);
        v.cwd = x ? p : home;
        return "";
      case "ls":
        return (a.length ? a : ["."])
          .flatMap((t) => {
            const k = resolve(t);
            if (check(k) !== null) return [k];
            access(k, 4);
            return children(v, k).filter(
              (b) => opt("a") || !base(b).startsWith("."),
            );
          })
          .map((k) =>
            opt("l") ? info(k) : base(k) + (f[k] === null ? "/" : ""),
          )
          .join(opt("l") ? "\n" : "  ");
      case "touch":
      case "mkdir":
      case "rm":
      case "rmdir":
        if (!x) fail("名前を指定してください");
        for (const t of a) {
          const k = resolve(t);
          if (c === "mkdir") {
            if (opt("p")) {
              let b = "";
              for (const part of k.slice(1).split("/")) {
                b += "/" + part;
                if (f[b] === undefined) write(b, null);
                dir(b);
              }
            } else if (Object.hasOwn(f, k)) fail("作成済み");
            else write(k, null);
          } else if (c === "touch") {
            if (!Object.hasOwn(f, k)) write(k, "");
          } else {
            if (!k.startsWith(home + "/") && !k.startsWith("/tmp/"))
              fail("保護された場所");
            access(parent(k), 1);
            access(parent(k), 2);
            if (
              check(k) === null
                ? c === "rm" || children(v, k).length || v.cwd === k
                : c === "rmdir"
            )
              fail("削除できません");
            delete f[k];
            delete v.mode[k];
            delete v.groups[k];
            delete v.owners[k];
          }
        }
        return "";
      case "cp":
      case "mv": {
        if (!y) fail("宛先が必要です");
        const dest = f[q] === null ? q + "/" + base(p) : q;
        if (
          dest === p ||
          (c === "mv" && !p.startsWith(home + "/") && !p.startsWith("/tmp/"))
        )
          fail("移動不可");
        if (c === "mv") access(parent(p), 2);
        write(dest, read(p));
        if (c === "mv") {
          access(parent(p), 2);
          for (const map of [v.mode, v.groups, v.owners]) {
            if (map[p]) map[dest] = map[p];
            else delete map[dest];
            delete map[p];
          }
          delete f[p];
        }
        return "";
      }
      case "cat":
      case "less":
        return src();
      case "tee":
        write(p, pipe);
        return pipe;
      case "head":
        return src().split("\n").slice(0, count).join("\n");
      case "tail":
        return count === 0 ? "" : src().split("\n").slice(-count).join("\n");
      case "grep": {
        if (!x) fail("検索語が必要です");
        const fold = (s: string) => (opt("i") ? s.toLowerCase() : s);
        if (opt("r")) {
          const roots = a.slice(1).length ? a.slice(1) : ["."];
          const hits: string[] = [];
          for (const rootArg of roots) {
            const rootPath = resolve(rootArg);
            check(rootPath);
            const candidates = Object.keys(f)
              .filter(
                (k) =>
                  f[k] !== null &&
                  (k === rootPath ||
                    k.startsWith(rootPath === "/" ? "/" : rootPath + "/")),
              )
              .sort();
            for (const filePath of candidates) {
              let content: string;
              try {
                content = read(filePath);
              } catch {
                continue;
              }
              const rel = filePath.startsWith(v.cwd + "/")
                ? filePath.slice(v.cwd.length + 1)
                : filePath;
              content.split("\n").forEach((l, idx) => {
                const hit = fold(l).includes(fold(x)) !== opt("v");
                if (hit) {
                  hits.push(
                    rel + ":" + (opt("n") ? idx + 1 + ":" : "") + l,
                  );
                }
              });
            }
          }
          if (!hits.length) v.status = 1;
          return hits.join("\n");
        }
        const r = src(a.slice(1))
          .split("\n")
          .flatMap((l, i) => {
            const hit = fold(l).includes(fold(x)) !== opt("v");
            if (i < 50)
              trace.push((hit ? "一致 " : "除外 ") + (i + 1) + " │ " + l);
            return hit ? [(opt("n") ? i + 1 + ":" : "") + l] : [];
          });
        if (!r.length) v.status = 1;
        return r.join("\n");
      }
      case "sort": {
        const l = src().split("\n");
        trace.push("整列前 " + l.slice(0, 20).join(" → "));
        l.sort();
        return (opt("r") ? l.reverse() : l).join("\n");
      }
      case "uniq": {
        const lines = src().split("\n");
        const groups: { line: string; count: number }[] = [];
        for (const l of lines) {
          const prev = groups.at(-1);
          if (prev && prev.line === l) prev.count += 1;
          else groups.push({ line: l, count: 1 });
        }
        let filtered = groups;
        if (opt("u")) filtered = filtered.filter((g) => g.count === 1);
        else if (opt("d")) filtered = filtered.filter((g) => g.count > 1);
        return filtered
          .map((g) => (opt("c") ? `${g.count} ${g.line}` : g.line))
          .join("\n");
      }
      case "wc": {
        const s = src(),
          n = [
            s ? s.split("\n").length : 0,
            s.match(/\S+/g)?.length || 0,
            new TextEncoder().encode(s).length,
          ];
        trace.push("行・単語・バイト " + n.join(" / "));
        return n.filter((_, i) => !flags || opt("lwc"[i])).join(" ");
      }
      case "cut":
        if (!x?.startsWith("-d") || !y?.startsWith("-f"))
          fail("cut -d: -f1 FILE");
        return src(a.slice(2))
          .split("\n")
          .map((l) => l.split(x.slice(2))[Number(y.slice(2)) - 1])
          .join("\n");
      case "awk": {
        const m = x?.match(/^\{print \$(\d+)\}$/);
        if (!m) fail("awk '{print $1}' FILE");
        return src(a.slice(1))
          .split("\n")
          .map((l) => l.split(/\s+/)[+m[1] - 1])
          .join("\n");
      }
      case "sed": {
        const m = x?.match(/^s\/([^/]+)\/([^/]*)\/g$/);
        if (!m || m[2].length > 32) fail("sed s/A/B/g FILE");
        return src(a.slice(1)).split(m[1]).join(m[2]);
      }
      case "tr": {
        if (x === "-d") {
          const delSet = new Set(expandTrSet(y || ""));
          return [...pipe].filter((b) => !delSet.has(b)).join("");
        }
        const from = expandTrSet(x || "");
        const to = expandTrSet(y || "");
        return [...pipe]
          .map((b) => {
            const idx = from.indexOf(b);
            return idx >= 0 ? to[Math.min(idx, to.length - 1)] ?? b : b;
          })
          .join("");
      }
      case "diff": {
        const aLines = read(p).split("\n");
        const bLines = read(q).split("\n");
        const len = Math.max(aLines.length, bLines.length);
        const outLines: string[] = [];
        for (let i = 0; i < len; i++) {
          if (aLines[i] !== bLines[i]) {
            outLines.push(`< ${aLines[i] ?? ""}\n> ${bLines[i] ?? ""}`);
          }
        }
        return outLines.join("\n");
      }
      case "echo":
        return a.join(" ");
      case "printf":
        return x.replace("%s", y || "").replaceAll("\\n", "\n");
      case "id":
        return "uid=1000(student) gid=1000(student)";
      case "whoami":
      case "groups":
        return "student";
      case "hostname":
        return "study";
      case "uname":
        return "Linux";
      case "date":
        return new Date().toLocaleString();
      case "clear":
        return "";
      case "history":
        return v.history.join("\n");
      case "env":
        return Object.entries(v.env)
          .map((t) => t.join("="))
          .join("\n");
      case "export":
      case "alias": {
        const [k, b] = x.split("=");
        if (!/^\w+$/.test(k) || !b || b.length > 256) fail("名前=値 を指定");
        v.env[(c === "alias" ? "alias:" : "") + k] = b;
        return "";
      }
      case "help":
        return Object.keys(commands).join("  ");
      case "man":
      case "which":
      case "type":
        if (!Object.hasOwn(commands, x)) fail("未登録");
        return c === "man" ? commands[x] : "/usr/bin/" + x;
      case "tree":
      case "find":
        check(p);
        access(p, 4);
        return Object.keys(f)
          .filter((k) => {
            if (k === p) return true;
            if (!k.startsWith(p === "/" ? "/" : p + "/")) return false;
            try {
              access(parent(k), 4);
              access(parent(k), 1);
              return true;
            } catch {
              return false;
            }
          })
          .map((k) =>
            c === "tree"
              ? "  ".repeat(k.split("/").length - 2) + "└ " + base(k)
              : k,
          )
          .join("\n");
      case "file":
        return check(p) === null ? "directory" : "text";
      case "stat":
        check(p);
        return (
          info(p) +
          " group=" +
          (v.groups[p] || "student") +
          " size=" +
          (f[p]?.length || 0)
        );
      case "basename":
        return base(p);
      case "dirname":
        return parent(p);
      case "df":
      case "du":
        return (
          Object.entries(f).reduce(
            (s, [k, t]) =>
              s + (c === "df" || k.startsWith(p) ? t?.length || 0 : 0),
            0,
          ) + " chars used"
        );
      case "trash": {
        if (
          !p.startsWith(home + "/") ||
          v.trash[p] ||
          Object.keys(v.trash).length >= 50
        )
          fail("ゴミ箱に移動できません");
        access(parent(p), 2);
        v.trash[p] = {
          body: read(p),
          mode: v.mode[p] || "644",
          owner: v.owners[p] || "student",
          group: v.groups[p] || "student",
        };
        delete f[p];
        delete v.mode[p];
        delete v.owners[p];
        delete v.groups[p];
        return "";
      }
      case "restore": {
        const item = v.trash[p];
        if (!item || Object.hasOwn(f, p)) fail("復元先を確認してください");
        write(p, item.body);
        v.mode[p] = item.mode;
        v.owners[p] = item.owner;
        v.groups[p] = item.group;
        delete v.trash[p];
        return "";
      }
      case "chown":
      case "chgrp":
        check(q);
        if (!q.startsWith(home + "/") || !["student", "observer"].includes(x))
          fail("教材では student または observer を指定します");
        access(parent(q), 1);
        (c === "chown" ? v.owners : v.groups)[q] = x;
        return "教材用の所有権を変更しました";
      case "chmod":
        check(q);
        if (!/^[0-7]{3}$/.test(x) || !q.startsWith(home + "/"))
          fail("chmod 644 FILE");
        v.mode[q] = x;
        return "";
      case "umask":
        if (!x) return "0" + v.mask;
        if (!/^[0-7]{3}$/.test(x)) fail("umask 022");
        v.mask = x;
        return "";
      case "ps":
      case "top":
      case "jobs":
        return v.jobs.join("\n");
      case "kill":
        if (!v.jobs.includes(x + " observer")) fail("停止不可");
        v.jobs = v.jobs.filter((j) => !j.startsWith(x + " "));
        return "";
      case "base64":
      case "xxd":
      case "od": {
        const s = src();
        if (opt("d") || opt("r"))
          return new TextDecoder().decode(
            c === "base64"
              ? Uint8Array.from(atob(s.replace(/\s+/g, "")), (b) =>
                  b.charCodeAt(0),
                )
              : Uint8Array.from(s.match(/[a-f0-9]{2}/gi) || [], (b) =>
                  parseInt(b, 16),
                ),
          );
        const bytes = [...new TextEncoder().encode(s)];
        return c === "base64"
          ? btoa(String.fromCharCode(...bytes))
          : bytes
              .map((b) => b.toString(c === "od" ? 8 : 16).padStart(2, "0"))
              .join(" ");
      }
      case "ip":
        return "eth0 " + (v.network?.ip || "192.0.2.7") + "/24";
      case "ss":
      case "netstat":
        if (v.network)
          return v.network.connected
            ? "TCP " + v.network.ip + " → " + v.network.target + ":443"
            : "接続なし";
        return "TCP 192.0.2.7 → 192.0.2.8:443";
      case "labstatus":
      case "lablog":
        if (a.length) fail("引数は不要です");
        if (!v.network?.connected || !v.network.health)
          fail("調査デスクのあるルームで両方のマシンを起動してください");
        return c === "labstatus"
          ? v.network!.health!
          : v.network?.log || "運用ログはまだありません";
      case "dig":
      case "nslookup":
      case "ping":
      case "traceroute":
        if (v.network) {
          const { host, target, connected } = v.network;
          if (!connected) fail("仮想ネットワークが切断されています");
          if (![target, host, "lab.test"].includes(x))
            fail("このラボの教材ホストだけを指定できます");
          trace.push("Study Box → 仮想ルーター → " + host);
          return host + " " + target + (c === "ping" ? " time=1ms" : "");
        }
        if (x !== "lab.test" && x !== "192.0.2.8")
          fail("教材の lab.test のみ対応");
        trace.push("student → DNS → lab.test");
        return "lab.test 192.0.2.8" + (c === "ping" ? " time=1ms" : "");
      default:
        return fail(
          "bash: " +
            c +
            ": command not found\n未登録です。" +
            suggest(c) +
            " のことですか？",
        );
    }
  }
  if (line.length > 1024 || tokens(line).length > 80)
    return { v, out: "", error: "入力上限", trace, used };
  const parts = tokens(line);
  let previous = parts.some((t) => ["|", ";", "&&", "||"].includes(t))
    ? previewTree(input)
    : undefined;
  let previewBudget = 10000;
  if (
    parts.some(
      (x, i) =>
        isLesson(x) &&
        (i === 0 || [";", "|", "&&", "||"].includes(parts[i - 1])),
    ) &&
    parts.some((x) => [";", "|", "&&", "||", ">", ">>"].includes(x))
  ) {
    v.status = 1;
    return { v, out: "", error: "教材は単独で再生してください", trace, used };
  }
  for (const t of [...parts, ";"]) {
    if (![";", "|", "&&", "||"].includes(t)) {
      args.push(t);
      continue;
    }
    if (
      args.length &&
      !((op === "&&" && v.status) || (op === "||" && !v.status))
    ) {
      pipe = op === "|" ? out : "";
      source = pipe;
      const start = trace.length;
      let command = args[0];
      v.status = 0;
      error = "";
      try {
        const list = args.flatMap((b) => {
          if (!/^['"]/.test(b) && /[?*]/.test(b) && b !== "$?") {
            const i = b.lastIndexOf("/") + 1,
              prefix = b.slice(0, i),
              pattern = b.slice(i),
              dir = resolve(prefix);
            access(dir, 4);
            const hits = children(v, dir)
              .map(base)
              .filter((x) => matches(pattern, x))
              .map((x) => prefix + x);
            return hits.length ? hits : [b];
          }
          if (b.startsWith("'")) return [b.slice(1, -1)];
          return [
            b
              .replace(/^"|"$/g, "")
              .replace(/\$(\w+|\?)/g, (_, k) =>
                k === "?"
                  ? String(input.status)
                  : Object.hasOwn(v.env, k)
                    ? v.env[k]
                    : "",
              ),
          ];
        });
        const first = list.shift()!;
        const c = v.env["alias:" + first] || first;
        command = c;
        if (list.length > 300 || list.join("").length > 8192) fail("引数上限");
        const i = list.findIndex((b) => b === ">" || b === ">>"),
          r = i < 0 ? [] : list.splice(i);
        trace.push(
          (op === "|" ? "標準入力 " + pipe.slice(0, 100) + " → " : "") +
            c +
            " " +
            list.join(" "),
        );
        out = run(c, list);
        if (out.length > 65536) fail("出力上限");
        if (r.length) {
          if (r.length !== 2 || !r[1]) fail("保存先が必要です");
          const dest = resolve(r[1]);
          write(dest, (r[0] === ">>" && f[dest] ? f[dest] + "\n" : "") + out);
          out = "";
        }
        if (op !== "|") used.length = 0;
        used.push(c);
        trace.push(out.slice(0, 500) || "現在地 " + v.cwd);
      } catch (e) {
        error = (e as Error).message;
        out = "";
        v.status = 1;
        trace.push(error);
      }
      const delta: Record<string, string | null> = {};
      if (previous) {
        const next = previewTree(v);
        for (const k of new Set([
          ...Object.keys(previous),
          ...Object.keys(next),
        ])) {
          if (previous[k] !== next[k] && previewBudget > 0) {
            delta[k] = next[k]?.slice(0, 320) ?? null;
            previewBudget -= k.length + (delta[k]?.length ?? 0);
          }
        }
        previous = next;
      }
      stages.push({
        ...(previous ? { delta, jobs: [...v.jobs] } : {}),
        command,
        args: args.slice(1),
        cwd: v.cwd,
        input: excerpt(source),
        output: excerpt(out),
        inputLines: countLines(source),
        outputLines: countLines(out),
        status: v.status,
        error,
        notes: trace
          .slice(start + 1, -1)
          .slice(0, 50)
          .map((x) => excerpt(x.slice(0, 160))),
      });
    }
    op = t;
    args = [];
  }
  for (const k of new Set([...Object.keys(f), ...Object.keys(input.files)]))
    if (f[k] !== input.files[k])
      trace.push(
        (f[k] === undefined
          ? "削除 "
          : input.files[k] === undefined
            ? "作成 "
            : "更新 ") + k,
      );
  return { v, out, error, trace, used, stages };
}
export type Result = {
  v: VM;
  out: string;
  error: string;
  trace: string[];
  used: string[];
  stages?: Stage[];
};
