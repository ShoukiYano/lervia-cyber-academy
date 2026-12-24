import { chromium } from "playwright";
import assert from "node:assert/strict";
const browser = await chromium.launch({ channel: "chrome" });
try {
  const base = process.env.TEST_URL || "http://127.0.0.1:3300";
  const p = await browser.newPage();
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  p.setDefaultTimeout(8000);
  const button = (name) => p.getByRole("button", { name, exact: true });
  await p.goto(base + "/?from=labs&section=5");
  assert.equal(await p.title(), "STUDY CYBER ACADEMY");
  await button("ゲスト体験を始める").click();
  await p.getByText("student@study:~").waitFor();
  assert.equal(await button("Virtual Cyber Lab").count(), 0);
  const field = p.getByLabel("コマンド", { exact: true });
  await field.fill("mkdir sample");
  await field.press("Enter");
  await p.getByText(/もう一度試しましょう/).waitFor();
  for (const command of [
    "pwd",
    "ls",
    "cd Documents",
    "cat welcome.txt",
    "ls -a",
  ]) {
    await field.fill(command);
    await field.press("Enter");
    if (command !== "ls -a") await button("次の問題へ").click();
  }
  await p.getByText(/全5問をクリア/).waitFor();
  assert.equal(await button("次の問題へ").count(), 0);
  await button("無料登録して続ける").click();
  await p.getByRole("dialog").getByText("登録済みの方はログイン").click();
  await p
    .getByRole("dialog")
    .getByRole("heading", { name: "ログイン" })
    .waitFor();
  for (const path of [
    "/labs?room=1",
    "/v2#soc-delivery",
    "/tools",
    "/admin/labs",
  ]) {
    await p.goto(base + path);
    await p
      .getByRole("dialog")
      .getByRole("heading", { name: "新規登録" })
      .waitFor();
  }
  await p.setViewportSize({ width: 375, height: 780 });
  await p.goto(base);
  assert.equal(await button("Virtual Cyber Lab").count(), 0);
  await button("ゲスト体験を始める").click();
  await field.waitFor();
  assert(
    await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
  );
  assert.deepEqual(errors, []);
  console.log(
    "Guest trial, limits, registration, direct routes and mobile passed",
  );
} finally {
  await browser.close();
}
