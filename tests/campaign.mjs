import { chromium } from "playwright";
import assert from "node:assert/strict";
const b = await chromium.launch({ channel: "chrome" });
const p = await b.newPage({ viewport: { width: 1440, height: 900 } });
p.setDefaultTimeout(7000);
const base = process.env.TEST_URL || "http://127.0.0.1:3300";
const errors = [];
p.on("pageerror", (e) => errors.push(e.message));
p.on("request", (r) => {
  if (/^https?:/.test(r.url()) && new URL(r.url()).origin !== base)
    errors.push(r.url());
});
const click = (name, root = p) =>
  root.getByRole("button", { name, exact: true }).first().click();
const task = (i) => p.locator("#task" + i + ".current");
const desk = p.locator(".investigation");
const snap = async (name) => {
  await p.waitForTimeout(250);
  await p.screenshot({ path: "docs/campaign-" + name + ".png" });
};
async function collect(tool, id) {
  await desk.getByLabel("観測ツール").selectOption(tool);
  await click("観測を実行", desk);
  await desk.getByRole("status").waitFor();
  const row = desk.locator('[data-record="' + id + '"]');
  await click("証拠を保全", row);
  await p
    .locator(".dispatch details")
    .getByText(new RegExp(id + "　"))
    .first()
    .waitFor();
}
try {
  await p.goto(base + "/labs?room=23");
  await p.getByText(/前章の報告を完了/).waitFor();
  await click("霧の群島へ");
  await p.locator(".room-tile").first().waitFor();
  assert.equal(await p.locator(".room-tile").count(), 4);
  assert.equal(await p.locator(".room-tile button:disabled").count(), 3);
  await click("動きを止める");
  await click("再生");
  await snap("map");
  await click("ルームを開く");
  for (const [i, option] of [
    "白の転送を外し青の承認値に戻す",
    "B7 の転送記録で展示便を識別し受領票を再発行",
    "T12 の受領票と突合し当直限定で訂正を承認",
    "全島の記録をつなぎ訂正の経緯と承認版を公開",
  ].entries()) {
    if (i) await click("次の章へ");
    await click("操作用マシンを起動");
    await p
      .locator(".rig")
      .first()
      .getByText("起動中", { exact: true })
      .waitFor();
    await click("ラボマシンを起動");
    await task(1).waitFor();
    await collect("autopsy", "E01");
    if (i === 2) await collect("zeek", "E03");
    await collect("lynis", "E02");
    await task(2).waitFor();
    if (i === 1 || i === 3) {
      await p.reload();
      await task(2).waitFor();
      assert.equal(await p.locator(".voyage details").count(), i);
      for (const width of [390, 1440]) {
        await p.setViewportSize({ width, height: 900 });
        assert(
          await p
            .locator(".voyage")
            .evaluate((el) => el.scrollWidth <= el.clientWidth + 1),
        );
      }
    }
    await click(option);
    await click("対応を確定する");
    await task(3).waitFor();
    await collect("wireshark", "POST");
    await click("結果を報告する");
    await p
      .getByText(/結末 ・ /)
      .first()
      .waitFor();
    console.log(
      i + 1,
      await p
        .locator("h2")
        .filter({ hasText: "結末 ・" })
        .first()
        .textContent(),
    );
  }
  await p.getByText("結末 ・ 群島の夜明け", { exact: true }).waitFor();
  await snap("ending");
  const [file] = await Promise.all([
    p.waitForEvent("download"),
    click("調査報告書を保存"),
  ]);
  const report = await (
    await import("node:fs/promises")
  ).readFile(await file.path(), "utf8");
  for (const key of ["B7", "T12", "K9", "L4", "群島の夜明け"])
    assert(report.includes(key));
  await click("前章の最新報告で再挑戦（追加XPなし）");
  await p.getByRole("button", { name: "操作用マシンを起動" }).waitFor();
  assert.equal(await p.locator(".voyage details").count(), 3);
  await p.goto(base + "/labs?campaign=1");
  await p.getByText("1600 LAB XP", { exact: true }).waitFor();
  assert.deepEqual(errors, []);
  console.log("Campaign OK");
} catch (e) {
  await snap("failure");
  console.log(errors);
  throw e;
} finally {
  await b.close();
}
