// Start next dev with NEXT_PUBLIC_SUPABASE_URL=https://signup-test.invalid and a dummy publishable key.
import { chromium } from "playwright";
import assert from "node:assert/strict";
const browser = await chromium.launch({ channel: "chrome" });
try {
  const page = await browser.newPage();
  const base = process.env.TEST_URL || "http://127.0.0.1:3814";
  page.setDefaultTimeout(15000);
  let signup, saved;
  await page.route("**/*", async (route) => {
    const req = route.request(),
      url = new URL(req.url());
    const send = (json) => route.fulfill({ json });
    if (url.pathname === "/api/v2") return send({ earned: 0 });
    if (url.pathname === "/api/labs") return send({ rooms: [], scores: {} });
    if (url.origin === base) return route.continue();
    if (url.hostname !== "signup-test.invalid") return route.abort();
    if (url.pathname === "/auth/v1/signup") {
      signup = req.postDataJSON();
      return send({
        access_token: "test",
        refresh_token: "refresh",
        token_type: "bearer",
        expires_in: 3600,
        user: {
          id: "test-member",
          email: signup.email,
          user_metadata: signup.data,
        },
      });
    }
    if (url.pathname === "/rest/v1/progress") {
      if (req.method() === "POST") saved = req.postDataJSON();
      return send(saved ? [saved] : []);
    }
    if (url.pathname === "/rest/v1/profiles") return send({ role: "student" });
    return send([]);
  });
  page.on("pageerror",e=>console.log(e.message));
  await page.goto(base, { timeout: 60000, waitUntil:"networkidle" });
  await page.getByRole("button", { name: "新規登録", exact: true }).click();
  const form = page.getByRole("dialog");
  const field = form.locator('[name="display_name"]');
  await field.fill("　 ");
  await form.locator('[name="email"]').fill("tester@example.invalid");
  await form.locator('[name="password"]').fill("test-only-123");
  await form.locator('[name="password_confirm"]').fill("test-only-123");
  await form.locator('[name="terms"]').check();
  const submit = form.getByRole("button", { name: "新規登録", exact: true });
  await submit.click();
  await form.getByText(/空白だけ/).waitFor();
  assert.equal(signup, undefined);
  await field.fill("　青空  ");
  await form.locator('[name="password_confirm"]').fill("mismatch-123");
  await submit.click();
  await form.getByText(/一致しません/).waitFor();
  assert.equal(signup, undefined);
  await form.locator('[name="password_confirm"]').fill("test-only-123");
  await submit.click();
  await page.locator("header").getByText("青空").waitFor();
  assert.equal(signup.data.display_name, "青空");
  await page.locator("header").getByText("青空").click();
  const synced = page.waitForResponse(
    (r) =>
      r.url().includes("/rest/v1/progress") &&
      r.request().method() === "POST" &&
      r.request().postDataJSON().data.name === "山田",
  );
  await page.getByLabel("表示名", { exact: true }).fill("山田");
  await synced;
  await page.reload();
  await page.locator("header").getByText("山田").waitFor();
  console.log("Signup, whitespace, profile changes and reload OK");
} finally {
  await browser.close();
}
