import { chromium } from "playwright";
import { writeFile } from "node:fs/promises";
const b = await chromium.launch({ channel: "chrome" });
try {
  const p = await b.newPage({ viewport: { width: 1366, height: 768 } }),
    root = await b.newBrowserCDPSession();
  async function sample(label) {
    const list = (await root.send("SystemInfo.getProcessInfo")).processInfo;
    await writeFile(label + ".log", list.map((a) => a.id).join("\n"));
    await p.waitForTimeout(2200);
  }
  await sample("blank");
  await p.goto(process.env.TEST_URL || "http://127.0.0.1:3300");
  const click = (t) => p.getByText(t, { exact: true }).first().click();
  await click("ゲスト体験を始める");
  await click("一覧へ");
  await click("自由練習");
  await p.locator(".xterm textarea").focus();
  await sample("opened");
  const start = Date.now();
  for (let i = 0; i < 300; i++) {
    await p.keyboard.insertText(
      [
        "pwd",
        "ls",
        "cat welcome.txt",
        "grep INFO application.log",
        "sort names.txt | uniq",
      ][i % 5],
    );
    await p.keyboard.press("Enter");
    await p.waitForFunction(
      (n) => performance.getEntriesByName("virtual-command").length > n,
      i,
      { timeout: 4000 },
    );
  }
  const times = await p.evaluate(() =>
    performance
      .getEntriesByName("virtual-command")
      .map((a) => a.duration)
      .sort((a, b) => a - b),
  );
  console.log(
    "seconds",
    (Date.now() - start) / 1000,
    "n",
    times.length,
    "p50",
    times[149],
    "p95",
    times[284],
    "max",
    times[299],
  );
  console.log(
    "heap",
    await p.evaluate(() => performance.memory.usedJSHeapSize),
  );
  await writeFile(
    "loaded.log",
    (await root.send("SystemInfo.getProcessInfo")).processInfo
      .map((a) => a.id)
      .join("\n"),
  );
  await p.waitForTimeout(7000);
} finally {
  await b.close();
}
