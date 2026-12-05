import { test, expect } from "@playwright/test";

const widths = [375, 768, 1440];

for (const path of ["/", "/judge/"]) {
  for (const w of widths) {
    test(`${path} at ${w}px has no horizontal overflow`, async ({ page }) => {
      await page.setViewportSize({ width: w, height: 900 });
      await page.goto(path);
      await page.waitForLoadState("networkidle");
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      expect(overflow).toBeLessThanOrEqual(1);
    });
  }
}

test("primary links on the judge page are comfortable touch targets", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 800 });
  await page.goto("/judge/");
  const small = await page.$$eval("main a, main button", (els) =>
    els
      .filter((e) => (e as HTMLElement).offsetParent !== null && !e.closest("p, li, figcaption, small, td"))
      .map((e) => e.getBoundingClientRect())
      .filter((r) => r.height > 0 && r.height < 36).length
  );
  expect(small).toBe(0);
});
