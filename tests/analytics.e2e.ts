import { test, expect } from "@playwright/test";
test.beforeEach(async ({ page: p }) => {
  await p.goto("/#/login");
  await p.locator("#email").fill("admin@fitzone.com");
  await p.locator("#password").fill("FitZone@123");
  await p.getByLabel("Remember me").check();
  await p.getByText("Sign in", { exact: true }).click();
  await expect(p.getByRole("heading", { name: "Dashboard" })).toBeVisible();
});
test("dashboard, reports and filtered export", async ({ page: p }) => {
  await expect(p.locator(".recharts-surface").first()).toBeVisible();
  await p.screenshot({ path: "test-results/dashboard.png" });
  await p.goto("/#/admin/reports");
  await p.getByLabel("Plan", { exact: true }).selectOption("Monthly");
  await p.getByRole("searchbox").fill("MEM-0001");
  const count = await p.locator("tbody tr").count();
  expect(count).toBeGreaterThan(0);
  const download = p.waitForEvent("download");
  await p.getByText("Export CSV").click();
  const stream = await (await download).createReadStream();
  let body = "";
  for await (const part of stream) body += part.toString();
  expect(body.trim().split("\r\n")).toHaveLength(count + 1);
  expect(body).not.toContain("MEM-0002");
  await p.setViewportSize({ width: 375, height: 820 });
  for (let i = 0; i < 13; i++) {
    await p.getByLabel("Report", { exact: true }).selectOption({ index: i });
    expect(await p.evaluate(() => document.documentElement.scrollWidth)).toBe(
      375,
    );
  }
});
test("print sizes and snapshot values", async ({ page: p }) => {
  const data = await p.evaluate(() => {
    const d = JSON.parse(localStorage.getItem("fitzone_data_v2")!);
    const pay = d.payments[0];
    d.settings.gymName = "Updated Gym";
    d.members[0].fullName = "Updated Name";
    pay.voidedAt = new Date().toISOString();
    pay.voidReason = "Correction";
    localStorage.setItem("fitzone_data_v2", JSON.stringify(d));
    return {
      id: pay.id,
      receipt: pay.receiptSnapshot,
      member: d.members[20].id,
    };
  });
  await p.goto("/#/admin/payments/" + data.id + "/receipt");
  await p.reload();
  await expect(p.locator(".paper")).toContainText(data.receipt.memberName);
  await expect(p.locator(".paper")).toContainText(data.receipt.gymName);
  await expect(p.locator(".paper")).toContainText("VOID");
  for (const card of [false, true]) {
    if (card) {
      await p.goto("/#/admin/members/" + data.member + "/card");
      await expect(p.locator(".idprint")).toContainText("NOT ACTIVE");
    }
    await p.emulateMedia({ media: "print" });
    await expect(p.locator("aside")).toBeHidden();
    await expect(p.locator(".printtools")).toBeHidden();
    await p
      .locator(card ? ".idprint" : ".paper")
      .screenshot({
        path: "test-results/" + (card ? "card" : "receipt") + ".png",
      });
    const pdf = await p.pdf({
      preferCSSPageSize: true,
      printBackground: true,
      path: "test-results/" + (card ? "card" : "receipt") + ".pdf",
    });
    const raw = pdf.toString("latin1");
    expect(raw.match(/\/Type\s*\/Page\b/g)).toHaveLength(1);
    const box = raw.match(/\/MediaBox\s*\[0 0 ([\d.]+) ([\d.]+)/)!;
    expect(
      Math.abs((Number(box[1]) * 25.4) / 72 - (card ? 85.6 : 210)),
    ).toBeLessThan(0.6);
    expect(
      Math.abs((Number(box[2]) * 25.4) / 72 - (card ? 53.98 : 297)),
    ).toBeLessThan(0.6);
  }
});
test("notifications and editable manual message", async ({ page: p }) => {
  await p.goto("/#/admin/notifications");
  await p.getByText("Mark all as read").click();
  await p.getByText("Mark unread", { exact: true }).first().click();
  await p.reload();
  await expect(p.getByLabel("Notifications, 1 unread")).toBeVisible();
  await p.getByText("Resolve", { exact: true }).first().click();
  await p.goto("/#/admin/dues");
  await p.getByRole("button", { name: "WhatsApp" }).first().click();
  await p.getByLabel("Message preview").fill("Test & check");
  await expect(p.getByText("Open WhatsApp")).toHaveAttribute(
    "href",
    /^https:\/\/wa.me\/\d+\?text=Test%20%26%20check$/,
  );
});
