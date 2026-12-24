import { chromium } from "playwright";
const browser = await chromium.launch({ channel: "chrome" });
try {
  const p = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
  p.setDefaultTimeout(5000);
  const click = (s) => p.getByText(s, { exact: true }).first().click();
  await p.goto(process.env.TEST_URL || "http://127.0.0.1:3300");
  await click("ゲスト体験を始める");
  await click("最初の任務へ");
  for (let i = 1; i <= 30; i++) {
    await p.locator(".xterm textarea").waitFor({ state: "attached" });
    await p.locator(".xterm textarea").focus();
    await p.keyboard.press("Tab");
    await p.keyboard.press("Enter");
    await click("MISSION COMPLETE");
    if (i === 30) await p.screenshot({ path: "docs/final-lesson.png" });
    await click("次へ →");
  }
  const timings = await p.evaluate(() =>
    performance.getEntriesByName("virtual-command").map((a) => a.duration),
  );
  console.log(
    timings.length,
    Math.max(...timings),
    timings.reduce((s, n) => s + n, 0) / timings.length,
  );
  await click("自由練習");
  await p.locator(".xterm textarea").focus();
  await p.keyboard.type("mkdir archive");
  await p.keyboard.press("Enter");
  await p.waitForTimeout(300);
  await click("Snapshot");
  await p.locator(".xterm textarea").focus();
  await p.keyboard.type("rmdir archive");
  await p.keyboard.press("Enter");
  await p.waitForTimeout(300);
  await click("ファイル");
  await p
    .locator(".middle .pane")
    .getByText("archive", { exact: true })
    .waitFor({ state: "hidden" });
  await click("Restore");
  await p
    .locator(".middle .pane")
    .getByText("archive", { exact: true })
    .waitFor();
  console.log("restore OK");
} finally {
  await browser.close();
}
