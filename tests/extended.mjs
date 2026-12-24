import { chromium } from "playwright";
import assert from "node:assert/strict";
const b = await chromium.launch({ channel: "chrome" }),
  p = await b.newPage(),
  errors = [];
p.setDefaultTimeout(6500);
p.on("pageerror", (e) => errors.push(e.message));
p.on("console", (m) => {
  if (m.type() === "error") errors.push(m.text().slice(0, 200));
});
const click = (s) => p.getByText(s, { exact: true }).first().click();
const wait = (ms) => p.waitForTimeout(ms);
const input = async (s) => {
  await p.locator(".xterm:visible textarea").first().focus();
  await p.keyboard.type(s);
  await p.keyboard.press("Enter");
  await wait(200);
};
const home = () => p.locator("header .brand").click();
const snap = (name) =>
  p.screenshot({ path: "docs/" + name + ".png", fullPage: true });
try {
  await p.goto(process.env.TEST_URL || "http://127.0.0.1:3300");
  await click("ゲスト体験を始める");
  await click("一覧へ");
  for (const [width, height] of [
    [1920, 1080],
    [1600, 900],
    [1536, 864],
    [1366, 768],
    [1280, 720],
    [768, 1024],
    [390, 844],
  ]) {
    await p.setViewportSize({ width, height });
    for (const name of [
      "ダッシュボード",
      "ミッション",
      "CTF",
      "レポート",
      "自由練習",
    ]) {
      await click(name);
      await wait(180);
      const actual = await p.evaluate(
        () => document.documentElement.scrollWidth,
      );
      if (actual > width) errors.push(name + " " + width + " → " + actual);
      if (name === "自由練習") await home();
    }
    console.log("width", width);
  }
  await p.setViewportSize({ width: 1366, height: 768 });
  await click("ミッション");
  await click("自作ミッションを試す");
  await click("プレビュー実行");
  await input("cat report.txt");
  await click("達成しました（練習用）");
  await snap("studio");
  await click("自由練習");
  await input("cd Documents");
  await click("＋");
  await input("pwd");
  assert(
    !(await p.locator(".xterm-rows:visible").innerText()).includes(
      "/Documents",
    ),
  );
  await click("student : 1");
  await input("pwd");
  assert(
    (await p.locator(".xterm-rows:visible").innerText()).includes("/Documents"),
  );
  await input("cd ..");
  await input('grep -in "error" application.log');
  await click("処理可視化");
  await p.locator(".react-flow__node").first().waitFor();
  await wait(1700);
  await snap("flow");
  await home();
  for (let i = 0; i < 10; i++) {
    if (i === 0) {
      await click("CTF");
      await p.getByText("消えたメモ").first().click();
    }
    const cmd = [
      "cat .memo",
      "tail -n 1 note.txt",
      "grep ALERT event.log",
      "base64 -d code.txt",
      "xxd -r -p hex.txt",
      "grep 03: night.log",
      "grep DENY net.log",
      "grep MODIFY change.log",
      "base64 -d .vault",
      "tail -n 1 incident.log | base64 -d",
    ][i];
    await input(cmd);
    const flag = (await p.locator(".xterm-rows:visible").innerText()).match(
      /LERVIA\{\w+\}/,
    )?.[0];
    assert(flag, "ctf " + i);
    await p.getByPlaceholder("LERVIA{...}").fill(flag);
    await click("FLAG 提出");
    await click("MISSION COMPLETE");
    await click("次へ →");
  }
  console.log("10 CTF OK");
  await click("ミッション");
  await p.getByText("閲覧範囲を限定しよう").first().click();
  for (let i = 0; i < 6; i++) {
    await p.locator(".xterm textarea").focus();
    await p.keyboard.press("Tab");
    await p.keyboard.press("Enter");
    await click("MISSION COMPLETE");
    await click("次へ →");
  }
  console.log("extra 6 OK");
  await snap("activity");
  await click("仮想デスクトップ");
  await p.getByText("ファイル", { exact: true }).dblclick();
  await p.getByLabel("old.txt をゴミ箱へ").click();
  await wait(300);
  await p.getByLabel("ゴミ箱を開く").click();
  await click("old.txt を復元");
  await p.getByText("old.txt", { exact: true }).first().waitFor();
  console.log("trash OK");
} finally {
  console.log("errors", errors);
  await b.close();
}
assert.equal(errors.length, 0);
