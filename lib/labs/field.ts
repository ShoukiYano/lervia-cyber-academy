// Shared navigation and instrument labels. Case answers stay in the server module.
export const field = [
  {
    room: 14,
    title: "水槽の時計が止まった",
    change: "配信先を現行の表示板に切り替える",
    tools: "nmap wireshark tcpdump netcat zeek suricata metasploit",
    required: ["wireshark", "zeek", "nmap", "netcat"],
  },
  {
    room: 15,
    title: "公開前の表紙",
    change: "原稿の閲覧を編集部に限定する",
    tools: "ffuf gobuster burpsuite zap nikto sqlmap lynis",
    required: ["burpsuite", "gobuster", "lynis", "zap"],
  },
  {
    room: 16,
    title: "閉館後の入館通知",
    change: "旧端末の同期だけを停止する",
    tools: "hydra john hashcat wazuh autopsy volatility ghidra yara",
    required: ["hydra", "autopsy", "volatility", "wazuh"],
  },
];
export const fieldFor = (room: number) => field.find((x) => x.room === room);
export function requiredTool(room: number, step: number) {
  return fieldFor(room)?.required[[2, 4, 5, 7].indexOf(step)];
}
