import { chromium } from "playwright";
import assert from "node:assert/strict";
const b = await chromium.launch({ channel: "chrome" });
const p = await b.newPage({ viewport: { width: 1366, height: 768 } }),
  errors = [];
const base = process.env.TEST_URL || "http://127.0.0.1:3300";
p.setDefaultTimeout(6000);
const click = (t, root = p) =>
  root.getByRole("button", { name: t, exact: true }).first().click();
const snap = async (name) => {
  await p.waitForTimeout(300);
  await p.screenshot({ path: "docs/virtual-" + name + ".png", fullPage: true });
};
const sync = async () => {
  await p.locator(".machines.linked").waitFor({ state: "attached" });
};
const term = async (cmd) => {
  await click("端末", p.locator(".barline"));
  const area = p.locator(".xterm:visible textarea").first();
  await area.focus();
  const req = p.waitForResponse(
    (r) =>
      r.url().endsWith("/api/labs") &&
      r.request().postDataJSON().action?.kind === "command",
  );
  await p.keyboard.type(cmd);
  await p.keyboard.press("Enter");
  await req;
  await p.waitForTimeout(150);
};
const plans = [
  [">pwd", "student", "@portal", "#welcome.txt"],
  [
    ">ls lab",
    "/home/student/lab",
    ">cd",
    ">mkdir archive",
    ">cp lab/report.txt archive/report.txt",
    "3",
    "sora",
  ],
  ["正しい", ">ls -a lab", "night", ".seal", "#.seal"],
  [
    "192.0.2.10",
    "192.0.2.24",
    ">nslookup lab.test",
    "443",
    "TCP",
    "DNS|TCP|HTTP",
    "誤り",
  ],
  ["@portal", "GET", "200", "training", "HttpOnly|SameSite", "認可", "誤り"],
  [
    "ren",
    "3",
    "02:13",
    "誤り",
    "試行回数制限|多要素認証",
    "専用のハッシュ方式とソルト",
    "#login.log",
  ],
  [
    "operator",
    "644",
    "誤り",
    ">chmod 600 lab/private.txt",
    "-rw-------",
    "変更履歴と実際の設定",
  ],
  ["4", "2", "203.0.113.9", "8080", "10:12", "誤り", "#alert.txt"],
  [
    "41",
    "map.csv",
    "aoi",
    "yui",
    "17:04",
    "READ|MODIFY|BACKUP",
    ">cp lab/map.csv evidence.csv",
    "27",
    "#receipt.txt",
  ],
  [
    "mei",
    "portal.conf",
    "03:04",
    "503",
    "portal",
    "shop|mail",
    ">cp lab/audit.log incident.log",
    "記録を保全|設定を復元|動作を検証",
    "200",
    "変更レビュー|監視通知",
    "#.closure",
  ],
];
p.on("pageerror", (e) => errors.push(e.message));
p.on("console", (m) => {
  if (m.type() === "error") errors.push(m.text().slice(0, 200));
});
try {
  await p.goto(base + "/labs");
  await p.locator(".room-tile").first().waitFor();
  assert.equal(await p.locator(".room-tile").count(), 23);
  await snap("catalog");
  for (let room = 1; room <= 10; room++) {
    if (room === 1) await click("ルームを開く");
    else await p.goto(base + "/labs?room=" + room);
    const first = p.locator("#task0");
    await first.waitFor();
    if (room === 1) {
      await snap("setup");
      await first.locator(".task-title").click();
      assert(!(await first.locator(".setup").isVisible()));
      await first.locator(".task-title").click();
    }
    await click("操作用マシンを起動");
    await p
      .locator(".rig")
      .first()
      .getByText("起動中", { exact: true })
      .waitFor();
    await click("ラボマシンを起動");
    await sync();
    await p.locator("#task1.current").waitFor();
    if (room === 1) {
      await snap("connected");
      await click("+30分延長");
      await p.waitForFunction(() =>
        document.querySelector(".timer").innerText.match(/^(59|60):/),
      );
      await p.reload();
      await sync();
      assert.match(await p.locator(".timer").innerText(), /^(59|60):/);
      await click("停止", p.locator(".rig").last());
      await p
        .locator(".rig")
        .last()
        .getByText("停止中", { exact: true })
        .waitFor();
      await click("ラボマシンを起動");
      await sync();
      await click("再起動", p.locator(".rig").first());
      await p.locator(".rig").first().getByText("再起動中").waitFor();
      await sync();
      await click("分割表示");
      await snap("split");
      await click("全画面");
      await p.locator(".training.fullscreen").waitFor();
      await click("ウィンドウ");
      await p.locator(".training.floating").waitFor();
      const [popup] = await Promise.all([
        p.waitForEvent("popup"),
        click("別タブ"),
      ]);
      await popup.locator(".training.fullscreen").waitFor();
      await popup.close();
      await click("教材");
    }
    for (let i = 1; i <= plans[room - 1].length; i++) {
      const root = p.locator("#task" + i + ".current");
      await root.waitFor();
      let value = plans[room - 1][i - 1];
      if (value.startsWith(">")) await term(value.slice(1));
      else if (value.startsWith("@")) {
        await click("分割表示");
        await p.locator(".desk nav button").nth(3).click();
        await p
          .locator(".win")
          .getByRole("button", { name: "portal.lab.test" })
          .first()
          .click();
        await p
          .getByText(/HTTP\/1.1 200 OK/)
          .first()
          .waitFor();
        if (room === 1) await snap("browser");
      } else {
        if (value.startsWith("#")) {
          await term("cat lab/" + value.slice(1));
          const rows = p.locator(".xterm-rows:visible").first();
          await rows
            .getByText(/LERVIA\{/)
            .first()
            .waitFor();
          value = (await rows.innerText()).match(/LERVIA\{\w+\}/)[0];
        }
        if (room === 1 && i === 2) {
          await root.locator("input").first().fill("wrong");
          await click("回答する", root);
          await root.getByRole("alert").waitFor();
          await click("ヒント", root);
          await root.getByText("Hint 1").waitFor();
          await p.waitForTimeout(550);
          await snap("question");
        }
        if (await root.locator(".answers").count()) {
          for (const part of value.split("|"))
            await root
              .locator(".answers")
              .getByText(part, { exact: true })
              .click();
        } else await root.locator("input").first().fill(value);
        await click("回答する", root);
      }
      await p.locator("#task" + i + ".solved").waitFor();
    }
    await p.getByText("ROOM COMPLETE").waitFor();
    console.log("cleared", room);
    if (room === 10) {
      await p.waitForTimeout(500);
      await click("教材");
      await p
        .locator(".lesson-scroll")
        .evaluate((el) => el.scrollTo({ top: 0, behavior: "instant" }));
      await snap("complete");
    }
  }
  const other = await b.newPage();
  await other.goto(base + "/labs?room=1");
  await other.locator("#task0.current").waitFor();
  await other.close();
  await p.goto(base + "/labs");
  await p.locator(".room-tile").first().waitFor();
  assert.equal(await p.getByText("結果を見る", { exact: true }).count(), 10);
  await click("ダッシュボード");
  await p.getByText("学習履歴", { exact: true }).first().click();
  await p.getByText("Virtual Cyber Lab", { exact: true }).first().waitFor();
  assert.equal(
    await p
      .locator("main article button")
      .filter({ hasText: /Task [0-9]+/ })
      .count(),
    80,
  );
  console.log("isolation, history and restore OK", errors);
  assert.equal(errors.length, 0);
} catch (e) {
  await snap("failure");
  console.log(errors);
  throw e;
} finally {
  await b.close();
}
