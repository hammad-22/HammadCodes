import { test, expect } from '@playwright/test';
test('a half-updated page reloads itself once and starts', async ({ page }) => {
  let broken = true, loads = 0; page.on('load', () => { loads++; });
  await page.route('**/js/core/util.js', async (r) => { if (broken) { broken = false; await r.fulfill({ contentType: 'text/javascript', body: 'export const old = 1;' }); } else await r.continue(); });
  await page.goto('/?boot=skip'); await expect(page.locator('#start-button')).toBeVisible(); await expect.poll(() => loads).toBe(2);
});
test('if it still cannot start, it says so instead of a black screen', async ({ page }) => { await page.route('**/js/core/util.js', (r) => r.fulfill({ contentType: 'text/javascript', body: 'export const old = 1;' })); await page.goto('/'); await expect(page.locator('#screen')).toContainText('Windows could not start'); });
