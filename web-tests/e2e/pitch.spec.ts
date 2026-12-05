import { test, expect } from "@playwright/test";

test("deck advances with the keyboard", async ({ page }) => {
  await page.goto("/pitch/");
  await page.waitForLoadState("networkidle");
  const before = await page.evaluate(() => location.hash);
  await page.keyboard.press("ArrowRight");
  await page.waitForTimeout(600);
  const after = await page.evaluate(() => location.hash);
  expect(after).not.toBe(before);
});
