import { chromium } from "playwright";
import assert from "node:assert/strict";
const browser = await chromium.launch({ channel: "chrome" });
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
const errors = [],
  commands = [];
page.on("pageerror", (e) => errors.push(e.message));
page.on("request", (r) => {
  if (r.url().endsWith("/api/labs") && r.method() === "POST") {
    const action = r.postDataJSON()?.action;
    if (action?.kind === "command") commands.push(action.value);
  }
});
page.setDefaultTimeout(8000);
const run = async (cmd) => {
  await page.locator(".xterm:visible textarea").first().focus();
  await page.keyboard.type(cmd);
  await page.keyboard.press("Enter");
};
const output = page.locator(".xterm:visible .xterm-rows").first();
const wait = async (text) => output.filter({ hasText: text }).waitFor();
try {
  await page.goto(
    (process.env.TEST_URL || "http://127.0.0.1:3300") + "/labs?room=11",
  );
  await page.getByRole("button", { name: "操作用マシンを起動" }).click();
  await page
    .locator(".rig")
    .first()
    .getByText("起動中", { exact: true })
    .waitFor();
  await page.getByRole("button", { name: "ラボマシンを起動" }).click();
  await page.locator("#task1.current").waitFor();
  await page
    .locator(".barline")
    .getByRole("button", { name: "端末", exact: true })
    .click();
  await wait("監査教材");
  await run("nmap --detail");
  await wait("再生中");
  await page.keyboard.press("Space");
  await wait("一時停止");
  const frozen = await output.innerText();
  await page.waitForTimeout(600);
  assert.equal(await output.innerText(), frozen);
  await page.keyboard.press("Space");
  await wait("接続状態");
  await page.keyboard.press("Control+c");
  await wait("中断しました");
  await run("john --speed 0");
  await wait("教材用オプション");
  assert.equal(commands.length, 0);
  for (const [tool, result] of [
    ["nmap", "ラボ観測結果"],
    ["ffuf", "ラボ観測結果"],
    ["gobuster", "ラボ観測結果"],
    ["hydra", "ラボ観測結果"],
    ["john", "ラボ観測結果"],
  ]) {
    const start = Date.now();
    await run(tool + " --detail --speed 4");
    await wait("再生中");
    await page.waitForResponse(
      (r) =>
        r.url().endsWith("/api/labs") &&
        r
          .request()
          .postDataJSON()
          .action?.value?.startsWith(tool + " "),
    );
    await wait(result);
    assert(Date.now() - start >= 1800);
    console.log(tool, "OK");
  }
  assert.equal(commands.length, 5);
  await run("pwd");
  await wait("/home/student");
  assert.deepEqual(errors, []);
  console.log("pause, resume, interrupt, input validation and prompt OK");
} catch (e) {
  console.log(
    errors,
    commands,
    await output
      .textContent({ timeout: 800 })
      .catch(() => "terminal unavailable"),
  );
  throw e;
} finally {
  await browser.close();
}
