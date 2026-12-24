import { chromium } from "playwright";
import assert from "node:assert/strict";
const b = await chromium.launch({ channel: "chrome" });
const p = await b.newPage({ viewport: { width: 1440, height: 900 } });
p.setDefaultTimeout(8000);
const base = process.env.TEST_URL || "http://127.0.0.1:3300";
const errors = [];
p.on("pageerror", (e) => errors.push(e.message));
p.on("request", (r) => {
  if (/^https?:/.test(r.url()) && new URL(r.url()).origin !== base)
    errors.push(r.url());
});
const click = (name, root = p) =>
  root.getByRole("button", { name, exact: true }).first().click();
const desk = p.locator(".investigation");
const root = (i) => p.locator("#task" + i + ".current");
const row = (id) => desk.locator('[data-record="' + id + '"]');
const snap = async (name) => {
  await p.waitForTimeout(250);
  await p.screenshot({ path: "docs/field-" + name + ".png" });
};
const observe = async () => {
  await click("観測を実行", desk);
  await desk.getByRole("status").waitFor();
  await desk.getByRole("status").waitFor({ state: "hidden" });
  await desk.locator(".field-result").waitFor();
};
try {
  await p.goto(base + "/labs?field=1");
  await p.locator(".room-tile").first().waitFor();
  assert.equal(await p.locator(".room-tile").count(), 3);
  for (const [id, first, third, tool, data, choice] of [
    [
      14,
      "reef",
      "chart",
      "wireshark",
      [
        ["E02", "W-35"],
        ["E05", "3"],
        ["E07", "DISPLAY-7"],
        ["E10", "2"],
      ],
      "表示先だけを現行系統に戻す",
    ],
    [
      15,
      "press",
      "shelf",
      "burpsuite",
      [
        ["E03", "V-61"],
        ["E06", "DRAFT"],
        ["E08", "C-12"],
        ["E10", "403"],
      ],
      "校正中の原稿だけ閲覧範囲を修正する",
    ],
    [
      16,
      "lobby",
      "museum",
      "hydra",
      [
        ["E02", "14"],
        ["E04", "K1"],
        ["E06", "JOB-6"],
        ["E10", "0"],
      ],
      "旧端末の同期を解除し現行受付を維持する",
    ],
  ]) {
    await p.goto(base + "/tools?tool=" + tool);
    await p.locator('a[href="/labs?room=' + id + '"]').click();
    await click("操作用マシンを起動");
    await p
      .locator(".rig")
      .first()
      .getByText("起動中", { exact: true })
      .waitFor();
    await click("ラボマシンを起動");
    await root(1).waitFor();
    await click(first + ".lab.test", desk);
    for (let i = 2; i <= 7; i++) {
      await root(i).waitFor();
      if (i === 3) {
        assert(
          await desk
            .getByRole("button", { name: third + ".lab.test" })
            .isDisabled(),
        );
        await click(third + "を起動");
        await desk.getByText(/3 OF 3/).waitFor();
        await click(third + ".lab.test", desk);
      } else if (i === 6) {
        await root(i)
          .locator(".answers")
          .getByText(choice, { exact: true })
          .click();
        await click("回答する", root(i));
      } else {
        const [e, value] = data.shift();
        if (i === 2 && id === 14) {
          await click("端末", p.locator(".barline"));
          await p.locator(".xterm:visible textarea").first().focus();
          await p.keyboard.type("wireshark --sample");
          await p.keyboard.press("Enter");
          await p
            .locator(".xterm:visible .xterm-rows")
            .filter({ hasText: "W-35" })
            .waitFor();
          await click("調査デスク", p.locator(".barline"));
          await row(e).waitFor();
          await click("証拠に選択", row(e));
          await row(e).getByText("選択中").waitFor();
          await click(first + "を停止");
          await desk.getByText(/1 OF 3/).waitFor();
          await observe();
          assert.equal(await row(e).count(), 0);
          await click(first + "を起動");
          await desk.getByText(/2 OF 3/).waitFor();
          await root(i).locator("input").first().fill(value);
          await click("回答する", root(i));
          await root(i).getByRole("alert").waitFor();
        }
        if (i === 7) {
          await observe();
          assert.equal(await row(e).count(), 0);
          await click(third + "を停止");
          await desk.getByText(/2 OF 3/).waitFor();
          const change = desk.locator(".field-change button");
          assert(await change.isDisabled());
          await click(third + "を起動");
          await change.click();
          await desk.getByText("変更済み", { exact: true }).waitFor();
          await p.reload();
          await root(7).waitFor();
        }
        await observe();
        await row(e).waitFor();
        await click("証拠に選択", row(e));
        await row(e).getByText("選択中").waitFor();
        if (i === 7) {
          await desk
            .locator(".field-diff")
            .filter({ hasText: "追加 E10" })
            .waitFor();
          if (id === 14) await snap("compare");
        }
        if (i === 2 && id === 15) {
          await snap("desk");
          for (const width of [390, 768, 1440]) {
            await p.setViewportSize({ width, height: 900 });
            assert(
              await desk.evaluate((el) => el.scrollWidth <= el.clientWidth + 1),
            );
          }
        }
        await root(i).locator("input").first().fill(value);
        await click("回答する", root(i));
      }
    }
    await p.getByText("事件解決").waitFor();
    const [download] = await Promise.all([
      p.waitForEvent("download"),
      click("調査報告書を保存"),
    ]);
    const report = await (
      await import("node:fs/promises")
    ).readFile(await download.path(), "utf8");
    assert(
      report.includes(tool) &&
        report.includes("適用済み") &&
        report.includes("E10"),
    );
    console.log("field case", id, "cleared");
  }
  await p.goto(base + "/labs?field=1");
  await p.getByText("1440 LAB XP", { exact: true }).waitFor();
  assert.deepEqual(errors, []);
  console.log(
    "VM changes, CLI, evidence, diff, persistence, report, XP and isolation OK",
  );
} catch (e) {
  await snap("failure");
  console.log(errors);
  throw e;
} finally {
  await b.close();
}
