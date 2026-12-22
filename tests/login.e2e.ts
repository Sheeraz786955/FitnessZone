import { test, expect } from "@playwright/test";
for (const width of [375, 768, 1280, 1440])
  test("admin " + width, async ({ page: p }) => {
    await p.setViewportSize({ width, height: 850 });
    await p.goto("/#/admin/members/1/edit");
    const sign = p.getByRole("button", { name: "Sign in" });
    await expect(sign).toBeVisible();
    await expect(p).toHaveURL(/login/);
    const data = () =>
      p.evaluate(() => localStorage.getItem("fitzone_data_v2"));
    const before = await data();
    expect(before).toBeTruthy();
    await p.locator("#email").fill("admin@fitzone.com");
    await p.locator("#password").fill("bad");
    await sign.click();
    await expect(p.getByRole("alert")).toContainText("Incorrect");
    await p.locator("#password").fill("FitZone@123");
    await p.getByLabel("Show password").click();
    await expect(p.locator("#password")).toHaveAttribute("type", "text");
    await sign.click();
    const dashboard = p.getByRole("heading", { name: "Dashboard" });
    await expect(dashboard).toBeVisible();
    await p.reload();
    await expect(sign).toBeVisible();
    await p.locator("#email").fill("admin@fitzone.com");
    await p.locator("#password").fill("FitZone@123");
    await p.getByLabel("Remember me").check();
    await sign.click();
    await expect(dashboard).toBeVisible();
    await p.reload();
    await expect(dashboard).toBeVisible();
    expect(await p.evaluate(() => document.documentElement.scrollWidth)).toBe(
      width,
    );
    expect(
      await p
        .locator(".stats")
        .evaluate(
          (e) => getComputedStyle(e).gridTemplateColumns.split(" ").length,
        ),
    ).toBe([375, 768, 1280, 1440].indexOf(width) + 1);
    await p
      .getByLabel(width < 768 ? "Open navigation" : "Toggle sidebar")
      .click();
    await p.getByRole("link", { name: "Members", exact: true }).first().click();
    await expect(p.getByRole("heading", { name: "Members" })).toBeVisible();
    await p.locator("summary").click();
    await p.getByText("Log out").click();
    await expect(sign).toBeVisible();
    expect(await data()).toEqual(before);
    expect(
      await p.evaluate(() => localStorage.getItem("fitzone_auth_v2")),
    ).toBeNull();
    await p.getByText("Back to public website").click();
    await expect(p.getByText("Administrator login")).toBeVisible();
  });
