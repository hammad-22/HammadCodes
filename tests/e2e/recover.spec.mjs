import { test, expect } from '@playwright/test';
test('a half-updated page reloads itself once and starts', async ({ page }) => {
  let broken = true, loads = 0; page.on('load', () => { loads++; });
  await page.route('**/js/core/util.js', async (r) => { if (broken) { broken = false; await r.fulfill({ contentType: 'text/javascript', body: 'export const old = 1;' }); } else await r.continue(); });
  await page.goto('/?boot=skip'); await expect(page.locator('#start-button')).toBeVisible(); await expect.poll(() => loads).toBe(2);
});
test('if it still cannot start, it says so instead of a black screen', async ({ page }) => { await page.route('**/js/core/util.js', (r) => r.fulfill({ contentType: 'text/javascript', body: 'export const old = 1;' })); await page.goto('/'); await expect(page.locator('#screen')).toContainText('Windows could not start'); });
test('a program file that is half updated is fetched again too, behind the boot screen', async ({ page }) => {
  let broken = true, asked = 0; page.on('framenavigated', () => { asked++; });
  await page.route('**/js/apps/tasks.js', async (r) => { if (broken) { broken = false; await r.fulfill({ contentType: 'text/javascript', body: 'export const old = 1;' }); } else await r.continue(); });
  await page.goto('/?boot=skip'); await expect(page.locator('#start-button')).toBeVisible(); expect(broken).toBe(false); expect(asked).toBe(2);
});
test('sign-in shows before slow programs arrive, and signing in waits for them', async ({ page }) => {
  let free; const gate = new Promise((r) => { free = r; }); await page.route('**/js/apps/paint.js', async (r) => { await gate; await r.continue(); });
  await page.goto('/', { waitUntil: 'commit' }); await expect(page.locator('html')).toHaveAttribute('data-state', 'welcome', { timeout: 10000 }); await page.locator('.login-user').click(); await expect(page.locator('.login-user')).toContainText('Loading your personal settings'); await page.waitForTimeout(1200); await expect(page.locator('html')).toHaveAttribute('data-state', 'welcome');
  free(); await expect(page.locator('html')).toHaveAttribute('data-state', 'desktop'); await expect(page.locator('#icons .fv-item').first()).toBeVisible();
});
