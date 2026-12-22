import { test, expect } from "@playwright/test";
for (const width of [360, 768, 1024, 1440])
  test("public " + width, async ({ page: p }) => {
    await p.setViewportSize({ width, height: 820 });
    await p.goto("/");
    await expect(p.locator(".prices article")).toHaveCount(4);
    await p.evaluate(() => document.fonts.ready);
    if (width === 360 || width === 1440)
      await p.screenshot({ path: "test-results/home" + width + ".png" });
    for (const label of [
      "About",
      "Membership Plans",
      "Trainers",
      "Contact",
      "Home",
    ]) {
      if (width <= 940) await p.getByLabel("Navigation menu").click();
      await p.locator("nav").getByText(label, { exact: true }).click();
      await expect(p.locator("nav .active")).toHaveText(label);
      expect(await p.evaluate(() => document.documentElement.scrollWidth)).toBe(
        width,
      );
    }
    await p.locator(".prices a").nth(1).click();
    await expect(
      p.getByRole("heading", { name: "Quarterly membership" }),
    ).toBeVisible();
    await expect(p.getByText(/Optional training for/)).toContainText(
      "PKR 9,000",
    );
    await p.getByText("Administrator login").click();
    await expect(p.locator("#email")).toBeVisible();
  });
test("edit, persist, disable and keep snapshots", async ({ page: p }) => {
  await p.goto("/#/login");
  await p.locator("#email").fill("admin@fitzone.com");
  await p.locator("#password").fill("FitZone@123");
  await p.getByText("Sign in", { exact: true }).click();
  await p
    .getByRole("link", { name: "Membership plans", exact: true })
    .first()
    .click();
  const read = () =>
    p.evaluate(() => JSON.parse(localStorage.getItem("fitzone_data_v2")!));
  const before = await read();
  const monthly = p.getByRole("form", { name: "Monthly" });
  await monthly.getByLabel("Price (PKR)").fill("6000");
  await monthly.getByLabel("Available").uncheck();
  await monthly.getByRole("button").click();
  await p.getByText("Configure fees", { exact: false }).click();
  await p.getByLabel("Monthly training rate").fill("3333.50");
  await p.getByText("Save fees").click();
  await p.goto("/#/plans");
  await p.reload();
  await expect(p.locator(".prices article").first()).toContainText("PKR 6,000");
  await expect(p.locator(".prices article").nth(1)).toContainText(
    "Save PKR 4,500",
  );
  await expect(p.getByText(/Optional personal training costs/)).toContainText(
    "3,333.50",
  );
  await expect(p.locator(".prices a")).toHaveCount(3);
  await p.goto("/#/subscribe/" + before.plans[0].id);
  await expect(p.getByText("Membership unavailable")).toBeVisible();
  expect((await read()).subscriptions).toEqual(before.subscriptions);
});
test("visibility and settings", async ({ page: p }) => {
  await p.goto("/");
  await p.evaluate(() => {
    const k = "fitzone_data_v2",
      d = JSON.parse(localStorage.getItem(k)!);
    d.trainers[0].status = "inactive";
    d.trainers[1].publicVisible = false;
    d.trainers[2].notes = "secret";
    d.settings.phone = "03001234567";
    localStorage.setItem(k, JSON.stringify(d));
  });
  await p.reload();
  await expect(p.locator(".team article")).toHaveCount(3);
  await expect(p.locator("body")).not.toContainText(
    /Amna Noor|Saad Ali|secret|03000000042|5000000/,
  );
  await expect(p.locator(".channels")).toContainText("03001234567");
});
test("waiver requires a reason and preserves payments", async ({ page: p }) => {
  await p.goto("/#/login");
  await p.locator("#email").fill("admin@fitzone.com");
  await p.locator("#password").fill("FitZone@123");
  await p.getByLabel('Remember me').check();
  await p.getByText("Sign in", { exact: true }).click();
  await p.getByRole("link", { name: "Settings", exact: true }).click();
  const select = p.getByLabel("Member and balance");
  await select.selectOption({ index: 1 });
  const id = await select.inputValue();
  const read = () =>
    p.evaluate(() => JSON.parse(localStorage.getItem("fitzone_data_v2")!));
  const before = await read();
  await p.getByLabel("Confirm permanent waiver").check();
  await p.getByLabel("Waiver reason").fill("   ");
  await p.getByRole("button", { name: "Waive outstanding admission" }).click();
  await expect(p.getByText("Enter a waiver reason.")).toBeVisible();
  await p.getByLabel("Waiver reason").fill("Opening offer");
  await p.getByRole("button", { name: "Waive outstanding admission" }).click();
  await expect(select.locator('option[value="' + id + '"]')).toHaveCount(0);
  await p.reload();
  await expect(select).toBeVisible();
  const after = await read();
  expect(after.payments).toEqual(before.payments);
  expect(
    after.admissionObligations.find(
      (a: { memberId: string }) => a.memberId === id,
    ).waivedAmount,
  ).toBe(100000);
});

