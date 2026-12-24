import { chromium } from "playwright";
import assert from "node:assert/strict";
const browser = await chromium.launch({ channel: "chrome" });
const ctx = await browser.newContext({
  viewport: { width: 1536, height: 864 },
});
const p = await ctx.newPage();
const base = process.env.TEST_URL || "http://127.0.0.1:3300";
const errors = [];
ctx.on("request", (r) => {
  if (/^https?:/.test(r.url()) && !r.url().startsWith(base + "/"))
    errors.push(r.url());
});
ctx.on("page", (q) => q.on("pageerror", (e) => errors.push(e.message)));
p.on("pageerror", (e) => errors.push(e.message));
p.on("console", (m) => {
  if (m.type() === "error") errors.push(m.text());
});
p.setDefaultTimeout(10000);
const click = (name) =>
  p.getByRole("button", { name, exact: true }).first().click();
const see = (s) => p.getByText(s).filter({ visible: true }).first().waitFor();
const row = (n) => p.locator(".dRow").filter({ hasText: "A-" + (101 + n) });
const advance = async () => {
  await click("15秒進める");
  await p
    .getByRole("button", { name: "15秒進める" })
    .and(p.locator(":enabled"))
    .waitFor();
};
async function decide(n, rank, reason, read = true) {
  await row(n).click();
  if (read) await click("業務記録を照合");
  await p.getByLabel("対応方針").selectOption(String(rank));
  await p.getByLabel("判断の根拠").selectOption(String(reason));
  await click(rank ? "対応班を派遣（20秒）" : "誤検知として確認（10秒）");
  await see("対応結果を確認中");
}
try {
  await p.goto(base + "/v2#soc-duty");
  await click("当番を開始");
  await row(1).click();
  await see("現在の影響 1 台");
  await click("当番の構成図を開く");
  await see("機器状態　STOPPED");
  await click("受付を45秒隔離");
  await see("受付を隔離中");
  await click("Blackout で調査 →");
  await see("Blackout　/　当番調査");
  await see("containment=true");
  await click("資料を読む");
  await see("cat duty.log");
  const term = p.locator(".xterm:visible").first();
  await term.locator("textarea").focus();
  await p.keyboard.type("cat fleet/postgres/status.log");
  await p.keyboard.press("Enter");
  await term
    .getByText(/STOPPED/)
    .first()
    .waitFor();
  await click("業務記録を照合");
  await see("全窓口の決済完了");
  await p.reload();
  await see("containment=true");
  const terminal = await ctx.newPage();
  await terminal.goto(base + "/v2#Blackout");
  await terminal
    .getByText("containment=true", { exact: false })
    .first()
    .waitFor();
  await p.bringToFront();
  await click("当番の判定画面へ");
  await see("台帳への書き込み再試行");
  assert.equal(await row(1).getAttribute("aria-pressed"), "true");
  for (let i = 0; i < 5; i++) await advance();
  await see("波及先　Application");
  await terminal
    .getByText("spread=orders", { exact: false })
    .first()
    .waitFor({ timeout: 6000 });
  await click("当番の構成図を開く");
  await see("DEGRADED");
  await click("当番の判定画面へ");
  await decide(1, 1, 2, false);
  await advance();
  await see("BOOTING");
  await advance();
  await terminal
    .getByText("source=postgres status=ONLINE")
    .first()
    .waitFor({ timeout: 6000 });
  await terminal.close();
  await click("Blackout で当番調査");
  await see("affected=0");
  await click("通常のマシン演習へ");
  await see("起動");
  await click("当番の端末に戻る");
  await see("対応完了");
  await click("当番の構成図を開く");
  await click("通常の構成図へ");
  await see("連鎖障害を開始");
  await click("当番の構成図へ");
  await see("現在の影響 0 台");
  await p.setViewportSize({ width: 390, height: 844 });
  assert(
    await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
  );
  assert.deepEqual(errors, []);
  console.log("fleet PASS");
} catch (e) {
  console.log(errors, (await p.locator("body").innerText()).slice(-830));
  throw e;
} finally {
  await browser.close();
}
