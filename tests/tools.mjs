import { chromium } from "playwright";
import assert from "node:assert/strict";
const browser = await chromium.launch({ channel: "chrome" });
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
const base = process.env.TEST_URL || "http://127.0.0.1:3300";
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
page.on("request", (r) => {
  if (/^https?:/.test(r.url()) && new URL(r.url()).origin !== base)
    errors.push(r.url());
});
page.setDefaultTimeout(6000);
const click = async (name) =>
  page.getByRole("button", { name, exact: true }).first().click();
const wait = async (s) => page.getByText(s, { exact: true }).first().waitFor();
const snap = async (name) =>
  page.screenshot({ path: "docs/tools-" + name + ".png" });
const status = page.locator(".tl-card [role=status]");
const submit = async (value) => {
  await page.getByLabel("回答", { exact: true }).fill(value);
  await click("回答する");
  await status
    .filter({ hasText: value === "incorrect" ? /^不正解/ : /^正解/ })
    .waitFor();
};
const answers = [
  "443",
  "B1",
  "print",
  "503",
  "/docs/draft",
  "403",
  "A",
  "18",
  "02:14",
  "Argon2id",
  "Cookie",
  "15",
  "広報",
  "02",
  "旧倉庫",
  "r--",
  "監査ログ",
  "配信",
  "C7/許可",
  "LERVIA{print_18_12}",
];
const reviews = [
  "TCP",
  "open",
  "web",
  "404",
  "/docs/guide",
  "管理者",
  "B",
  "0",
  "2",
  "平文",
  "Set-Cookie",
  "sid",
  "TCP",
  "01",
  "12",
  "r",
  "rw-",
  "5",
  "成功",
  "0",
];
try {
  await page.goto(base + "/tools");
  await wait("MISSION 01");
  await snap("guide");
  await click("右パネル切替");
  assert(await page.locator(".tl-right").isHidden());
  await click("右パネル切替");
  await page.getByRole("separator").first().press("ArrowRight");
  assert.notEqual(
    await page.getByRole("separator").first().getAttribute("aria-valuenow"),
    "25",
  );
  await click("報告書");
  await page.getByLabel("確認した事実・根拠").fill("evidence check");
  const [report] = await Promise.all([
    page.waitForEvent("download"),
    click("調査報告書を保存"),
  ]);
  assert(
    (
      await (
        await import("node:fs/promises")
      ).readFile(await report.path(), "utf8")
    ).includes("evidence check"),
  );
  await click("教材データ");
  const tools = page.locator(".tl-list button");
  assert.equal(await tools.count(), 22);
  for (let i = 0; i < 22; i++) {
    await tools.nth(i).click();
    assert(
      (await tools.nth(i).innerText()).includes(
        await page.locator(".tl-center h1").innerText(),
      ),
    );
  }
  await tools.first().click();
  await click("処理図");
  await click("再生");
  await click("一時停止");
  await click("ステップ実行");
  await click("巻き戻し");
  assert.equal(await page.locator(".tl-flow select option").count(), 10);
  await click("端末");
  const run = async (cmd, expected) => {
    await page.locator(".xterm textarea").focus();
    await page.keyboard.type(cmd);
    await page.keyboard.press("Enter");
    await page.locator(".xterm-rows").filter({ hasText: expected }).waitFor();
  };
  await run("cat /brief.txt", "受付番号");
  await run("nmap --save", "nmap-sample.txt");
  await run("cat nmap-sample.txt", "9100/tcp");
  await run("nmap --reset", "保存を解除");
  await run("Burp Suite --terms", "本人確認");
  await run("wireshark --find DNS", "DNS 応答");
  await click("教材データ");
  await page.locator(".tl-data button").last().click();
  await page.getByText(/旧宛先への拒否が反復/).waitFor();
  await page.goto(base + "/tools?mission=1");
  await wait("MISSION 01");
  await page.getByLabel("学習メモ").fill("保存確認");
  await click("課題");
  for (let i = 0; i < 20; i++) {
    if (i === 19) {
      await submit("incorrect");
      assert.match(await status.innerText(), /不正解/);
    }
    await submit(answers[i]);
    assert.match(
      await status.innerText(),
      i === 19 ? /正解.*250 XP/ : /正解.*50 XP/,
    );
    await click("復習する");
    await submit(reviews[i]);
    assert.match(await status.innerText(), /^正解/);
    if (i < 19) await click("次の課題");
  }
  await page.reload();
  await wait("1200 XP");
  await submit(answers[19]);
  assert.match(await status.innerText(), /正解.*0 XP/);
  await click("履歴");
  assert.equal(await tools.count(), 42);
  await page.goto(base + "/tools");
  await wait("1200 XP");
  assert.equal(await page.getByLabel("学習メモ").inputValue(), "保存確認");
  for (const width of [1280, 1024, 768, 390]) {
    await page.setViewportSize({ width, height: 880 });
    assert(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    );
  }
  assert(
    await page.evaluate(() => {
      const h = document.querySelector(".tl header");
      return h.scrollHeight <= h.clientHeight + 1;
    }),
  );
  await snap("mobile");
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.getByRole("link", { name: "ラボ", exact: true }).click();
  await wait("1200 LAB XP");
  await click("ダッシュボード");
  await page.getByText("学習履歴", { exact: true }).first().click();
  const history = page
    .locator("main article button")
    .filter({ hasText: "Tools Lab ・" });
  await history.first().waitFor();
  assert.equal(await history.count(), 20);
  await history.first().click();
  await wait("CTF");
  await wait("1200 XP");
  console.log("Shared XP and dashboard history OK");
  assert.deepEqual(errors, []);
  console.log(
    "22 tools, 20 missions, 20 reviews, CTF, XP, notes, 42 attempts, terminal, animation, responsive, no external requests OK",
  );
} catch (e) {
  await snap("failure");
  console.log(errors, await status.innerText({ timeout: 500 }).catch(() => ""));
  throw e;
} finally {
  await browser.close();
}
