import { test, expect } from "@playwright/test";
test("manual payment through cancellation", async ({ page: p }) => {
  await p.goto("/#/login");
  await p.locator("#email").fill("admin@fitzone.com");
  await p.locator("#password").fill("FitZone@123");
  await p.getByLabel("Remember me").check();
  await p.getByText("Sign in", { exact: true }).click();
  await expect(p.getByRole("heading", { name: "Dashboard" })).toBeVisible();
  await p.goto("/#/admin/members/new");
  await p.getByLabel("Full name").fill("Ledger Test");
  await p.getByLabel("Phone number").fill("03001234569");
  await p
    .getByLabel("Membership plan", { exact: true })
    .selectOption({ index: 1 });
  await p.getByText("Register member").click();
  await expect(p.getByText("Awaiting payment")).toBeVisible();
  await p.goto("/#/admin/dues");
  await p.getByLabel("Search records").fill("Ledger Test");
  await p.getByText("View invoice").click();
  const button = p.getByRole("button", { name: "Record payment" });
  await p.getByLabel("Amount (PKR)").fill("1000");
  await p.getByLabel("Payment method").selectOption("jazzcash");
  await p.getByLabel("Transaction reference").fill("TX-1");
  await button.click();
  await expect(p.getByText("Partially paid")).toBeVisible();
  await expect(p.locator(".badge")).toHaveText("Awaiting payment");
  await button.click();
  await expect(p.locator(".badge")).toHaveText("Active");
  await p.reload();
  await p.locator("summary").filter({ hasText: "JazzCash" }).click();
  await p
    .locator("details[open]")
    .getByLabel("Void reason")
    .fill("Wrong payment");
  await p.locator("details[open]").getByLabel("Confirm reversal").check();
  await p.locator("details[open]").getByText("Void payment").click();
  await expect(p.locator(".badge")).toHaveText("Awaiting payment");
  await button.click();
  await expect(p.locator(".badge")).toHaveText("Active");
  await p.getByText("Create renewal").click();
  await expect(p.getByText("Create renewal")).toHaveCount(0);
  await p.goto("/#/admin/renewals");
  await p.getByText("Scheduled", { exact: true }).click();
  await p.getByLabel("Search records").fill("Ledger Test");
  await p.getByText("View invoice").click();
  await expect(p.getByLabel("Amount (PKR)")).toHaveValue("5000");
  await p.getByText("Cancel membership ▾").click();
  await p.getByLabel("Cancellation reason").fill("Change of plans");
  await p.getByLabel("End access").check();
  await p.getByText("Confirm cancellation").click();
  await expect(p.locator(".badge")).toHaveText("Cancelled");
  await p.goto("/#/admin/payments");
  await p.getByText("History", { exact: true }).click();
  await p.getByLabel("Search records").fill("TX-1");
  await expect(p.locator(".members summary")).toContainText("VOID");
});
