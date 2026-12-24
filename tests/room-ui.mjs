import { chromium } from "playwright";
import assert from "node:assert/strict";
const browser = await chromium.launch({ channel: "chrome" });
const base = process.env.TEST_URL || "http://127.0.0.1:3300";
const p = await browser.newPage({ viewport: { width: 1366, height: 768 } });
p.setDefaultTimeout(5500);
const press = async (page, name) =>
  page.getByRole("button", { name, exact: true }).first().click();
const errors = [];
p.on("pageerror", (e) => errors.push(e.message));
try {
  await p.goto(base + "/labs?room=7");
  await press(p, "操作用マシンを起動");
  await press(p, "ラボマシンを起動");
  const ready = async () =>
    p.locator(".machines.linked").waitFor({ state: "attached" });
  await ready();
  await press(p, "端末");
  const cmd = async (line) => {
    await p.locator(".xterm:visible textarea").focus();
    await p.keyboard.type(line);
    await p.keyboard.press("Enter");
    await p.waitForTimeout(300);
  };
  await cmd("echo saved > lab/saved.txt");
  const [other] = await Promise.all([
    p.waitForEvent("popup"),
    press(p, "別タブ"),
  ]);
  await other.locator(".training.fullscreen").waitFor();
  await other.locator(".desk nav button").nth(2).click();
  await other.getByText("lab", { exact: true }).first().click();
  await other.getByText("saved.txt", { exact: true }).waitFor();
  await cmd("touch synced.txt");
  await other.getByText("synced.txt", { exact: true }).waitFor();
  await other.close();
  await press(p, "教材");
  await press(p, "Lab Machine その他");
  await press(p, "一時停止");
  await p.locator(".status-pill").getByText("一時停止").count();
  await press(p, "復元");
  await ready();
  await press(p, "端末");
  await cmd("cat ~/lab/saved.txt");
  await p
    .locator(".xterm-rows:visible")
    .getByText("saved", { exact: true })
    .last()
    .waitFor();
  await press(p, "分割表示");
  const divider = p.locator(".vdivider"),
    box = await divider.boundingBox();
  await p.mouse.move(box.x + 3, box.y + 50);
  await p.mouse.down();
  await p.mouse.move(box.x + 115, box.y + 50);
  await p.mouse.up();
  assert((await divider.boundingBox()).x > box.x + 60);
  await p.locator(".desk nav button").nth(3).click();
  const address = p.getByLabel("仮想URL");
  let external = false;
  p.on("request", (r) => {
    if (r.url().startsWith("http") && !r.url().startsWith(base))
      external = true;
  });
  await address.fill("https://example.invalid");
  await address.press("Enter");
  await p.getByText(/未登録のURL/).waitFor();
  assert(!external);
  await press(p, "教材");
  for (const [width, height] of [
    [1920, 1080],
    [1366, 768],
    [768, 1024],
    [390, 844],
  ]) {
    await p.setViewportSize({ width, height });
    await p.waitForTimeout(250);
    const over = await p.evaluate(() => [
      document.documentElement.scrollWidth - innerWidth,
      ...[
        ...document.querySelectorAll(
          ".lesson-scroll,.setup,.rig-body,.barline",
        ),
      ].map((el) => el.scrollWidth - el.clientWidth),
    ]);
    console.log("width", width, over);
    if (width === 390) await p.screenshot({ path: "docs/virtual-mobile.png" });
    assert(Math.max(...over) <= 1);
  }
  const result = await p.goto(base + "/admin/labs");
  assert(result.ok());
  await p.getByText("管理者権限が必要です。").waitFor();
  console.log(
    "sync, pause, resume, safe URLs, resize and access control OK",
    errors,
  );
  assert(!errors.length);
} finally {
  await browser.close();
}
