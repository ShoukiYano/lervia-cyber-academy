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
  await click("連鎖障害を開始");
  await see("次の波及まで");
  await click("30秒進める");
  await see("再送が滞留");
  await click("決済の新規受付を保留");
  await see("通常受付を再開");
  await click("障害記録を保全");
  await see("保全した記録");
  await p.reload();
  await see("再送が滞留");
  const map = await ctx.newPage();
  await map.goto(base + "/v2");
  await map.getByRole("button", { name: "Cyber Range", exact: true }).click();
  await map.getByText("DEGRADED").first().waitFor();
  await p.bringToFront();
  await click("Database を起動");
  await see("Database 起動中");
  await map.getByText("BOOTING").first().waitFor();
  await see("Database 起動完了");
  await p.getByLabel("復旧対応").selectOption("0");
  await click("対策を適用");
  await see("発端の対策完了");
  await click("業務疎通テスト");
  await see("二次障害 1件");
  await click("滞留処理を再照合");
  await see("復旧済み");
  await click("通常受付を再開");
  await see("通常受付を再開");
  await click("業務疎通テスト");
  await see("局所障害から復旧");
  await see("80 / 100");
  await map.getByText("局所障害から復旧", { exact: true }).first().waitFor();
  await map.close();
  await input("Blackout");
  await see("最初の異常ホスト");
  await input("db01");
  await click("DBの書き込み領域不足");
  await click("提出");
  await click("領域確保と取引の整合性確認");
  await click("提出");
  const flag = await p
    .locator("pre")
    .filter({ hasText: "LERVIA{" })
    .innerText();
  const report = p.getByPlaceholder(/調査報告/);
  await report.fill("障害の原因に対処し業務の復旧を確認しました。");
  await input(flag);
  await see("報告に不足");
  const code = (await p.locator(".vresponse>h3").innerText()).split(" ")[0];
  await report.fill(
    code +
      " postgres の書き込み停止が orders に波及。領域確保と滞留処理の照合後に復旧確認。",
  );
  await input(flag);
  await see("調査完了");
  await click("Cyber Range");
  await see("対応評価");
  await p.setViewportSize({ width: 390, height: 844 });
  assert(
    await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
  );
  await p.setViewportSize({ width: 1536, height: 864 });
  p.once("dialog", (d) => d.accept());
  await click("同じ障害に再挑戦");
  await see("次の波及まで");
  await click("Linux Server に迂回");
  await see("迂回先　Linux Server");
  await click("30秒進める");
  await click("30秒進める");
  await see("代行バッチに照合が集中");
  await click("決済の新規受付を保留");
  await see("通常受付を再開");
  p.once("dialog", (d) => d.accept());
  await click("通常演習に戻る");
  await see("連鎖障害を開始");
  assert.deepEqual(errors, []);
  console.log("cascade PASS");
} catch (e) {
  console.log(errors, (await p.locator("body").innerText()).slice(-830));
  throw e;
} finally {
  await browser.close();
}
