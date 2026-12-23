import { test, expect } from "@playwright/test";
test.beforeEach(async ({ page: p }) => {
  await p.goto("/#/login");
  await p.locator("#email").fill("admin@fitzone.com");
  await p.locator("#password").fill("FitZone@123");
  await p.getByLabel("Remember me").check();
  await p.getByText("Sign in", { exact: true }).click();
  await expect(p.getByRole("heading", { name: "Dashboard" })).toBeVisible();
});
test("trainer profile, compressed photo, editing and public visibility", async ({
  page: p,
}) => {
  await p.goto("/#/admin/trainers");
  await p.getByText("Add trainer").click();
  await p.getByLabel("Full name").fill("Phase Five");
  await p.getByLabel("Phone number").fill("03001234569");
  await p.getByLabel("Monthly salary").fill("60000");
  await p.getByLabel("Maximum members").fill("1");
  await p.getByLabel("cardio").check();
  await p.getByLabel("Show active profile").check();
  await p.getByLabel("Administrative notes").fill("Private training note");
  await p.getByLabel("Profile photo").setInputFiles("src/assets/gym1.jpg");
  await expect(p.getByAltText("Trainer preview")).toBeVisible();
  await p.getByText("Save trainer").click();
  await expect(p.getByText(/TRN-0006/)).toBeVisible();
  await p.reload();
  const url = p.url();
  await expect(p.getByAltText("Phase Five")).toBeVisible();
  expect(
    await p
      .getByAltText("Phase Five")
      .evaluate((i: HTMLImageElement) => i.naturalWidth),
  ).toBe(300);
  await p.goto("/#/trainers");
  await expect(p.getByText("Phase Five")).toBeVisible();
  await expect(p.locator("body")).not.toContainText("Private training note");
  await p.goto(url);
  await p.getByText("Edit trainer").click();
  await p.locator("[name=status]").selectOption("archived");
  await p.getByLabel("Full name").fill("Archived Coach");
  await p.getByText("Save trainer").click();
  await expect(
    p.getByRole("heading", { name: "Archived Coach" }),
  ).toBeVisible();
  await p.goto("/#/trainers");
  await expect(p.locator(".team")).not.toContainText("Archived Coach");
});
test("assignment activates paid membership and retains history", async ({
  page: p,
}) => {
  await p.goto("/#/admin/members/new");
  await p.getByLabel("Full name").fill("Coach Test");
  await p.getByLabel("Phone number").fill("03001234569");
  await p
    .getByLabel("Membership plan", { exact: true })
    .selectOption({ index: 1 });
  await p.getByLabel("Personal training").selectOption("yes");
  await p.getByLabel("Initial payment").fill("10000");
  await p.getByText("Register member").click();
  await expect(p.getByText("Awaiting trainer")).toBeVisible();
  await p.locator(".tabs").getByText("Trainer").click();
  await p
    .getByLabel("Trainer assignment", { exact: true })
    .selectOption({ index: 1 });
  await p.getByRole("button", { name: "Assign trainer", exact: true }).click();
  await expect(p.getByText("Active", { exact: true })).toBeVisible();
  await p
    .getByLabel("Trainer assignment", { exact: true })
    .selectOption({ index: 1 });
  await p.getByText("Reassign trainer").click();
  await expect(p.getByText(/Reassigned/)).toBeVisible();
  p.on("dialog", (d) => d.accept());
  await p.getByText("Remove assignment").click();
  await expect(p.getByText(/Replacement required/)).toBeVisible();
  await p.reload();
  await expect(p.getByText("Active", { exact: true })).toBeVisible();
  await p.locator(".tabs").getByText("Trainer").click();
  await expect(p.getByText(/Removed by administrator/)).toBeVisible();
});
test("monthly salary, partial and full payments, void and persistence", async ({
  page: p,
}) => {
  await p.setViewportSize({ width: 390, height: 844 });
  await p.goto("/#/admin/salaries");
  await p.getByLabel("Salary month").fill("2030-02");
  await p.getByLabel("Select trainer").selectOption({ index: 1 });
  await p.getByLabel("Base salary").fill("40000");
  await p.getByLabel("Bonus").fill("3000");
  await p.getByLabel("Deduction").fill("1000");
  await p.getByRole("button", { name: "Generate salary" }).click();
  await p.getByLabel("Amount (PKR)").fill("20000");
  const pay = p.getByRole("button", { name: "Record salary payment" });
  await pay.click();
  await expect(p.getByLabel("Amount (PKR)")).toHaveValue("22000");
  await pay.click();
  await expect(p.getByText("2030-02 · Paid")).toBeVisible();
  await p.locator(".members summary").first().click();
  const open = p.locator("details[open]");
  await open.getByLabel("Void reason").fill("Correction");
  await open.getByLabel("Confirm salary").check();
  await open.getByText("Void salary payment").click();
  await expect(p.getByText("2030-02 · Partial")).toBeVisible();
  expect(await p.evaluate(() => document.documentElement.scrollWidth)).toBe(
    390,
  );
  await p.reload();
  await p.getByLabel("Salary month").fill("2030-02");
  await p.getByText("View salary").click();
  await expect(p.getByLabel("Amount (PKR)")).toHaveValue("22000");
  await expect(
    p.locator(".members summary").filter({ hasText: "VOID" }),
  ).toHaveCount(1);
});
