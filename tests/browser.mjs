import { chromium } from "playwright";
const b = await chromium.launch({ channel: "chrome" });
try {
  const p = await b.newPage();
  p.setDefaultTimeout(8000);
  p.on("pageerror", console.error);
  p.on("console", (m) => {
    if (m.type() === "error") console.log(m.text().slice(0, 220));
  });
  const click = (t) => p.getByText(t, { exact: true }).first().click();
  const snap = async (name) => {
    await p.waitForTimeout(350);
    console.log(
      name,
      await p.evaluate(() => [
        document.documentElement.scrollWidth,
        performance.memory.usedJSHeapSize,
      ]),
    );
    await p.screenshot({ path: "docs/" + name + ".png", fullPage: true });
  };
  for (const width of [390, 1920, 1366]) {
    await p.setViewportSize({
      width,
      height: width === 390 ? 844 : width === 1920 ? 1080 : 768,
    });
    await p.goto(process.env.TEST_URL || "http://127.0.0.1:3300");
    await snap("home" + width);
  }
  await click("ゲスト体験を始める");
  await click("最初の任務へ");
  await p.locator(".xterm").waitFor();
  await snap("lesson");
  await p.keyboard.press("Tab");
  await p.keyboard.press("Enter");
  await click("MISSION COMPLETE");
  await snap("success");
  await click("次へ →");
  await click("ホーム");
  await p.reload();
  await click("ゲスト体験を始める");
  await p.getByText("50 XP", { exact: true }).first().waitFor();
  await snap("dashboard");
  await click("仮想デスクトップ");
  await p.getByText("端末", { exact: true }).dblclick();
  await p.locator(".xterm").waitFor();
  await p.keyboard.type("touch verify.txt");
  const start = Date.now();
  await p.keyboard.press("Enter");
  await p.waitForTimeout(150);
  await p.getByText("ファイル", { exact: true }).dblclick();
  await click("verify.txt");
  console.log(
    "ms",
    await p.evaluate(() =>
      performance.getEntriesByName("virtual-command").map((a) => a.duration),
    ),
  );
  console.log("sync including UI", Date.now() - start);
  await p.locator(".win").last().getByText("◨").click();
  await p.locator(".win").first().getByText("◧").click();
  await p.waitForFunction(() =>
    [...document.querySelectorAll(".win")].every(
      (w) => w.offsetWidth === innerWidth / 2,
    ),
  );
  await snap("desktop");
  await click("ホーム");
  await click("CTF");
  await p.getByText("消えたメモ").first().click();
  await p.locator(".xterm").waitFor();
  await p.keyboard.type("cat .memo");
  await p.keyboard.press("Enter");
  await p.waitForTimeout(500);
  const flag = (await p.locator(".xterm-rows").innerText()).match(
    /LERVIA\{\w+\}/,
  )[0];
  await p.getByPlaceholder("LERVIA{...}").fill(flag);
  await click("FLAG 提出");
  await click("MISSION COMPLETE");
  await snap("flag");
  await click("次へ →");
  await click("ホーム");
  await click("自由練習");
  await p.locator(".xterm").waitFor();
  await p.keyboard.type('grep -in "error" application.log');
  await p.keyboard.press("Enter");
  await p.waitForTimeout(500);
  await click("処理可視化");
  await p.waitForTimeout(2100);
  await snap("visual");
  await click("＋");
  await p.locator(".xterm:visible").waitFor();
  await click("student : 1");
  await click("ホーム");
  await click("ログアウト");
  await p.getByText("ゲスト体験を始める").waitFor();
} finally {
  await b.close();
}
