import { chromium } from "playwright";
import assert from "node:assert/strict";
const b = await chromium.launch({ channel: "chrome" }),
  p = await b.newPage();
p.setDefaultTimeout(8000);
try {
  await p.goto((process.env.TEST_URL??"http://127.0.0.1:3300") + "/labs?room=7");
  const click = (name) =>
    p.getByRole("button", { name, exact: true }).first().click();
  await click("操作用マシンを起動");
  await p
    .locator(".rig")
    .first()
    .getByText("起動中", { exact: true })
    .waitFor();
  await click("ラボマシンを起動");
  await p.locator(".machines.linked").waitFor({ state: "attached" });
  await click("分割表示");
  const open = async () => {
    await p.locator(".desk nav button").nth(1).click();
    await rows.filter({ hasText: "監査教材" }).waitFor();
  };
  const rows = p.locator(".win:visible .xterm-rows").last();
  const run = async (cmd) => {
    await p.locator(".win:visible .xterm textarea").last().focus();
    await p.keyboard.type(cmd);
    await p.keyboard.press("Enter");
  };
  await open();
  await run("no_such_cmd");
  await rows.filter({ hasText: "command not found" }).waitFor();
  await p.locator(".win:visible .bar button").last().click();
  await open();
  assert(!(await rows.innerText()).includes("command not found"));
  await run("nmap");
  await rows.filter({ hasText: "--version" }).waitFor();
  await p.reload();
  await click("端末");
  const fresh = p.locator(".xterm-rows:visible").first();
  await fresh.filter({ hasText: "監査教材" }).waitFor();
  assert(!(await fresh.innerText()).includes("--version"));
  await p.keyboard.press("ArrowUp");
  await fresh.filter({ hasText: "└─$ nmap" }).waitFor();
  console.log("fresh prompt, Nmap and retained history OK");
} finally {
  await b.close();
}
