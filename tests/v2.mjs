import { chromium } from "playwright";
import assert from "node:assert/strict";
const browser = await chromium.launch({ channel: "chrome" });
const p = await browser.newPage();
const base = process.env.TEST_URL || "http://127.0.0.1:3300";
p.setDefaultTimeout(6500);
const errors = [];
p.on("pageerror", (e) => errors.push(e.message));
p.on("console", (m) => {
  if (m.type() === "error") errors.push(m.text());
});
p.on("request", (r) => {
  if (/^https?:/.test(r.url()) && new URL(r.url()).origin !== base)
    errors.push(r.url());
});
const click = (name) =>
  p.getByRole("button", { name, exact: true }).first().click();
const wait = (s) => p.getByText(s, { exact: false }).first().waitFor();
const input = async (v) => {
  await p.getByPlaceholder("回答", { exact: true }).fill(v);
  await click("提出");
};
try {
  await p.goto(base + "/v2");
  await wait("Genesis で始める");
  console.log(
    "chrome",
    browser.version(),
    "dashboard JS MB",
    await p.evaluate(() => performance.memory.usedJSHeapSize / 1e6),
  );
  for (const [width, height] of [
    [1920, 1080],
    [1536, 864],
    [1366, 768],
    [1280, 720],
    [390, 844],
  ]) {
    await p.setViewportSize({ width, height });
    assert(
      await p.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    );
    if (width === 1366) await p.screenshot({ path: "docs/v2-home.png" });
  }
  await p.setViewportSize({ width: 1366, height: 768 });
  await click("Machines");
  await p.locator(".vopen").filter({ hasText: "Genesis" }).click();
  await click("起動");
  await p.locator(".xterm").first().click();
  await p.keyboard.type("cat job.log");
  await p.keyboard.press("Enter");
  await wait("cwd=/tmp");
  console.log(
    "machine JS MB",
    await p.evaluate(() => performance.memory.usedJSHeapSize / 1e6),
  );
  await p.setViewportSize({ width: 390, height: 844 });
  await p.waitForTimeout(300);
  assert(
    await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
  );
  await p.setViewportSize({ width: 1366, height: 768 });
  await input("Genesis");
  await wait("実際の作業");
  await p.reload();
  await wait("実際の作業");
  await input("/tmp");
  await click("相対パスによる出力先の相違");
  await click("提出");
  await click("出力先を絶対パスで指定");
  await click("提出");
  const flag = await p
    .locator("pre")
    .filter({ hasText: "LERVIA{" })
    .innerText();
  await p
    .getByPlaceholder(/調査報告/)
    .fill("作業場所が異なるため出力先を固定した");
  await input(flag);
  await wait("報告前に");
  await click("障害記録を保全");
  await wait("保全した記録");
  await click("Switch を起動");
  await wait("Switch 起動");
  await p.getByLabel("復旧対応").selectOption("5");
  await click("対策を適用");
  await wait("Switch 対応済み");
  await click("業務疎通テスト");
  await wait("応答正常");
  await p.screenshot({ path: "docs/v2-linked.png", fullPage: true });
  await input(flag);
  await wait("調査完了");
  await click("CTF Arena");
  await p.locator(".vopen").first().click();
  await click("起動");
  await input("LERVIA{/opt/app/log}");
  await wait("調査完了");
  await p.reload();
  await wait("150 XP");
  if (process.env.TEST_EXAM) {
    await p.goto(base + "/labs?room=1");
    await click("操作用マシンを起動");
    await p
      .locator(".rig")
      .first()
      .getByText("起動中", { exact: true })
      .waitFor();
    await click("ラボマシンを起動");
    await p.locator(".machines.linked").waitFor({ state: "attached" });
    const term = async (line) => {
      await p
        .locator(".barline")
        .getByRole("button", { name: "端末", exact: true })
        .first()
        .click();
      await p.locator(".xterm:visible textarea").first().focus();
      const request = p.waitForResponse(
        (r) =>
          r.url().endsWith("/api/labs") &&
          r.request().postDataJSON().action?.kind === "command",
      );
      await p.keyboard.type(line);
      await p.keyboard.press("Enter");
      await request;
    };
    await p.locator("#task1.current").waitFor();
    await term("pwd");
    const submit = async (i, value) => {
      const root = p.locator("#task" + i + ".current");
      await root.locator("input").first().fill(value);
      await root.getByRole("button", { name: "回答する" }).click();
    };
    await submit(2, "student");
    await p.locator("#task3.current").waitFor();
    await click("分割表示");
    await p.locator(".desk nav button").nth(3).click();
    await p
      .locator(".win")
      .getByRole("button", { name: "portal.lab.test" })
      .first()
      .click();
    await p.locator("#task4.current").waitFor();
    await term("cat lab/welcome.txt");
    const rows = p.locator(".xterm-rows:visible").first();
    await rows
      .getByText(/LERVIA\{/)
      .first()
      .waitFor();
    await submit(4, (await rows.innerText()).match(/LERVIA\{\w+\}/)[0]);
    await wait("ROOM COMPLETE");
    await p.goto(base + "/v2");
    await click("Learning Paths");
    await click("修了試験を受ける");
    await click("起動");
    await input("11");
    await click("配信から到着");
    await click("提出");
    await p.getByRole("link", { name: /修了証を確認/ }).click();
    await wait("署名確認済み");
    await p.goto(base + "/v2");
    console.log("course PASS");
  }
  await click("Cyber Range");
  await p.getByRole("button", { name: "Database", exact: true }).click();
  await click("起動");
  await wait("15 / 15");
  await p.screenshot({ path: "docs/v2-range.png", fullPage: true });
  await click("障害記録を保全");
  await wait("保全した記録");
  await p.getByLabel("復旧対応").selectOption("0");
  await click("対策を適用");
  await wait("Database 対応済み");
  await click("業務疎通テスト");
  await wait("応答正常");
  await click("Blackout で調査 →");
  await click("起動");
  await wait("保全した記録");
  await p.locator(".xterm").first().click();
  await p.keyboard.type("cat fleet/postgres/service.conf");
  await p.keyboard.press("Enter");
  await wait("service=postgres");
  await click("連携企業の構成図を開く →");
  assert.equal(await p.getByLabel("企業").inputValue(), "0");
  await click("Blackout で調査 →");
  await p.getByRole("heading", { name: "Blackout", exact: true }).waitFor();
  await wait("保全した記録");
  await p.reload();
  await wait("保全した記録");
  await click("Cyber City");
  await wait("Central City");
  await click("Network Lab");
  await wait("構成保存");
  await p.locator("input[name=ip]").fill("10.0.0.15");
  await click("構成保存");
  await wait("構成変更");
  await click("Cyber Range");
  await click("Network Lab");
  await wait("構成変更");
  assert.equal(await p.locator("input[name=ip]").inputValue(), "10.0.0.15");
  await click("Knowledge Base");
  await p.getByPlaceholder("記事全文を検索").fill("pwd");
  await p.locator("summary").first().click();
  await click("理解済み");
  await click("Learning Paths");
  await wait("基礎ルーム");
  await p.getByText(/マイ学習計画/).click();
  await p.getByPlaceholder("章名", { exact: true }).fill("障害");
  await p.getByPlaceholder("モジュール名", { exact: true }).fill("確認");
  await click("モジュール追加");
  await wait("計画から外す");
  await click("Rooms");
  await wait("Welcome to Lervia Lab");
  await click("Web Lab");
  await click("次へ");
  await wait("名前を解決");
  await p.getByLabel("権限なし").check();
  await p.getByRole("button", { name: /7.*Service/ }).click();
  await wait("403 Forbidden");
  await p.getByLabel("権限なし").uncheck();
  await click("配送日時を指定");
  await p.getByRole("button", { name: /11.*Render/ }).click();
  await click("教材データに反映");
  await wait("反映済み");
  await click("Cases");
  await p.locator(".vopen").first().click();
  await click("起動");
  for (const i of [1, 2, 0]) await p.locator(".evidence").nth(i).click();
  await click("提出");
  await wait("照合キー");
  await input("city");
  await click("顧客IDで再照合");
  await p
    .getByPlaceholder(/調査報告/)
    .fill("住所が同じ顧客も存在するため照合し直す");
  await click("提出");
  await wait("調査完了");
  await click("SOC");
  await p.locator(".vopen").first().click();
  await click("起動");
  await click("一時停止");
  await click("2×");
  await wait("当直がテスト");
  await click("INFO");
  await click("提出");
  await wait("判断の根拠");
  await click("正常な試験");
  await click("提出");
  await click("記録して終了");
  await p
    .getByPlaceholder(/調査報告/)
    .fill("当直の確認が取れたため記録して終了");
  await click("提出");
  await wait("調査完了");
  await wait("LV 2");
  await click("SOC");
  await wait("対応済み 1");
  await click("Time Attack");
  await wait("初回CTF");
  await click("Career");
  await p.getByLabel("配属職種").selectOption("4");
  await wait("受信箱");
  await click("Lab Creator");
  await click("教材に反映");
  await click("プレビュー実行");
  await p.locator(".xterm").first().waitFor();
  await click("Analytics");
  await wait("正答率");
  await click("Teams");
  await wait("会員ログイン");
  await click("Virtual Desktop");
  await click("◆ Apps");
  await wait("タスクマネージャー");
  await p.getByLabel("壁紙").selectOption("2");
  await wait("通知センター");
  console.log(
    "heap MB",
    await p.evaluate(() => performance.memory.usedJSHeapSize / 1e6),
  );
  assert.deepEqual(errors, []);
  console.log("v2 PASS");
} catch (e) {
  console.log(errors, (await p.locator("body").innerText()).slice(-550));
  throw e;
} finally {
  await browser.close();
}
