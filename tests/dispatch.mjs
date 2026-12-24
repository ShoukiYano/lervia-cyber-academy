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
  await p.screenshot({ path: "docs/story-" + name + ".png" });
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
  await p.goto(base + "/labs?stories=1");
  await p.locator(".room-tile").first().waitFor();
  assert.equal(await p.locator(".room-tile").count(), 3);
  for (const [id, option, end] of [
    [17, "期限切れの仮押さえだけを照合して解除", "両立"],
    [17, "表示だけを空席24に変更", "再発"],
    [18, "全作品を一時配信停止", "現場連携"],
    [19, "重複同期を止め依頼番号別に照合する", "記録欠落"],
  ]) {
    if (end === "再発") await click("再挑戦（追加XPなし）");
    else await p.goto(base + "/labs?room=" + id);
    await click("操作用マシンを起動");
    await p
      .locator(".rig")
      .first()
      .getByText("起動中", { exact: true })
      .waitFor();
    await click("ラボマシンを起動");
    await task(1).waitFor();
    assert.equal(await desk.getByLabel("観測ツール").inputValue(), "");
    if (id === 18) {
      await click("現場に聞き取る");
      await p.getByText("現場に確認済み").waitFor();
      await collect("wazuh", "E07");
    } else if (id === 19) await collect("zeek", "E03");
    else await collect("autopsy", "E01");
    await collect(["lynis", "gobuster", "wazuh"][id - 17], "E02");
    await task(2).waitFor();
    if (end === "両立") {
      await p.reload();
      await task(2).waitFor();
      await p.locator(".dispatch").getByText("証拠 2 件").waitFor();
      await snap("desk");
      for (const width of [390, 768, 1440]) {
        await p.setViewportSize({ width, height: 900 });
        assert(
          await desk.evaluate((el) => el.scrollWidth <= el.clientWidth + 1),
        );
        assert(
          await p
            .locator(".dispatch")
            .evaluate((el) => el.scrollWidth <= el.clientWidth + 1),
        );
      }
    }
    if (end === "再発") await p.getByText(/過去の結末 1/).waitFor();
    await click(option);
    await click("対応を確定する");
    await task(3).waitFor();
    assert(
      await p.getByRole("button", { name: "結果を報告する" }).isDisabled(),
    );
    await collect("wireshark", "POST");
    if (id === 18) {
      await click("律と現地で承認済みの配信表を再適用");
      await p.getByText(/再対応を実施しました/).waitFor();
      await collect("zeek", "FOLLOW");
    }
    await click("結果を報告する");
    await p.getByText("結末 ・ " + end, { exact: true }).waitFor();
    const [file] = await Promise.all([
      p.waitForEvent("download"),
      click("調査報告書を保存"),
    ]);
    const report = await (
      await import("node:fs/promises")
    ).readFile(await file.path(), "utf8");
    assert(
      report.includes(end) &&
        report.includes(option) &&
        report.includes("POST"),
    );
    if (id === 18) await snap("ending");
    console.log(id, end);
  }
  await p.goto(base + "/labs?stories=1");
  await p.getByText("1200 LAB XP", { exact: true }).waitFor();
  assert.deepEqual(errors, []);
  console.log("Replay, persistence, reports, scores and browser isolation OK");
} catch (e) {
  await snap("failure");
  console.log(errors);
  throw e;
} finally {
  await b.close();
}
