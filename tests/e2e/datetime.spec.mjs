// Date and Time: the zone map, daylight saving, and the check against the server.
import { test, expect, desk, launch } from './helpers.mjs';
const sheet = (page) => page.locator('.window[data-app="datetime"]');

test('Time Zone: the list and the map agree, and the clock follows on OK', async ({ page }) => {
  await desk(page); await launch(page, 'datetime', { tab: 'zone' }); const w = sheet(page), list = w.getByLabel('Time zone for the clock'), map = w.locator('.zone-map');
  await list.selectOption('Europe/London'); await expect(map).toHaveAttribute('aria-label', /Edinburgh, Lisbon, London is in the middle/); const b = await map.boundingBox();
  // Tokyo is 140 degrees to the right of London, and 36 degrees up.
  await map.click({ position: { x: b.width * (0.5 + 140 / 360), y: b.height * (90 - 36) / 180 } }); await expect(list).toHaveValue('Asia/Tokyo'); await expect(w.getByLabel('Automatically adjust clock')).toBeDisabled();
  await w.getByRole('button', { name: 'OK' }).click(); const now = await page.evaluate(() => new Date().toLocaleTimeString([], { hour: 'numeric', minute: '2-digit', timeZone: 'Asia/Tokyo' })); await expect(page.locator('#clock, .tray-clock').first()).toContainText(now.slice(0, 2));
  await launch(page, 'datetime'); await expect(w).toContainText('Current time zone: Osaka, Sapporo, Tokyo');
});
test('Time Zone: without daylight saving the clock stays on standard time', async ({ page }) => {
  await page.clock.install({ time: new Date('2026-07-15T12:00:00Z') }); await desk(page); await page.evaluate(() => XP.os.settings.set('timeZone', 'America/New_York')); const clock = page.locator('#clock, .tray-clock').first(); await expect(clock).toContainText('8:00');
  await launch(page, 'datetime', { tab: 'zone' }); const w = sheet(page); await w.getByLabel('Automatically adjust clock').uncheck(); await w.getByRole('button', { name: 'Apply' }).click(); await expect(clock).toContainText('7:00'); await w.getByLabel('Automatically adjust clock').check(); await w.getByRole('button', { name: 'OK' }).click(); await expect(clock).toContainText('8:00');
});
test('Internet Time: right, wrong, and no answer', { annotation: { type: 'expects-console' } }, async ({ page }) => {
  await desk(page); await launch(page, 'datetime', { tab: 'internet' }); const w = sheet(page), go = w.getByRole('button', { name: 'Update Now' }), said = w.locator('[role="status"]:visible'); await go.click(); await expect(said).toContainText('clock agreed with');
  let by = 90_000; await page.route((u) => u.pathname === '/', (r) => (by === null ? r.abort() : r.fulfill({ status: 200, headers: { date: new Date(Date.now() - by).toUTCString() } })));
  await go.click(); await expect(said).toContainText(/was (89|90|91) seconds ahead of/); by = -3 * 3600_000; await go.click(); await expect(said).toContainText('was 3 hours behind'); by = null; await go.click(); await expect(said).toContainText('could not be checked');
});
