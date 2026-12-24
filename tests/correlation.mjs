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
async function decide(n, rank, reason, read = true) {
  await row(n).click();
  if (read) await click("業務記録を照合");
  await p.getByLabel("対応方針").selectOption(String(rank));
  await p.getByLabel("判断の根拠").selectOption(String(reason));
  await click(rank ? "対応班を派遣（20秒）" : "誤検知として確認（10秒）");
  await see("対応結果を確認中");
}
async function confirmReceipt() {
  await command("cat receipt.log", /receipt=ok/);
  const code = (await term.innerText()).match(/receipt=(ok\d+)/)[1];
  await command("soc confirm " + code, /業務再照合/);
}
async function visit(n, host) {
  await click("A-" + n + " ・ " + host);
  await see(host + "　/　当番調査");
}
async function collect(j) {
  await command("cat host.log", /local=L/);
  const r = (await term.innerText()).match(/r\d{3} /g)[j].trim();
  await command("cat flow.log", /out=/);
  const f = (await term.innerText()).match(/f\d{3} /g)[1 - j].trim();
  await command("soc pin " + r + " " + f, /相関証拠を保全/);
}
try {
  await p.goto(base + "/v2#soc-delivery");
  assert.equal(await p.getByLabel("当番シナリオ").inputValue(), "3");
  await click("当番を開始");
  await advance();
  await visit(101, "Echo");
  await collect(0);
  await visit(103, "Phantom");
  await collect(1);
  await p.reload();
  await see("保全 2 台");
  await visit(105, "Mirage");
  await collect(1);
  await command("soc link A-101 A-103 A-105", /時系列が不一致/);
  await command("soc link A-103 A-101 A-105", /相関確定/);
  await command("soc confirm", /再発防止が未完了/);
  await visit(103, "Phantom");
  await command("soc diagnose jobs package p1", /原因特定/);
  await command("soc isolate jobs", /手動隔離/);
  await command("soc repair withdraw", /復旧処理開始/);
  await click("当番を15秒進める");
  await see("復旧検証待ち");
  await command("soc verify", /疎通・滞留処理/);
  await command("soc prevent approval", /再発防止を適用/);
  await command("soc close", /両拠点/);
  await visit(101, "Echo");
  await confirmReceipt();
  await visit(105, "Mirage");
  await confirmReceipt();
  await visit(103, "Phantom");
  await command("soc close", /手動復旧完了/);
  await click("当番の判定画面へ");
  await decide(1, 0, 0);
  await decide(3, 0, 1);
  await decide(5, 3, 4);
  await advance();
  await click("15秒進める");
  await see("当番終了");
  await see("今回合格");
  await p.setViewportSize({ width: 390, height: 844 });
  assert(
    await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
  );
  await p.setViewportSize({ width: 1536, height: 864 });
  const [file] = await Promise.all([
    p.waitForEvent("download"),
    p.getByText("共同調査報告書を保存").click(),
  ]);
  assert.equal(file.suggestedFilename(), "delivery-report.txt");
  assert.equal(await file.failure(), null);
  await click("Certification");
  await see("夜明けの配送網　合格");
  assert.deepEqual(errors, []);
  console.log("correlation PASS");
} catch (e) {
  console.log(
    errors,
    (await term.count()) ? await term.innerText() : "",
    (await p.locator("body").innerText()).slice(-620),
  );
  throw e;
} finally {
  await browser.close();
}
