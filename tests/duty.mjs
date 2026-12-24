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
  await see("未完了 4");
  await decide(1, 0, 0);
  await advance();
  await see("再通報");
  await decide(1, 1, 2, false);
  await decide(0, 0, 0);
  await p.reload();
  await see("月末の決済窓口");
  await advance();
  await advance();
  await decide(3, 0, 1);
  await decide(2, 2, 3);
  await advance();
  await advance();
  await decide(5, 1, 2);
  await advance();
  await advance();
  await p.setViewportSize({ width: 390, height: 844 });
  assert(
    await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
  );
  await decide(4, 3, 4);
  await advance();
  await click("15秒進める");
  await see("当番終了");
  await see("成績を保存しました");
  await p.reload();
  await see("成績を保存しました");
  await p.getByLabel("当番シナリオ").selectOption("1");
  await click("当番を開始");
  await see("予約権限の照合失敗");
  await p.setViewportSize({ width: 1536, height: 864 });
  await click("Certification");
  await see("月末の決済窓口　合格");
  await click("当番通知を隠す");
  await click("SOC当番に戻る");
  await see("予約権限の照合失敗");
  await click("企業別の監視");
  await click("当番通知を表示");
  await click("同時多発アラート当番");
  await decide(0, 1, 2);
  await decide(1, 0, 0);
  await decide(3, 0, 1);
  await advance();
  await advance();
  await decide(4, 2, 3);
  await advance();
  await advance();
  await row(5).click();
  await click("当番の構成図を開く");
  await see("UNREACHABLE");
  await p.getByLabel("停止した上流機器").selectOption("5");
  await p.getByLabel("経路不通の機器").selectOption("7");
  await click("経路を照合して保全");
  await see("組み合わせを再確認");
  await p.getByLabel("停止した上流機器").selectOption("6");
  await click("経路を照合して保全");
  await see("経路の根拠を保全");
  await click("当番の判定画面へ");
  await decide(5, 1, 2);
  await advance();
  await advance();
  await decide(2, 3, 4);
  await advance();
  await click("15秒進める");
  await see("当番終了　100 / 100");
  await see("今回合格");
  await p.getByLabel("当番シナリオ").selectOption("2");
  await click("当番を開始");
  await see("配布設定の差分");
  await decide(2, 1, 2);
  await decide(1, 0, 0);
  await advance();
  await decide(4, 0, 1);
  await advance();
  await advance();
  await decide(5, 1, 2);
  await advance();
  await advance();
  await decide(0, 2, 3);
  await advance();
  await advance();
  await decide(3, 3, 4);
  await advance();
  await click("15秒進める");
  await see("当番終了　100 / 100");
  await see("今回合格");
  await click("Certification");
  await see("年度末の一斉更新　合格");
  await see("Network Fundamentals　合格");
  assert.deepEqual(errors, []);
  console.log("duty PASS");
} catch (e) {
  console.log(errors, (await p.locator("body").innerText()).slice(-830));
  throw e;
} finally {
  await browser.close();
}
