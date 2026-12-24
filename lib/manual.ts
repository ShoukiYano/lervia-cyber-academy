import { commands } from "./shell";
import { isLesson, replay } from "./replay";
const examples: Record<string, string> = {
  ls: "-la",
  cd: "Documents",
  mkdir: "-p work/logs",
  touch: "test.txt",
  rm: "old.txt",
  rmdir: "empty",
  cp: "welcome.txt copy.txt",
  mv: "old.txt Documents",
  cat: "welcome.txt",
  less: "application.log",
  head: "-n 2 application.log",
  tail: "-n 2 application.log",
  grep: '-in "error" application.log',
  sort: "names.txt",
  uniq: "names.txt",
  wc: "-l names.txt",
  cut: "-d: -f1 auth.log",
  tr: "a A",
  sed: "s/INFO/OK/g application.log",
  awk: "'{print $1}' auth.log",
  diff: "names.txt welcome.txt",
  tee: "result.txt",
  echo: "$USER",
  printf: '"%s" hello',
  export: "CITY=Tokyo",
  alias: "list=ls",
  man: "ls",
  which: "cat",
  type: "echo",
  tree: "Documents",
  find: "Documents",
  file: "welcome.txt",
  stat: "welcome.txt",
  basename: "/home/student",
  dirname: "/home/student",
  du: "Documents",
  chmod: "600 welcome.txt",
  chown: "observer old.txt",
  chgrp: "observer old.txt",
  trash: "old.txt",
  restore: "old.txt",
  kill: "78",
  base64: "-d message.txt",
  xxd: "welcome.txt",
  od: "welcome.txt",
  ip: "a",
  ping: "lab.test",
  dig: "lab.test",
  nslookup: "lab.test",
  traceroute: "lab.test",
};
export function guide(c: string) {
  if (isLesson(c))
    return {
      category: "Tools Lab",
      example: c + " --detail --speed 2",
      meaning: commands[c],
      read: replay(c, ["--help"]).out,
      related: c + " --mission",
    };
  const k = [
    "ls cd mkdir touch rm rmdir cp mv trash restore stat tree find basename dirname du df file",
    "grep cat head tail less sort uniq wc cut tr sed awk diff tee",
    "ip ping dig nslookup traceroute ss netstat",
    "id whoami chmod chown chgrp groups umask",
    "jobs ps top kill",
    "base64 xxd od",
  ].findIndex((l) => l.split(" ").includes(c));
  const index = k < 0 ? 6 : k;
  const example =
    (
      {
        tr: "cat names.txt | tr a A",
        tee: "echo ready | tee result.txt",
        rmdir: "mkdir empty && rmdir empty",
        restore: "trash old.txt && restore old.txt",
      } as Record<string, string>
    )[c] || [c, examples[c]].filter(Boolean).join(" ");
  return {
    category: [
      "ファイル操作",
      "テキスト処理",
      "ネットワーク",
      "所有者と権限",
      "プロセス",
      "データ表現",
      "シェル基本操作",
    ][index],
    example,
    meaning: commands[c],
    read: [
      "変更後は ls -la で名前と属性を比較します。",
      "入力の行と出力の行を比較し、抽出・変換された箇所を探します。",
      "192.0.2.7 は端末、192.0.2.8 は教材サーバーです。実際の通信は発生しません。",
      "権限は所有者・グループ・その他の順に並びます。r は読取、w は書込、x は実行・通過です。",
      "左の番号は仮想プロセスIDです。停止できるのは教材の observer です。",
      "元の文字列と変換結果を照合します。表現を変えても内容を秘密にはできません。",
      "結果が表示されない操作では終了値を確認します。0 は成功を表します。",
    ][index],
    related: [
      "ls / stat / pwd",
      "cat / grep / wc",
      "ip / dig / ss",
      "id / groups / stat",
      "jobs / ps / top",
      "base64 / xxd / od",
      "env / help / man",
    ][index],
  };
}
