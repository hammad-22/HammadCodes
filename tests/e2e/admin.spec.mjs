import { test, expect, desk, launch } from './helpers.mjs';

const win = (page, app) => page.locator(`[data-app="${app}"]`);
const theme = (page) => page.evaluate(() => document.documentElement.dataset.theme);

test('Services: stopping one stops what it does, and a startup type is kept', async ({ page }) => {
  await desk(page); await launch(page, 'services'); const w = win(page, 'services'), row = (n) => w.getByRole('option', { name: new RegExp(`^${n}`) }), side = w.locator('.svc-side');
  await expect(w.getByRole('option')).toHaveCount(8); await row('Event Log').click(); await expect(side.getByRole('button')).toHaveCount(0); // it cannot be stopped
  const was = await theme(page); await row('Themes').click(); await side.getByRole('button', { name: 'Stop' }).click(); expect(await theme(page)).toBe('classic'); await expect(row('Themes')).not.toContainText('Started'); await side.getByRole('button', { name: 'Start' }).click(); expect(await theme(page)).toBe(was);
  const tools = w.getByRole('toolbar', { name: 'Services' }); await tools.getByRole('button', { name: 'Stop Service' }).click(); await expect(row('Themes')).not.toContainText('Started'); await expect(tools.getByRole('button', { name: 'Stop Service' })).toBeDisabled(); await tools.getByRole('button', { name: 'Start Service', exact: true }).click(); await expect(row('Themes')).toContainText('Started');
  await row('Windows Audio').click({ button: 'right' }); await page.locator('.menu-item', { hasText: 'Stop' }).click(); await expect.poll(() => page.evaluate(() => XP.soundState().level)).toBe(0); await page.locator('.menubar-item', { hasText: 'Action' }).click(); await page.locator('.menu-item', { hasText: /^Start/ }).click(); expect(await page.evaluate(() => XP.soundState().level)).toBeGreaterThan(0);
  await row('Print Spooler').dblclick(); const p = page.getByRole('dialog', { name: /Print Spooler Properties/ }); await p.getByLabel('Startup type').selectOption('disabled'); await p.getByRole('button', { name: 'Apply' }).click(); await p.getByRole('button', { name: 'Stop' }).click(); await expect(p.getByRole('button', { name: 'Start', exact: true })).toBeDisabled(); await p.getByRole('button', { name: 'OK' }).click();
  await page.evaluate(() => { window.printed = 0; window.print = () => { window.printed++; }; XP.os.printText('a', 'b'); }); await expect(page.getByRole('alertdialog')).toContainText('Print Spooler service is not running'); await page.keyboard.press('Enter'); expect(await page.evaluate(() => window.printed)).toBe(0);
  await page.reload(); await page.waitForFunction(() => window.XP?.os.shell.state === 'desktop'); await launch(page, 'services'); await expect(row('Print Spooler')).toContainText('Disabled'); await expect(row('Print Spooler')).not.toContainText('Started'); await expect(row('Themes')).toContainText('Started');
  await launch(page, 'eventvwr'); await expect(win(page, 'eventvwr').getByRole('option').filter({ hasText: 'Service Control Manager' }).first()).toBeVisible();
});
test('NET starts and stops services and sends a message', async ({ page }) => {
  await desk(page); await launch(page, 'cmd'); const w = win(page, 'cmd'), type = async (t) => { await w.getByLabel('Command').fill(t); await page.keyboard.press('Enter'); }, out = w.getByRole('log');
  await type('net stop "Task Scheduler"'); await expect(out).toContainText('The Task Scheduler service was stopped successfully.'); await type('net stop schedule'); await expect(out).toContainText('The Task Scheduler service is not started.'); await type('net start schedule'); await expect(out).toContainText('was started successfully');
  await type('net send HAMMAD-XP Lunch is ready'); await expect(page.getByRole('alertdialog', { name: 'Messenger Service' })).toContainText('Lunch is ready'); await page.keyboard.press('Enter'); await type('net send ELSEWHERE hi'); await expect(out).toContainText('could not be found on the network'); await type('net stop messenger'); await type('net send * hi'); await expect(out).toContainText('The Messenger service is not started.');
});
test('Performance draws real counters, in three views, and saves them', async ({ page }) => {
  await desk(page); await launch(page, 'perfmon'); const w = win(page, 'perfmon'), rows = w.getByRole('option'); await expect(rows).toHaveCount(3);
  await w.getByRole('button', { name: 'Add' }).click(); const d = page.getByRole('dialog', { name: 'Add Counters' }); await d.getByRole('listbox').selectOption('windows'); await expect(d).toContainText('message boxes included'); await d.getByRole('button', { name: 'Add' }).click(); await d.locator('.close-it').click(); await expect(rows).toHaveCount(4);
  const last = w.locator('.pm-values dd').first(); await expect(last).toHaveText('1'); await page.evaluate(() => { XP.launch('notepad'); XP.launch('calculator'); }); await expect(last).toHaveText('3'); await w.locator('.title-text').click();
  const red = () => w.locator('canvas').evaluate((c) => { const { data } = c.getContext('2d').getImageData(0, 0, c.width, c.height); let n = 0; for (let i = 0; i < data.length; i += 4) if (data[i] > 200 && data[i + 1] < 90 && data[i + 2] < 90) n++; return n; }); expect(await red()).toBeGreaterThan(50);
  await w.getByRole('button', { name: 'View Histogram' }).click(); await expect(w.locator('canvas')).toBeVisible(); await w.getByRole('button', { name: 'View Report' }).click(); await expect(w.locator('.pm-report')).toContainText('Open windows'); await w.getByRole('button', { name: 'View Graph' }).click();
  await w.getByRole('button', { name: 'Freeze' }).click(); await page.evaluate(() => XP.launch('charmap')); await page.waitForTimeout(1300); await expect(last).toHaveText('3'); await w.locator('.title-text').click();
  const got = page.waitForEvent('download'); await w.locator('.menubar-item', { hasText: 'File' }).click(); await page.locator('.menu-item', { hasText: 'Save Data As' }).click(); expect((await got).suggestedFilename()).toBe('Performance.csv');
  await w.getByRole('listbox', { name: 'Counters' }).focus(); await page.keyboard.press('Delete'); await expect(rows).toHaveCount(3); expect(await page.evaluate(() => XP.os.settings.get('perfCounters'))).toEqual(['frames', 'pause', 'elements']);
});
test('Administrative Tools opens from Control Panel and lists the tools', async ({ page }) => {
  await desk(page); await launch(page, 'admintools'); await win(page, 'admintools').getByRole('button', { name: 'Services' }).click(); await expect(win(page, 'services')).toBeVisible(); await launch(page, 'run'); await page.keyboard.type('perfmon.msc'); await page.keyboard.press('Enter'); await expect(win(page, 'perfmon')).toBeVisible();
});
