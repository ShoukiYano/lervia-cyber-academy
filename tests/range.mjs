import { chromium } from "playwright";
import assert from "node:assert/strict";
const browser = await chromium.launch({ channel: "chrome" });
const context = await browser.newContext({
  viewport: { width: 1536, height: 864 },
});
const page = await context.newPage();
const base = process.env.TEST_URL || "http://127.0.0.1:3300";
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
page.on("console", (m) => {
  if (m.type() === "error") errors.push(m.text());
});
page.setDefaultTimeout(8000);
const click = (name) =>
  page.getByRole("button", { name, exact: true }).first().click();
const wait = (s) => page.getByText(s, { exact: false }).first().waitFor();
const command = async (value, expected) => {
  const t = page.locator(".xterm:visible").first();
  await t.locator("textarea").focus();
  await page.keyboard.type(value);
  await page.keyboard.press("Enter");
  await t.getByText(expected).first().waitFor();
};
try {
  await page.goto(base + "/v2#Blackout");
  await click("起動");
  await command("cat fleet/postgres/status.log", /STOPPED/);
  await click("障害記録を保全");
  await wait("保全した記録");
  await click("Database を起動");
  await wait("Database 起動");
  await command("cat fleet/postgres/status.log", /ONLINE/);
  await click("出力をコピー");
  await wait("仮想クリップボード");
  const [download] = await Promise.all([
    page.waitForEvent("download"),
    click("端末記録PNG"),
  ]);
  assert.equal(download.suggestedFilename(), "Blackout-terminal.png");
  assert.equal(await download.failure(), null);
  await click("端末 2");
  await command("cat evidence.txt", /postgres OFF/);
  await click("分割表示");
  assert.equal(await page.locator(".xterm:visible").count(), 2);
  const live = await page.context().newPage();
  await live.goto(base + "/v2");
  await live.getByRole("button", { name: "Cyber Range", exact: true }).click();
  await live.getByText(/到達可能.*15.*15/).waitFor();
  await page.getByLabel("対象機器").selectOption("1");
  await click("Firewall を停止");
  await wait("Firewall 停止");
  await live.getByText(/到達可能.*1 \/ 15/).waitFor();
  await live.close();
  await command("cat fleet/postgres/status.log", /UNREACHABLE/);
  await command("cat monitor.log", /collector unavailable/);
  await click("連携企業の構成図を開く →");
  await wait("1 / 15");
  await page.getByLabel("企業").selectOption("2");
  await wait("配布管理");
  await page.getByLabel("企業").selectOption("0");
  await wait("1 / 15");
  await click("Blackout で調査 →");
  await page.getByRole("heading", { name: "Blackout", exact: true }).waitFor();
  await page.reload();
  await wait("保全した記録");
  await command("cat route.log", /UNREACHABLE/);
  const second = await browser.newPage();
  await second.goto(base + "/v2#Blackout");
  await second.getByRole("button", { name: "起動", exact: true }).waitFor();
  assert.equal(await second.getByText("保全した記録").count(), 0);
  assert.deepEqual(errors, []);
  console.log("range PASS");
} finally {
  await browser.close();
}
