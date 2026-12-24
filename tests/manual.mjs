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
const term = p.locator(".xterm:visible").first();
async function command(line, pattern) {
  await term.locator("textarea").focus();
  await p.keyboard.type(line);
  await p.keyboard.press("Enter");
  await term.getByText(pattern).last().waitFor({ timeout: 6000 });
}
try {
  await p.goto(base + "/v2#soc-duty");
  await p.getByRole("checkbox", { name: /端末練習/ }).check();
  await click("当番を開始");
  await row(1).click();
  await click("端末で手動対応");
  await see("Blackout　/　当番調査");
  await command("cat sensor.log", /free=0MB/);
  const e = (await term.innerText()).match(/e\d{3} TX-/)[0].slice(0, 4);
  await command("cat business.log", /全窓口/);
  const b = (await term.innerText()).match(/b\d{3} TX-/)[0].slice(0, 4);
  await command("soc preserve " + e + " " + b, /証拠保全/);
  await command("soc diagnose postgres space p1", /原因特定/);
  await click("当番を15秒進める");
  await see("time=00:1");
  await click("当番を15秒進める");
  await see("spread=orders");
  await command("soc isolate postgres", /手動隔離/);
  await p.reload();
  await see("復旧策の選択");
  await command("soc repair expand", /復旧処理開始/);
  await command("soc verify", /起動中/);
  await click("当番を15秒進める");
  await see("復旧検証待ち");
  await command("cat evidence.txt", /ledger free/);
  await command("soc verify", /未照合の滞留処理/);
  await command("soc reconcile orders", /滞留処理を再照合/);
  await command("soc verify", /疎通・滞留処理/);
  await see("再発防止待ち");
  for (let i = 0; i < 4; i++) {
    await click("当番を15秒進める");
    await p
      .getByRole("button", { name: "当番を15秒進める" })
      .and(p.locator(":enabled"))
      .waitFor();
  }
  await see("再発 • 予防策未適用");
  await see("source=postgres status=STOPPED");
  await p.reload();
  await see("発端サービスの隔離");
  await command("soc isolate postgres", /手動隔離/);
  await command("soc repair expand", /復旧処理開始/);
  await click("当番を15秒進める");
  await see("復旧検証待ち");
  await command("soc reconcile orders", /滞留処理を再照合/);
  await command("soc verify", /疎通・滞留処理/);
  await command("soc prevent capacity", /再発防止を適用/);
  await command("soc close", /手動復旧完了/);
  await see("affected=0");
  await p.setViewportSize({ width: 390, height: 844 });
  assert(
    await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
  );
  await p.setViewportSize({ width: 1536, height: 864 });
  await click("当番の判定画面へ");
  await see("完了 ・ P1");
  await click("Certification");
  await see("Linux Administrator　合格");
  assert.deepEqual(errors, []);
  console.log("manual PASS");
} catch (e) {
  console.log(
    errors,
    await term.innerText().catch(() => ""),
    (await p.locator("body").innerText()).slice(-830),
  );
  throw e;
} finally {
  await browser.close();
}
