import { test, expect, type Page } from "@playwright/test";
async function login(p: Page) {
  await p.goto("/#/login");
  await p.locator("#email").fill("admin@fitzone.com");
  await p.locator("#password").fill("FitZone@123");
  await p.getByLabel("Remember me").check();
  await p.getByText("Sign in", { exact: true }).click();
  await expect(p.getByRole("heading", { name: "Dashboard" })).toBeVisible();
}
const data = (p: Page) =>
  p.evaluate(() => JSON.parse(localStorage.getItem("fitzone_data_v2")!));
test("submit mobile application and approve once", async ({ page: p }) => {
  await p.setViewportSize({ width: 375, height: 860 });
  await p.goto("/#/plans");
  await p.locator(".prices a").first().click();
  await p.getByText("Submit application").click();
  expect((await data(p)).subscriptionRequests.length).toBe(5);
  await p.getByLabel("Full name").fill("Amina Test");
  await p.getByLabel("Phone number").fill("03001234567");
  await p.getByLabel("Personal training").selectOption("yes");
  await p.getByLabel("Preferred trainer").selectOption({ index: 1 });
  await expect(p.locator(".bill")).toContainText("PKR 10,000");
  await p.getByLabel("I accept").check();
  expect(await p.evaluate(() => document.documentElement.scrollWidth)).toBe(
    375,
  );
  await p.getByText("Submit application").click();
  await expect(p.getByText("Application received")).toBeVisible();
  await p.reload();
  expect((await data(p)).subscriptionRequests.at(-1).status).toBe("pending");
  await p.setViewportSize({ width: 1366, height: 900 });
  await login(p);
  await p.goto("/#/admin/requests");
  await p.getByLabel("Search requests").fill("Amina Test");
  await p.getByText("View request").click();
  await p.getByLabel("I verified").check();
  await p.getByText("Approve application").click();
  await p.getByText("View member profile").click();
  await expect(p.getByText("Awaiting payment")).toBeVisible();
  await p.reload();
  await expect(p.getByText("MEM-0026", { exact: true })).toBeVisible();
  expect((await data(p)).invoices.length).toBe(36);
});
test("reject and cancel requests", async ({ page: p }) => {
  await login(p);
  await p.goto("/#/admin/requests");
  await p.getByText("View request").first().click();
  await p.getByRole("button", { name: "Reject", exact: true }).click();
  await p.getByLabel("Rejection reason").fill("Incomplete details");
  await p.getByText("Reject application").click();
  await expect(p.getByText("Incomplete details")).toBeVisible();
  await p.getByText("All requests", { exact: false }).click();
  await p.getByText("View request").first().click();
  await p.getByRole("button", { name: "Cancel", exact: true }).click();
  await p.getByLabel("Confirm cancellation").check();
  await p.getByText("Cancel application").click();
  await expect(
    p.getByRole("heading", { name: "Cancelled", exact: true }),
  ).toBeVisible();
});
test("directory, upload, edit, archive and restore", async ({ page: p }) => {
  await login(p);
  await p.goto("/#/admin/members");
  await p.getByLabel("Next page").click();
  await expect(p.getByText("2 / 3")).toBeVisible();
  await p.getByLabel("Rows per page").selectOption("25");
  await expect(p.locator("tbody tr")).toHaveCount(25);
  await p.getByLabel("Sort by").selectOption("Name");
  await p.getByLabel("Plan", { exact: true }).selectOption("Monthly");
  await expect(p.locator("tbody tr").first()).toContainText("Monthly");
  await p.getByLabel("Search members").fill("nothing here");
  await expect(p.getByText(/No matching members/)).toBeVisible();
  await p.getByText("Add member").click();
  await p.getByLabel("Full name").fill("New Person");
  await p.getByLabel("Phone number").fill("03000000000");
  await expect(p.getByText(/Duplicate phone/)).toBeVisible();
  await p.getByLabel("Phone number").fill("03001234568");
  await p.getByLabel("Profile photo").setInputFiles("src/assets/gym3.jpg");
  await expect(p.getByAltText("Profile preview")).toBeVisible();
  await p.getByText("Register member").click();
  await p.getByText("Edit member").click();
  const img = await p
    .getByAltText("Profile preview")
    .evaluate((e: HTMLImageElement) => [
      e.naturalWidth,
      e.naturalHeight,
      e.src.length,
    ]);
  expect(img.slice(0, 2)).toEqual([300, 300]);
  expect(img[2]).toBeLessThan(67000);
  await p.getByLabel("Full name").fill("Edited Person");
  await p.getByText("Save changes").click();
  await expect(p.getByRole("heading", { name: "Edited Person" })).toBeVisible();
  p.on("dialog", (dialog) => dialog.accept());
  await p.getByText("Archive member").click();
  await expect(p.getByText("Restore member")).toBeVisible();
  await p.reload();
  await p.getByText("Restore member").click();
  await expect(p.getByText("Archive member")).toBeVisible();
  await p.setViewportSize({ width: 375, height: 860 });
  await p.goto("/#/admin/members");
  await p.getByLabel("Search members").fill("MEM-0026");
  await expect(p.locator("tbody tr")).toHaveCount(1);
  expect(await p.evaluate(() => document.documentElement.scrollWidth)).toBe(
    375,
  );
});
test("walk-in with training, discount and payment", async ({ page: p }) => {
  await login(p);
  await p.goto("/#/admin/members/new");
  await p.getByLabel("Full name").fill("Walk In");
  await p.getByLabel("Phone number").fill("03001234569");
  await p
    .getByLabel("Membership plan", { exact: true })
    .selectOption({ index: 1 });
  await p.getByLabel("Personal training").selectOption("yes");
  await p.getByLabel("Assign trainer").selectOption({ index: 1 });
  await p.getByLabel("Discount", { exact: true }).selectOption("fixed");
  await p.getByLabel("Discount (PKR)").fill("500");
  await p.getByLabel("Initial payment").fill("2500");
  await p.getByText("Register member").click();
  await expect(p.getByText("Partially paid")).toBeVisible();
  await expect(p.getByText("PKR 7,000")).toBeVisible();
  await p.locator(".tabs").getByText("Trainer").click();
  await expect(p.getByText(/Current/)).toBeVisible();
});
