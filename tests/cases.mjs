import { chromium } from "playwright";
import assert from "node:assert/strict";
const b = await chromium.launch({ channel: "chrome" });
const p = await b.newPage({ viewport: { width: 1440, height: 900 } });
const errors = [];
p.on("pageerror", (e) => errors.push(e.message));
p.on("console", (m) => {
  if (m.type() === "error") errors.push(m.text());
});
p.setDefaultTimeout(6500);
const url = (process.env.TEST_URL || "http://127.0.0.1:3300") + "/labs";
const desk = p.locator(".investigation");
const click = (name, root = p) =>
  root.getByRole("button", { name, exact: true }).first().click();
const current = (i) => p.locator("#task" + i + ".current");
const row = (id) => desk.locator('[data-record="' + id + '"]');
const select = async (id) => {
  await click("証拠に選択", row(id));
  await row(id).getByText("選択中").waitFor();
};
const snap = async (name) => {
  await p.waitForTimeout(300);
  await p.screenshot({ path: "docs/case-" + name + ".png" });
};
try {
  await p.goto(url + "?cases=1");
  await p.locator(".room-tile").first().waitFor();
  assert.equal(await p.locator(".room-tile").count(), 3);
  for (const [id, sites, answers, decision] of [
    [
      11,
      ["market", "relay"],
      [
        ["E02", "R-816"],
        ["E07", "3000"],
        ["E05", "P-304"],
        ["E13", "0"],
      ],
      "売上は維持し、通知IDで重複配送を抑止する",
    ],
    [
      12,
      ["buoy", "vault"],
      [
        ["E04", "QA-19"],
        ["E05", "203.0.113.77"],
        ["E09", "480"],
        ["E13", "DISABLED"],
      ],
      "定時ジョブを維持し、旧試験ジョブだけを停止する",
    ],
    [
      13,
      ["dispatch", "west"],
      [
        ["E04", "42"],
        ["E08", "09:00:04"],
        ["E07", "09:00:03"],
        ["E13", "北ホール"],
      ],
      "西だけに承認済みの版42を再配信し表示内容を照合する",
    ],
  ]) {
    await p.goto(url + "?room=" + id);
    await click("操作用マシンを起動");
    await p
      .locator(".rig")
      .first()
      .getByText("起動中", { exact: true })
      .waitFor();
    await click("ラボマシンを起動");
    await current(1).waitFor();
    if (id === 11) {
      for (const width of [390, 768, 1440]) {
        await p.setViewportSize({ width, height: 900 });
        assert(
          await desk.evaluate((el) => el.scrollWidth <= el.clientWidth + 1),
        );
      }
      await snap("desk");
      await click("marketを停止");
      await desk.getByText(/2 OF 3/).waitFor();
      assert(
        await desk
          .getByRole("button", { name: "market.lab.test" })
          .isDisabled(),
      );
      await click("通信ログ", desk);
      assert.equal(await row("E02").count(), 0);
      await click("marketを起動");
      await row("E02").waitFor();
      await click("メモ", desk);
      await desk.locator("textarea").fill("検証用の調査記録");
      await click("メモを保存");
      await desk.getByText("保存済み").waitFor();
      await p.reload();
      await current(1).waitFor();
    }
    for (let i = 1; i <= 7; i++) {
      const root = current(i);
      await root.waitFor();
      if (i === 1 || i === 3) {
        await click("サイト", desk);
        await click(sites.shift() + ".lab.test", desk);
      } else if (i === 6) {
        await click("証拠 3", desk);
        assert.equal(await desk.locator(".case-line").count(), 3);
        await root
          .locator(".answers")
          .getByText(decision, { exact: true })
          .click();
        await click("回答する", root);
      } else {
        const [record, value] = answers.shift();
        await click("通信ログ", desk);
        assert.equal(await row("E13").count(), i === 7 ? 1 : 0);
        await root.locator("input").first().fill(value);
        if (id === 11 && i === 2) {
          await select("E01");
          await click("回答する", root);
          await root.getByRole("alert").waitFor();
          await click("R-816", row("E02"));
          assert.equal(await row("E01").count(), 0);
        }
        if (id === 13 && i === 4) {
          await click("基準時刻", desk);
          await row(record).getByText("08:59:04").waitFor();
          await click("端末時刻", desk);
          await row(record).getByText(value).waitFor();
        }
        await select(record);
        if (i === 4 && id === 13) await snap("timeline");
        await click("回答する", root);
      }
      await p.locator("#task" + i + ".solved").waitFor();
    }
    await p.getByText("事件解決").waitFor();
    const [file] = await Promise.all([
      p.waitForEvent("download"),
      click("調査報告書を保存"),
    ]);
    const report = await (
      await import("node:fs/promises")
    ).readFile(await file.path(), "utf8");
    assert(report.includes("E13"));
    if (id === 11) assert(report.includes("検証用の調査記録"));
    console.log("cleared", id);
  }
  assert.deepEqual(errors, []);
} catch (e) {
  await snap("failure");
  console.log(errors);
  throw e;
} finally {
  await b.close();
}
