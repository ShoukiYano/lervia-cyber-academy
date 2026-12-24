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
const input = async (v) => {
  await p.getByPlaceholder("回答", { exact: true }).fill(v);
  await click("提出");
};
try {
  await p.goto(base + "/v2#Blackout");
  await click("起動");
  await click("SOCで調査する");
  await click("SOC連携演習を開始");
  await see("volume=ledger");
  await see("SQL COMMIT");
  const mark = async (name) => p.getByRole("checkbox", { name }).check();
  await mark(/volume=ledger/);
  await mark(/DNS retry/);
  await p.getByLabel("発端機器", { exact: true }).selectOption("5");
  await p.getByLabel("推定原因").selectOption("0");
  await click("根拠を提出");
  await see("根拠を再確認");
  await click("選択解除");
  await p.getByLabel("ログ検索").fill("postgres");
  await mark(/volume=ledger/);
  await mark(/SQL COMMIT/);
  await click("根拠を提出");
  await see("原因特定済み");
  await click("30秒進める");
  await see("再送が滞留");
  await click("決済の新規受付を保留");
  await see("通常受付を再開");
  await click("障害記録を保全");
  await see("保全した記録");
  await click("構成図を開く");
  await see("DEGRADED");
  await click("SOCで調査する");
  await see("原因特定済み");
  await p.reload();
  await see("原因特定済み");
  await click("代替窓口を開く");
  await see("代替窓口で受付中");
  await click("Database を起動");
  await see("Database 起動完了");
  await p.getByLabel("復旧対応").selectOption("0");
  await click("対策を適用");
  await see("発端の対策完了");
  await click("滞留処理を再照合");
  await see("復旧済み");
  await click("通常受付を再開");
  await see("決済の新規受付を保留");
  await click("業務疎通テスト");
  await see("安定稼働を監視中");
  await click("30秒進める");
  await see("業務疎通テストを再実行");
  await click("業務疎通テスト");
  await see("局所障害から復旧");
  await see("今回合格");
  await p.setViewportSize({ width: 390, height: 844 });
  assert(
    await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
  );
  await p.setViewportSize({ width: 1536, height: 864 });
  await click("Certification");
  await see("合格 ・ INC-1-");
  await p.goto(base + "/v2#soc-live-1");
  await p.reload();
  await click("SOC連携演習を開始");
  await see("cache=SHARED");
  const company = p.getByLabel("監視企業");
  await company.selectOption("3");
  await click("SOC連携演習を開始");
  await see("resolver heartbeat");
  await click("30秒進める");
  await see("追跡ページの名前解決待ち");
  await company.selectOption("1");
  await see("Blue Harbor Logistics ・ 未復旧 1");
  await see("cache=SHARED");
  await company.selectOption("0");
  await see("今回合格");
  assert.deepEqual(errors, []);
  console.log("soc PASS");
} catch (e) {
  console.log(errors, (await p.locator("body").innerText()).slice(-830));
  throw e;
} finally {
  await browser.close();
}
