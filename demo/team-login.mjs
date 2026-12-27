import assert from "node:assert/strict";
import { chromium } from "playwright-core";
import { teamPhone } from "../Client/src/lib/teamPhone.ts";

assert.equal(teamPhone("0712345678"), "+254712345678");
assert.equal(teamPhone("0112 345 678"), "+254112345678");
assert.equal(teamPhone("+44 (7700) 900-123"), "+447700900123");
assert.equal(teamPhone("07123"), null);
const base = "http://127.0.0.1:5199";
const browser = await chromium.launch({ channel: "chrome", headless: true });
try {
  const page = await browser.newPage();
  page.setDefaultTimeout(10000);
  await page.route("**/*", r => new URL(r.request().url()).origin === base ? r.continue() : r.abort());
  await page.goto(base + "/business/login");
  await page.getByText("Sign in to Team Portal").click();
  await page.getByText("Forgot password?").click();
  await page.route("**/auth/v1/recover*", r => r.fulfill({ json: {} }));
  await page.fill("input[type=email]", "barber@bookify-studio.test");
  const recovery = page.waitForRequest("**/auth/v1/recover*");
  await page.click("button[type=submit]");
  assert.equal(new URL((await recovery).url()).searchParams.get("redirect_to"), base + "/reset-password?from=team");
  await page.goto(base + "/team/login");
  const submit = async identifier => {
    await page.getByLabel("Email address or phone number").fill(identifier);
    await page.fill("#team-password", "DemoOnly!42");
    await page.click("button[type=submit]");
  };
  await submit("client@urban-cuts.test");
  await page.getByText(/No active staff access/).waitFor();
  await page.getByLabel("Remember me").check();
  await submit("0712 345 678");
  await page.getByText("Choose a business").waitFor();
  await page.getByRole("button", { name: /Bookify Studio/ }).waitFor();
  await page.getByRole("button", { name: /Urban Cuts/ }).click();
  const studio = page.locator("aside").getByText("Urban Cuts", { exact: true });
  await studio.waitFor();
  assert(await page.evaluate(() => Object.keys(localStorage).some(k => k.endsWith("-auth-token"))));
  await page.goto(base + "/team/login");
  await studio.waitFor();
  await page.getByRole("button", { name: "Sign out", exact: true }).click();
  await page.waitForURL("**/team/login");
  assert(await page.evaluate(() => ![...Object.keys(sessionStorage), ...Object.keys(localStorage)]
    .some(k => k === "businessId" || k.endsWith("-auth-token"))));
  console.log("PASS team recovery request, customer denial, phone login, multiple assignments, session resume and logout");
} finally {
  await browser.close();
}
