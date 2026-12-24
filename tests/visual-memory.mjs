import { chromium } from "playwright";
import assert from "node:assert/strict";
const b = await chromium.launch({ channel: "chrome" }),
  p = await b.newPage({ viewport: { width: 1366, height: 768 } }),
  errors = [];
p.on("pageerror", (e) => errors.push(e.message));
p.setDefaultTimeout(6000);
const modal = p.locator(".vx"),
  click = (name, parent = modal) =>
    parent.getByRole("button", { name, exact: true }).first().click();
const cdp = await p.context().newCDPSession(p);
const sample = async () => {
  await cdp.send("HeapProfiler.collectGarbage");
  const heap = await cdp.send("Runtime.getHeapUsage"),
    dom = await cdp.send("Memory.getDOMCounters");
  return {
    usedMiB: Math.round(heap.usedSize / 104857.6) / 10,
    nodes: dom.nodes,
    handlers: dom.jsEventListeners,
  };
};
try {
  await p.goto((process.env.TEST_URL??"http://127.0.0.1:3300") + "/tools");
  await click("端末", p);
  await click("処理を可視化", p);
  const input = modal.locator(".xterm textarea");
  await input.waitFor({ state: "attached" });
  await p.waitForTimeout(400);
  const start = Date.now();
  for (let i = 0; i < 600; i++) {
    await input.focus();
    await p.keyboard.type(
      [
        "echo learn",
        "nmap --sample",
        "grep ERROR application.log",
        "burpsuite --sample",
        "ls -la",
        "cat application.log | grep ERROR | wc -l",
      ][i % 6],
    );
    await p.keyboard.press("Enter");
    await modal.getByText("再生中", { exact: true }).waitFor();
    await click("最後へ");
    await modal.getByText("終了", { exact: true }).waitFor();
    if ([11, 59, 119, 299, 599].includes(i))
      console.log(
        i + 1,
        Math.round((Date.now() - start) / 1000),
        await sample(),
      );
  }
  assert.deepEqual(errors, []);
} catch (e) {
  console.log(
    errors,
    await modal.locator(".vx-top").innerText(),
    (await modal.locator(".xterm-rows").innerText()).slice(-300),
  );
  throw e;
} finally {
  await b.close();
}
