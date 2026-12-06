import { expect, test } from "@playwright/test";

test("visitor reaches a case study from the home page without 3D", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await page.getByRole("link", { name: /EMMA/ }).first().click();
  await expect(page).toHaveURL(/\/projects\/emma$/);
  await expect(page.getByRole("heading", { level: 1, name: "EMMA" })).toBeVisible();
});

test("unknown project slug returns not found", async ({ page }) => {
  const response = await page.goto("/projects/does-not-exist");
  expect(response?.status()).toBe(404);
});
