import { test, expect, type Page } from "@playwright/test";
const data = (p: Page) =>
  p.evaluate(() => JSON.parse(localStorage.getItem("fitzone_data_v2")!));
test.beforeEach(async ({ page: p }) => {
  await p.goto("/#/login");
  await p.locator("#email").fill("admin@fitzone.com");
  await p.locator("#password").fill("FitZone@123");
  await p.getByLabel("Remember me").check();
  await p.getByText("Sign in", { exact: true }).click();
  await expect(p.getByRole("heading", { name: "Dashboard" })).toBeVisible();
});
test("general, contact, hours, logo, navigation guard and public integration", async ({
  page: p,
}) => {
  await p.goto("/#/admin/settings");
  const name = p.getByLabel("Gym name");
  await name.fill("Discard me");
  p.once("dialog", (d) => d.dismiss());
  await p.getByRole("link", { name: "Members", exact: true }).click();
  await expect(name).toHaveValue("Discard me");
  await p.getByText("Discard changes").click();
  await expect(name).toHaveValue("FitZone Fitness");
  await name.fill("Peak Club");
  await p.getByLabel("Gym logo").setInputFiles("src/assets/gym1.jpg");
  await expect(p.getByAltText("Logo preview")).toBeVisible();
  await p.getByLabel("Tagline").fill("Start. Today.");
  await p.getByLabel("Gym description").fill("Fictional gym description");
  await p.getByText("Save general settings").click();
  await expect(p.locator("aside .brand")).toContainText("Peak Club");
  await p.getByLabel("Gym phone").fill("12");
  await p.getByText("Save contact information").click();
  await expect(p.getByText(/Enter a phone number/)).toBeVisible();
  await p.getByLabel("Gym phone").fill("03001112222");
  await p.getByLabel("WhatsApp number").fill("03001112223");
  await p.getByLabel("Email address").fill("test@example.com");
  await p.getByLabel("Gym address").fill("Demo street");
  await p.getByText("Save contact information").click();
  await p.getByLabel("Opening time").fill("08:00");
  await p.getByLabel("Closing time").fill("07:00");
  await p.getByText("Save opening hours").click();
  await expect(p.getByText(/Closing time must/)).toBeVisible();
  await p.getByLabel("Closing time").fill("20:00");
  await p.getByText("Save opening hours").click();
  await p.reload();
  await expect(name).toHaveValue("Peak Club");
  expect((await data(p)).settings.logo.length).toBeLessThan(12500);
  await p.goto("/#/contact");
  await expect(p.locator(".channels")).toContainText("03001112222");
  await expect(p.locator(".channels a").last()).toHaveAttribute(
    "href",
    "https://wa.me/923001112223",
  );
  await expect(p.locator("main")).toContainText("08:00 – 20:00");
  await expect(p.locator("main")).toContainText("Demo street");
  await p.goto("/#/about");
  await expect(p.locator("main")).toContainText("Fictional gym description");
});
test("reminders, fees, public content, receipt footer and disabled application", async ({
  page: p,
}) => {
  await p.setViewportSize({ width: 375, height: 830 });
  await p.goto("/#/admin/settings");
  await expect(p.getByLabel("Gym name")).toBeVisible();
  expect(await p.evaluate(() => document.documentElement.scrollWidth)).toBe(
    375,
  );
  const before = await data(p);
  await p.getByLabel("Enable admission fee").uncheck();
  await p.getByLabel("Enable personal training").uncheck();
  await p.getByText("Save fees").click();
  await p.getByLabel("Days before expiry").fill("1");
  await p.getByLabel("Days between backup").fill("0");
  await p.getByText("Save notifications").click();
  await p.getByLabel("Receipt footer").fill("Welcome back");
  await p.getByText("Save receipt settings").click();
  await p.getByLabel("Accept public").uncheck();
  await p.getByLabel("Gym facilities").fill("New facilities");
  await p.getByLabel("Gym benefits").fill("New benefit");
  await p.getByLabel("Question 1", { exact: true }).fill("New question?");
  await p.getByLabel("Answer 1", { exact: true }).fill("New answer");
  await p.getByText("Save public website").click();
  await p.reload();
  await expect(p.getByLabel("Receipt footer")).toHaveValue("Welcome back");
  const after = await data(p);
  expect(after.settings).toMatchObject({
    expiryReminderDays: 1,
    backupReminderDays: 0,
    admissionFeeEnabled: false,
    personalTrainingEnabled: false,
  });
  expect(
    after.notifications.some(
      (n: { type: string }) => n.type === "backup_reminder",
    ),
  ).toBe(true);
  expect(after.payments).toEqual(before.payments);
  expect(after.admissionObligations).toEqual(before.admissionObligations);
  await p.goto("/#/");
  await expect(p.getByText("New facilities")).toBeVisible();
  await expect(p.getByText("New benefit")).toBeVisible();
  await p.getByText("New question?").click();
  await expect(p.getByText("New answer")).toBeVisible();
  await expect(p.locator(".prices a")).toHaveCount(0);
  await p.goto("/#/subscribe/" + after.plans[0].id);
  await expect(p.getByText(/Online applications are closed/)).toBeVisible();
});
test("isolated export, invalid restore, confirmed clear, restore and demo reset", async ({
  page: p,
}) => {
  await p.goto("/#/admin/backup");
  const dl = p.waitForEvent("download");
  await p.getByText("Export JSON backup").click();
  const download = await dl;
  const stream = await download.createReadStream();
  let text = "";
  for await (const chunk of stream) text += chunk.toString();
  const backup = JSON.parse(text);
  expect(backup.members.length).toBe(25);
  expect(backup.settings.lastBackupAt).toBeTruthy();
  expect(text).not.toContain("fitzone_auth");
  const before = await data(p);
  const file = p.getByLabel("Backup file");
  await file.setInputFiles("package.json");
  await expect(p.getByText(/Incompatible backup/)).toBeVisible();
  expect(await data(p)).toEqual(before);
  await p.getByText("Clear all gym data", { exact: true }).click();
  await p.getByLabel("I confirm replacement").check();
  const clear = p.getByText("Confirm clear all gym data");
  await expect(clear).toBeDisabled();
  await p.getByLabel("Type DELETE").fill("DELETE");
  await Promise.all([p.waitForEvent("load"), clear.click()]);
  await expect(file).toBeVisible();
  expect((await data(p)).members.length).toBe(0);
  await p.reload();
  await expect(file).toBeVisible();
  expect((await data(p)).members.length).toBe(0);
  await file.setInputFiles(await download.path());
  await expect(p.getByText(/Import preview/)).toBeVisible();
  await p.getByLabel("I confirm replacement").check();
  await Promise.all([
    p.waitForEvent("load"),
    p.getByText("Confirm restore backup").click(),
  ]);
  await expect(file).toBeVisible();
  expect((await data(p)).members).toEqual(before.members);
  await p.getByText("Reset demo data", { exact: true }).click();
  await p.getByLabel("I confirm replacement").check();
  await Promise.all([
    p.waitForEvent("load"),
    p.getByText("Confirm reset demo data").click(),
  ]);
  await expect(file).toBeVisible();
  expect((await data(p)).members[0].id).not.toBe(before.members[0].id);
});
