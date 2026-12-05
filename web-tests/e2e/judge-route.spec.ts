import { test, expect } from "@playwright/test";

const CLAIM =
  "Rehearse a talk to six listeners on cushion seats standing in for your sofa. Hold your head on one for 1.5 s and they nod; ignore them and they fade.";

// The judge page must work with no credentials, no cookies and no session.
test("judge page is reachable with no session and states the claim", async ({ browser }) => {
  const context = await browser.newContext({ storageState: { cookies: [], origins: [] } });
  const page = await context.newPage();
  const res = await page.goto("/judge/");
  expect(res?.status()).toBe(200);
  await expect(page.locator("#claim")).toContainText(CLAIM);
  await context.close();
});

test("judge page links the public repo, the brief and the prompts", async ({ page }) => {
  await page.goto("/judge/");
  await expect(page.locator('a[href="https://github.com/edycutjong/pandang"]').first()).toBeVisible();
  await expect(page.locator('a[href*="devpost/design-brief.md"]').first()).toBeAttached();
  await expect(page.locator('a[href*="/tree/main/prompts"]').first()).toBeAttached();
});

test("judge page states its limits", async ({ page }) => {
  await page.goto("/judge/");
  await expect(page.getByText(/preview only/i).first()).toBeAttached();
});
