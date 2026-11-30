import { expect, test } from "@playwright/test";

test("public home page renders branding and login links", async ({ page }) => {
  await page.goto("/");

  await expect(page).toHaveTitle(/ShadTech/);
  await expect(page.getByText("ShadTech", { exact: false }).first()).toBeVisible();

  await expect(page.locator('a[href="/auth/customer/login"]').first()).toBeVisible();
  await expect(page.locator('a[href="/auth/admin/login"]').first()).toBeVisible();
  await expect(page.locator('a[href="/auth/staff/login"]').first()).toBeVisible();
});
