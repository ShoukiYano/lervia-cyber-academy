import { chromium } from "playwright";
import assert from "node:assert/strict";
const b = await chromium.launch({ channel: "chrome" }),
  p = await b.newPage({ viewport: { width: 1440, height: 920 } });
const base = process.env.TEST_URL ?? "http://127.0.0.1:3300";
const errors = [];
p.on("pageerror", (e) => errors.push(e.message));
p.on("request", (r) => {
  if (/^https?:/.test(r.url()) && !r.url().startsWith(base + "/"))
    errors.push(r.url());
});
p.setDefaultTimeout(7000);
const click = (name, root = p) =>
  root.getByRole("button", { name, exact: true }).first().click();
const desk = p.locator(".investigation"),
  bar = p.locator(".barline");
const wait = (t) => desk.getByText(t, { exact: true }).first().waitFor();
try {
  await p.goto(base + "/labs?room=17");
  await click("操作用マシンを起動");
  await click("ラボマシンを起動");
  await p.locator("#task1.current").waitFor();
  await click("運用監視", desk);
  await click("障害訓練を開始");
  await wait("障害を検知");
  await wait("6 件");
  await p.waitForTimeout(500);
  await p.screenshot({ path: "docs/operations.png" });
  for (const width of [390, 768, 1440]) {
    await p.setViewportSize({ width, height: 920 });
    assert(await desk.evaluate((el) => el.scrollWidth <= el.clientWidth + 1));
  }
  await click("端末", bar);
  await p.locator(".xterm:visible textarea").first().focus();
  await p.keyboard.type("labstatus");
  await p.keyboard.press("Enter");
  await p
    .locator(".xterm-rows:visible")
    .filter({ hasText: "503 Service Unavailable" })
    .first()
    .waitFor();
  await click("分割表示", bar);
  await p.locator(".desk nav button").nth(3).click();
  const win = p.locator(".win:visible").last();
  await click("front.lab.test", win);
  await win.locator("pre").filter({ hasText: "HTTP/1.1 503" }).waitFor();
  await click("通信を可視化", win);
  const vx = p.locator("dialog.vx");
  await vx.getByText("再生中", { exact: true }).first().waitFor();
  await click("最後へ", vx);
  await vx.getByLabel("表示モード").selectOption("HTTP");
  await vx
    .locator("pre")
    .filter({ hasText: "503 Service Unavailable" })
    .waitFor();
  await click("可視化を閉じる", vx);
  await p.reload();
  await p.locator("#task1.current").waitFor();
  await click("調査デスク", bar);
  await click("運用監視", desk);
  await click("台帳サービスを再起動");
  await wait("サービス起動中");
  await click("10秒進める");
  await wait("12 件");
  await click("10秒進める");
  await wait("6 件");
  await click("10秒進める");
  await wait("0 件");
  await click("復旧を確認");
  await wait("復旧確認済み");
  await click("復旧訓練を再実施");
  await click("優先受付に切替");
  await wait("優先受付中");
  await click("台帳サービスを再起動");
  await wait("サービス起動中");
  await click("10秒進める");
  await wait("8 件");
  await click("10秒進める");
  await wait("0 件");
  assert(await desk.getByRole("button", { name: "復旧を確認" }).isDisabled());
  await click("通常受付に戻す");
  await click("復旧を確認");
  await desk.getByText(/20秒で復旧.*再申請 8 件/).waitFor();
  await click("ledgerを停止");
  await wait("TIMEOUT");
  await click("ledgerを起動");
  await wait("復旧確認済み");
  assert.deepEqual(errors, []);
  console.log(
    "Service outage, responsive layout, terminal, browser, replay, restore, backlog and recovery OK",
  );
} catch (e) {
  console.log(errors);
  await p.screenshot({ path: "ops-test.png" });
  throw e;
} finally {
  await b.close();
}
