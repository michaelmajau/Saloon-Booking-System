import assert from "node:assert/strict";
import { salons } from "./seed.mjs";
const origin = "http://127.0.0.1:5199";
const day = (n) => new Date(Date.now() + 10800000 + n * 86400000).toISOString().slice(0, 10);
async function call(path, token, business, method = "GET", data, status = 200, extra = {}) {
  const r = await fetch(origin + path, {
    method,
    redirect: "error",
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: "Bearer " + token } : {}),
      ...(business ? { "X-Business-Id": business } : {}),
      ...extra,
    },
    body: JSON.stringify(data),
  });
  const response = await r.text();
  assert.equal(r.status, status, method + " " + path + " returned " + r.status + " expected " + status);
  return status >= 400 || !response ? null : JSON.parse(response);
}
async function login(slug, role) {
  return (
    await call("/auth/v1/token?grant_type=password", null, null, "POST", {
      email: role + "@" + slug + ".test",
      password: "DemoOnly!42",
    })
  ).access_token;
}
import { chromium } from "playwright-core";
import { mkdirSync } from "node:fs";
process.chdir(import.meta.dirname);
mkdirSync("staff-screenshots", { recursive: true });
const browser = await chromium.launch({ channel: "chrome", headless: true });
try {
  for (const [i, [name, slug, tag, , names]] of salons.entries()) {
    const role = i ? "stylist" : "barber";
    const token = await login(slug, role);
    const owner = await login(slug, "owner");
    const id = (await call("/api/businesses/me", token)).memberships[0].business_id;
    const other = salons[1 - i][1];
    const foreign = (await call("/api/businesses/me", await login(other, "owner"))).memberships[0]
      .business_id;
    for (const path of ["visits", "portal", "profile", "breaks?history=yes", "schedule"])
      await call("/api/staff/" + path, token, foreign, "GET", undefined, 403);
    await call("/api/staff/notifications", token, foreign, "PATCH", { all: true }, 403);
    await call("/api/admin/appointments", token, id, "GET", undefined, 403);
    await call("/rest/v1/staff_visits", token, null, "GET", undefined, 403);
    await call("/rest/v1/staff_notices", token, null, "GET", undefined, 403);
    const bookings = async () =>
      (await call("/api/admin/appointments?date=" + day(1), owner, id)).appointments;
    const { visits } = await call("/api/staff/visits", token, id);
    const visit = visits.find((v) => v.appointment_date === day(1));
    const mine = (await bookings()).find((b) => b.appointment_id === visit.appointment_id);
    const permission = async (showTips) =>
      call("/api/admin/staff/" + mine.staff_id, owner, id, "PATCH", { showTips });
    const announce = "/api/admin/staff/" + mine.staff_id + "/announcements";
    const message = { title: "Team announcement", detail: "Check this week’s schedule." };
    await call(announce, token, id, "POST", message, 403);
    await call(announce, owner, id, "POST", message, 201);
    assert((await call("/api/staff/portal", token, id)).notices.some((n) => n.title === message.title));
    await permission(false);
    assert((await call("/api/staff/visits", token, id)).visits.every((v) => !("tip_amount" in v)));
    assert.equal((await call("/api/staff/portal", token, id)).showTips, false);
    await call("/api/admin/staff/" + mine.staff_id, token, id, "PATCH", { showTips: true }, 403);
    if (!i) {
      await permission(true);
      assert((await call("/api/staff/visits", token, id)).visits.every((v) => "tip_amount" in v));
    }
    assert.equal(visit.full_name, names[3 + i] + " " + tag);
    assert(visits.every((v) => !("email" in v) && !("phone" in v) && v.full_name === visit.full_name));
    const someoneElse = (await bookings()).find((b) => b.appointment_id !== visit.appointment_id);
    await call(
      "/api/staff/appointments/" + someoneElse.appointment_id,
      token,
      id,
      "PATCH",
      { status: "confirmed" },
      404,
    );
    const page = await browser.newPage({ viewport: { width: 1440, height: 960 } });
    page.setDefaultTimeout(10000);
    page.on("pageerror", (e) => console.error(e.message));
    await page.route("**/*", (r) =>
      new URL(r.request().url()).origin === origin ? r.continue() : r.abort(),
    );
    const shot = async (key) => {
      await page.evaluate(async () => {
        await document.fonts.ready;
        await Promise.all(
          document
            .getAnimations()
            .filter((a) => a.effect.getTiming().iterations === 1)
            .map((a) => a.finished.catch(() => {})),
        );
      });
      assert(
        await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
        key + " overflow",
      );
      await page.screenshot({
        path: "staff-screenshots/" + key + ".png",
        fullPage: !key.startsWith("mobile-"),
      });
    };
    const button = (name) => page.getByRole("button", { name, exact: true });
    await page.goto(origin + "/business/login");
    await page.getByRole("link", {name: "Team Portal", exact: true}).click();
    const username = page.getByLabel("Email address or phone number");
    await username.waitFor();
    if (!i) await shot("login");
    await username.fill(role + "@" + slug + ".test");
    await page.locator("input[type=password]").fill("DemoOnly!42");
    await button("Sign in").click();
    await page.waitForURL("**/staff/dashboard");
    await page.locator(".staff-portal main h1").waitFor();
    await page.locator("aside").getByText(name, { exact: true }).waitFor();
    const paths = [
      "dashboard",
      "appointments",
      "calendar",
      "customers",
      "services",
      "availability",
      "earnings",
      "performance",
      "notifications",
      "profile",
      "help",
    ];
    for (const path of paths) {
      await page.goto(origin + "/staff/" + path);
      await page.locator(".staff-portal main h1").waitFor();
      if (path === "calendar") {
        await button("Day").click();
        await page.getByLabel("Calendar date").fill(day(1));
        await page
          .getByRole("button", { name: new RegExp(visit.full_name) })
          .first()
          .waitFor();
        await button("Month").click();
        await button("Week").click();
      }
      if (path === "services") await page.getByText(tag + " Fade", { exact: true }).waitFor();
      if (path === "availability")
        await page
          .getByText((i ? "10" : "09") + ":00 – 18:00", { exact: true })
          .first()
          .waitFor();
      if (path === "customers")
        assert(!(await page.locator("body").innerText()).includes(names[4 - i] + " " + tag));
      if (!i) await shot(path);
      if (path === "notifications") {
        if (await button("Mark all as read").isEnabled()) {
          await button("Mark all as read").click();
          await page.locator("button:disabled").filter({ hasText: "Mark all as read" }).waitFor();
        }
      }
      if (path === "profile") {
        await page.getByLabel("Professional bio").fill("Updated profile " + slug);
        await button("Save changes").click();
        await page.getByText("Changes saved.").waitFor();
        await page.reload();
        assert.equal(await page.getByLabel("Professional bio").inputValue(), "Updated profile " + slug);
      }
      if (i) {
        await page.setViewportSize({ width: 390, height: 844 });
        await shot("mobile-" + path);
        await page.setViewportSize({ width: 1440, height: 960 });
      }
    }
    const { break: pause } = await call(
      "/api/staff/breaks",
      token,
      id,
      "POST",
      { breakDate: day(1), startTime: "14:00", endTime: "14:15", note: "Pause" },
      201,
    );
    assert(
      (await call("/api/staff/breaks?history=yes", token, id)).breaks.some(
        (b) => b.break_id === pause.break_id,
      ),
    );
    await call("/api/staff/breaks/" + pause.break_id, token, id, "DELETE");
    await page.goto(origin + "/staff/barber");
    await page.waitForURL("**/staff/dashboard");
    await button("My Appointments").click();
    await page.getByLabel("Appointment date").fill(day(1));
    await button("View").first().click();
    await page.getByRole("dialog").waitFor();
    if (!i) await shot("appointment-drawer");
    if (visit.status === "pending") await button("Confirm appointment").click();
    if (["confirmed", "pending"].includes(visit.status)) await button("Mark as arrived").click();
    if (visit.status !== "completed") await button("Complete appointment").click();
    await page.getByRole("dialog").getByText("Completed", { exact: true }).first().waitFor();
    assert.equal(
      (await bookings()).find((b) => b.appointment_id === visit.appointment_id).status,
      "completed",
    );
    await button("Close dialog").click();
    await button("Sign out").click();
    await page.waitForURL("**/team/login");
    assert.equal(await page.evaluate(() => sessionStorage.getItem("businessId")), null);
    await page.goto(origin + "/staff/dashboard");
    await page.getByText("Your session or business access is unavailable.").waitFor();
    await page.close();
    const toggle = (isActive) => call("/api/admin/staff/" + mine.staff_id, owner, id, "PATCH", { isActive });
    await toggle(false);
    await call("/api/staff/portal", token, id, "GET", undefined, 403);
    await toggle(true);
    console.log(
      "PASS all staff routes, tenant and employee isolation, profile, inbox, calendar, admin readback and logout",
      slug,
    );
  }
} finally {
  await browser.close();
}
