import { test, expect, desk, launch } from './helpers.mjs';
const get = (page, k) => page.evaluate((x) => XP.os.settings.get(x), k);
const battery = (page, state) => page.addInitScript((s) => { const b = new EventTarget(); Object.assign(b, s); window.fakeBattery = b; Object.defineProperty(navigator, 'getBattery', { value: async () => b }); }, state);
/** Moves the page's clock forward without waiting. */
const idle = (page, minutes) => page.evaluate((m) => { const real = window.realNow ||= performance.now.bind(performance); window.ahead = (window.ahead || 0) + m * 60000; performance.now = () => real() + window.ahead; XP.os.saver.rest(); }, minutes);

test('Regional Options changes the clock, folders and calendar after OK, not before', async ({ page }) => {
  await desk(page); const win = await launch(page, 'region'); await win.getByLabel('Region:').selectOption('de-DE'); await win.getByLabel('Clock:').selectOption('24'); await win.getByLabel('First day of week:').selectOption('6');
  await expect(win.locator('dd').first()).toHaveText('123.456.789,00'); await expect(win.locator('dd').nth(1)).toContainText('€'); await expect(page.locator('#clock')).toHaveText(/AM|PM/);
  await win.getByRole('button', { name: 'OK' }).click(); await expect(page.locator('#clock')).toHaveText(/^\d{1,2}:\d\d$/); await page.locator('#clock').click(); await expect(page.locator('.tray-popup th').first()).toHaveAttribute('aria-label', 'Samstag'); await page.keyboard.press('Escape');
  const box = await launch(page, 'cmd'); await box.locator('input, textarea').first().fill('echo %DATE%'); await page.keyboard.press('Enter'); await expect(box).toContainText(/\d\d\.\d\d\.\d{4}/);
});
test('the monitor turns off when idle, wakes on a key, and then the computer stands by', async ({ page }) => {
  await desk(page); const win = await launch(page, 'power'); await expect(win.getByLabel('Power schemes', { exact: true })).toHaveValue('home'); await win.getByLabel('Power schemes', { exact: true }).selectOption('battery'); await expect(win.getByLabel('Turn off monitor:')).toHaveValue('2'); await win.getByLabel('Turn off monitor:').selectOption('3'); await expect(win.getByLabel('Power schemes', { exact: true })).toHaveValue('custom');
  await win.getByRole('button', { name: 'OK' }).click(); expect([await get(page, 'powerMonitor'), await get(page, 'powerStandby')]).toEqual([3, 5]);
  await idle(page, 2); await expect(page.locator('#screensaver')).toHaveCount(0); await idle(page, 1.5); await expect(page.locator('#screensaver')).toHaveCount(1); await page.keyboard.press('a'); await expect(page.locator('#screensaver')).toHaveCount(0);
  await idle(page, 4); await expect(page.locator('#screensaver')).toHaveCount(1); await idle(page, 2); await expect(page.locator('html')).toHaveAttribute('data-state', 'standby');
});
test('the battery shows in the tray while the computer runs on it', async ({ page }) => {
  await battery(page, { charging: false, level: 0.62, chargingTime: Infinity, dischargingTime: 7260 }); await desk(page); const tray = page.locator('#tray-power'); await expect(tray).toBeVisible(); await expect(tray).toHaveAttribute('title', '2 hr 1 min (62%) remaining');
  await tray.click(); const win = page.locator('section.window.active'); await expect(win).toContainText('Batteries'); await expect(win.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '62');
  await page.evaluate(() => { fakeBattery.charging = true; fakeBattery.level = 0.7; fakeBattery.chargingTime = 600; fakeBattery.dispatchEvent(new Event('chargingchange')); }); await expect(win).toContainText('AC power'); await expect(tray).toBeHidden();
  await win.getByRole('tab', { name: 'Advanced' }).click(); await win.getByLabel('Always show icon on the taskbar').check(); await win.getByRole('button', { name: 'OK' }).click(); await expect(tray).toBeVisible();
});
test('Customize Regional Options: the clock, a folder and Notepad follow patterns of your own', async ({ page }) => {
  await page.clock.install({ time: new Date('2026-12-25T15:05:00') }); await desk(page); const win = await launch(page, 'region'); await win.getByRole('button', { name: 'Customize formats' }).click(); const d = page.getByRole('dialog', { name: 'Customize Regional Options' });
  await d.getByLabel('Digit grouping:', { exact: true }).selectOption('32'); await d.getByLabel('Decimal symbol:').fill('7,'); await expect(d.getByLabel('Number sample')).toHaveText('12,34,567,89');
  await d.getByRole('tab', { name: 'Time' }).click(); await d.getByLabel('Time format:').selectOption('hh:mm:ss tt'); await d.getByLabel('PM symbol:').fill('p.m.'); await expect(d.getByLabel('Time sample')).toHaveText('03:05:07 p.m.');
  await d.getByRole('tab', { name: 'Date' }).click(); await d.getByLabel('Short date format:').selectOption('dd-MMM-yy'); await expect(d.getByLabel('Short date sample')).toHaveText('09-Apr-26'); await d.getByRole('button', { name: 'OK' }).click();
  await expect(win).toContainText('25-Dec-26'); await win.getByRole('button', { name: 'OK' }).click(); await expect(page.locator('#taskbar')).toContainText('03:05 p.m.'); expect(await page.evaluate(() => XP.os.settings.get('intl'))).toEqual({ group: '32', dec: ',', time: 'hh:mm:ss tt', pm: 'p.m.', short: 'dd-MMM-yy' });
  await launch(page, 'notepad'); await page.keyboard.press('F5'); await expect(page.locator('.notepad-area')).toHaveValue(/03:05 p\.m\..*25-Dec-26|25-Dec-26.*03:05 p\.m\./);
  await launch(page, 'region'); await win.getByLabel('Clock:').selectOption('24'); await win.getByRole('button', { name: 'OK' }).click(); await expect(page.locator('#taskbar')).toContainText('15:05');
});
test('battery alarms: a balloon when it is low, and standby when it is critical', async ({ page }) => {
  await battery(page, { charging: false, level: 0.62, chargingTime: Infinity, dischargingTime: 7260 }); await desk(page); const drop = (level) => page.evaluate((l) => { fakeBattery.level = l; fakeBattery.dispatchEvent(new Event('levelchange')); }, level), w = await launch(page, 'power', { tab: 'alarms' });
  await w.getByLabel('Low battery alarm level').fill('30'); await w.getByLabel('Then:').last().selectOption('standby'); await w.getByLabel('Activate critical').uncheck(); await expect(w.getByLabel('Critical battery alarm level')).toBeDisabled(); await w.getByLabel('Activate critical').check(); await w.getByRole('tab', { name: 'Advanced' }).click(); await w.getByLabel('Display Welcome screen').uncheck(); await w.getByRole('button', { name: 'OK' }).click();
  await drop(0.31); await expect(page.locator('.balloon')).toHaveCount(0); await drop(0.29); await expect(page.locator('.balloon')).toContainText('You have 29% of battery power left'); await launch(page, 'notepad'); await page.keyboard.type('still here');
  await drop(0.03); await expect(page.locator('html')).toHaveAttribute('data-state', 'standby'); await page.waitForTimeout(350); await page.keyboard.press('a'); await expect(page.locator('html')).toHaveAttribute('data-state', 'desktop'); await expect(page.locator('.notepad-area')).toBeFocused(); await expect(page.locator('.notepad-area')).toHaveValue('still here');
});
test('without a battery there is no Alarms page', async ({ page }) => { await page.addInitScript(() => { navigator.getBattery = async () => Object.assign(new EventTarget(), { charging: true, level: 1, chargingTime: 0, dischargingTime: Infinity }); }); await desk(page); const w = await launch(page, 'power'); await expect(w.getByRole('tab')).toHaveText(['Power Schemes', 'Power Meter', 'Advanced', 'Hibernate']); });
