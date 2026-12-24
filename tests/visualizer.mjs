import { chromium } from "playwright";
import assert from "node:assert/strict";
const browser = await chromium.launch({ channel: "chrome" });
const base = process.env.TEST_URL ?? "http://127.0.0.1:3300",
  p = await browser.newPage({ viewport: { width: 1440, height: 900 } }),
  errors = [];
p.on("request", (r) => {
  if (/^https?:/.test(r.url()) && !r.url().startsWith(base + "/"))
    errors.push(r.url());
});
p.on("pageerror", (e) => errors.push(e.message));
p.setDefaultTimeout(7000);
const modal = p.locator("dialog.vx");
const click = (name, root = modal) =>
  root.getByRole("button", { name, exact: true }).first().click();
const open = async () => {
  await click("処理を可視化", p);
  await modal.locator("textarea").first().waitFor({ state: "attached" });
  await p.waitForTimeout(350);
};
const select = (name, val) =>
  modal.getByLabel(name, { exact: true }).selectOption(val);
const run = async (line) => {
  await modal.locator(".xterm textarea").focus();
  await p.keyboard.type(line);
  await p.keyboard.press("Enter");
  await modal.getByText("再生中", { exact: true }).first().waitFor();
};
const last = async () => {
  await click("最後へ");
  await modal.getByText("終了", { exact: true }).waitFor();
  await p.waitForTimeout(140);
};
const snap = async (n) => {
  await p.waitForTimeout(350);
  await p.screenshot({ path: "docs/visual-" + n + ".png" });
};
try {
  await p.goto(base + "/tools");
  await click("端末", p);
  await open();
  await run("cat application.log | grep ERROR | wc -l");
  await click("一時停止");
  const pos = modal.getByLabel("再生位置"),
    i = await pos.inputValue();
  await p.waitForTimeout(500);
  assert.equal(await pos.inputValue(), i);
  await click("次へ");
  assert.equal(+(await pos.inputValue()), +i + 1);
  await click("前へ");
  await select("再生速度", "2");
  await click("再生");
  await last();
  await modal.locator(".vx-read").getByText("2", { exact: true }).waitFor();
  await select("表示モード", "Command");
  await modal.locator(".vx-diff").first().waitFor();
  await snap("pipe");
  await click("しおり");
  await click("全画面");
  await click("標準表示");
  await click("初心者モード ON");
  await click("初心者モード OFF");
  const divider = modal.locator(".vx-x"),
    box = await divider.boundingBox();
  await p.mouse.move(box.x + 3, box.y + 50);
  await p.mouse.down();
  await p.mouse.move(box.x + 85, box.y + 50);
  await p.mouse.up();
  assert((await divider.boundingBox()).x > box.x + 40);
  await run("touch memo.txt");
  await last();
  await select("表示モード", "Before / After");
  await modal
    .locator(".map")
    .getByText(/memo.txt.*追加/)
    .waitFor();
  await run("nmap --sample");
  await last();
  const portRow = modal
    .locator(".xterm-rows>div")
    .filter({ hasText: "443/tcp" })
    .first();
  const rect = await portRow.boundingBox();
  await p.mouse.move(rect.x + 18, rect.y + rect.height / 2);
  await p.waitForTimeout(180);
  await p.mouse.click(rect.x + 18, rect.y + rect.height / 2);
  await modal.locator(".vx-note").getByText(/HTTPS/).waitFor();
  await click("443/tcp", modal.locator(".vx-read"));
  await modal.locator(".vx-note").getByText(/HTTPS/).waitFor();
  await run("burpsuite --sample");
  await last();
  await select("表示モード", "Network");
  await modal.locator(".react-flow__node").first().click();
  await modal
    .locator(".vx-note")
    .getByText(/Lervia/)
    .waitFor();
  await select("表示モード", "Packet");
  await modal.locator("tbody tr").nth(2).click();
  await click("TCP", modal.locator(".map"));
  await snap("packets");
  await select("表示モード", "Live");
  await snap("network");
  const index = await pos.inputValue();
  await p.reload();
  await click("端末", p);
  await open();
  await modal.locator(".vx-rail .on").first().waitFor();
  assert.equal(await pos.inputValue(), index);
  await last();
  await select("表示モード", "HTTP");
  await modal.locator("pre").filter({ hasText: "Content-Type" }).waitFor();
  await select("表示モード", "Mission");
  await modal.locator(".react-flow__node").first().click();
  await modal.getByRole("status").filter({ hasText: "正解" }).waitFor();
  await select("確認問題", "2");
  await modal.locator("tbody tr").first().click();
  await modal.getByRole("status").filter({ hasText: "正解" }).waitFor();
  await last();
  await run("hydra --sample");
  await last();
  await modal
    .locator(".map")
    .getByText(/失敗 18 件/)
    .waitFor();
  await run("cat missing");
  await last();
  await modal.locator(".notes .bad").waitFor();
  await run(Array(13).fill("grep ERROR application.log").join(" ; "));
  await last();
  assert(+(await pos.inputValue()) > 40);
  await select("タイムライン形式", "イベントログ");
  await click("前へ");
  await last();
  await click("処理の解説を折りたたむ");
  await click("＋ 解説");
  await click("設定");
  await click("再生記録を消去");
  await modal.getByText("入力待ち", { exact: true }).waitFor();
  await click("可視化を閉じる");
  console.log("Playback, pipeline, diff, output, packet, HTTP and restore OK");
  await p.goto(base + "/labs?room=7");
  await click("操作用マシンを起動", p);
  await p
    .locator(".rig")
    .first()
    .getByText("起動中", { exact: true })
    .waitFor();
  await click("ラボマシンを起動", p);
  await p.locator(".machines.linked").waitFor({ state: "attached" });
  await click("端末", p);
  await open();
  await run("ping lab.test");
  await last();
  await modal
    .locator(".vx-read")
    .getByText(/time=1ms/)
    .waitFor();
  await click("可視化を閉じる");
  await click("分割表示", p);
  await p.locator(".desk nav button").nth(3).click();
  await click("移動", p.locator(".win:visible").last());
  await click("通信を可視化", p);
  await modal.getByText("再生中", { exact: true }).first().waitFor();
  await last();
  await select("表示モード", "HTTP");
  await modal.locator("pre").filter({ hasText: "portal.lab.test" }).waitFor();
  await click("可視化を閉じる");
  await click("教材", p);
  await click("Lervia Box その他", p);
  p.once("dialog", (d) => d.accept());
  await click("初期化", p);
  await click("操作用マシンを起動", p);
  await p.locator(".machines.linked").waitFor({ state: "attached" });
  await click("端末", p);
  await open();
  await modal.getByText("入力待ち", { exact: true }).waitFor();
  await click("可視化を閉じる");
  await p.goto(base + "/");
  await p.waitForTimeout(500);
  assert.deepEqual(errors, []);
  console.log("Lab + virtual browser OK");
} catch (e) {
  console.log(errors.slice(0, 4));
  await snap("failure");
  throw e;
} finally {
  await browser.close();
}
