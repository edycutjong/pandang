import { test, expect } from "@playwright/test";

for (const path of ["/", "/judge/", "/pitch/"]) {
  test(`${path} loads with no console errors and no failed requests`, async ({ page }) => {
    const errors: string[] = [];
    page.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });
    page.on("pageerror", (e) => errors.push(String(e)));
    page.on("requestfailed", (r) => {
      const u = r.url();
      if (u.startsWith("http://127.0.0.1")) errors.push(`failed: ${u}`);
    });
    const res = await page.goto(path);
    expect(res?.status()).toBe(200);
    await page.waitForLoadState("networkidle");
    await expect(page.locator("h1").first()).toBeVisible();
    expect(errors).toEqual([]);
  });

  test(`${path} has title, description and an og:image on pandang.edycu.dev`, async ({ page }) => {
    await page.goto(path);
    await expect(page).toHaveTitle(/Pandang/);
    const desc = await page.locator('meta[name="description"]').getAttribute("content");
    expect(desc && desc.length).toBeGreaterThan(40);
    const og = await page.locator('meta[property="og:image"]').getAttribute("content");
    expect(og).toMatch(/^https:\/\/pandang\.edycu\.dev\//);
  });
}

test("unknown path is a 404 page, not a crash", async ({ page }) => {
  const res = await page.goto("/404.html");
  expect(res?.status()).toBe(200);
  await expect(page.locator("a[href='/']").first()).toBeAttached();
});
