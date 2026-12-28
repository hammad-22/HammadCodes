import { test, expect, desk, launch, menu } from './helpers.mjs';

const docs = (page) => page.evaluate(() => XP.os.vfs.children('documents').map((n) => [n.name, n.content]).filter(([n]) => n.includes('(printed)')));
const next = (page) => page.locator('.window.active').getByRole('button', { name: 'Next', exact: true }).click();
const finish = (page) => page.locator('.window.active').getByRole('button', { name: 'Finish' }).click();

test('Printers: the wizard adds a text printer, and Notepad prints into My Documents', async ({ page }) => {
  await page.addInitScript(() => { window.print = () => { window.printed = (window.printed || 0) + 1; }; }); await desk(page); await launch(page, 'printers'); await expect(page.locator('.drive')).toHaveCount(1);
  await page.getByRole('button', { name: 'Print a test page' }).click(); expect(await page.evaluate(() => window.printed)).toBe(1);
  await page.getByRole('button', { name: 'Add a printer' }).click(); await next(page); await next(page); await page.getByLabel('Printer name:').fill(' '); await next(page); await expect(page.getByText('Type a name for the printer.')).toBeVisible();
  await page.getByLabel('Printer name:').fill('Text Files'); await page.locator('.window.active').getByLabel('Yes').check(); await next(page); await page.locator('.window.active').getByLabel('Yes').check(); await next(page); await expect(page.locator('.wizard-sum')).toContainText('Text Files'); await finish(page);
  await expect(page.locator('.drive')).toHaveCount(2); await expect(page.locator('.drive', { hasText: 'Text Files' })).toContainText('Default printer'); await expect.poll(async () => (await docs(page))[0]?.[1]).toMatch(/Windows XP Printer Test Page\n[\s\S]*Printer: Text Files\n/);
  await launch(page, 'notepad'); await page.locator('.notepad-area').fill('one\ntwo'); await page.keyboard.press('Control+p'); await expect.poll(async () => (await docs(page)).some(([, t]) => t.includes('one\ntwo'))).toBe(true); expect(await page.evaluate(() => window.printed)).toBe(1);
  await page.evaluate(() => XP.launch('printers')); await page.locator('.drive', { hasText: 'Text Files' }).click(); await page.getByRole('button', { name: 'Delete this printer' }).click(); await page.getByRole('button', { name: 'Yes', exact: true }).click(); await expect(page.locator('.drive')).toHaveCount(1); await expect(page.locator('.drive')).toContainText('Default printer');
});

test('Network places: public links, and the wizard adds one', async ({ page }) => {
  await desk(page); await page.locator('#start-button').click(); await page.getByRole('button', { name: 'My Network Places' }).click(); await expect(page.locator('.window.active .fv-item')).toHaveCount(3);
  await page.getByRole('button', { name: 'Add a network place' }).click(); await next(page); await next(page); await page.getByLabel('Internet or network address:').fill('javascript:alert(1)'); await next(page); await expect(page.getByText('That is not a web address')).toBeVisible();
  await page.getByLabel('Internet or network address:').fill('www.example.com/a'); await next(page); await expect(page.getByLabel('Type a name')).toHaveValue('example.com'); await page.getByLabel('Type a name').fill('a/b'); await next(page); await expect(page.getByText('cannot contain')).toBeVisible();
  await page.getByLabel('Type a name').fill('Example'); await next(page); await page.getByLabel('Open this network place').uncheck(); await finish(page); await expect(page.locator('.window.active .fv-item')).toHaveCount(4);
  expect(await page.evaluate(() => XP.os.vfs.children('network').find((n) => n.name === 'Example.url').content)).toBe('https://www.example.com/a');
});

test('Network status opens from the taskbar and follows the connection', async ({ page, context }) => {
  await desk(page); await page.locator('#tray-network').click(); const w = page.locator('.window.active'); await expect(w).toContainText('Connected'); await expect(w.locator('output').nth(1)).toHaveText(/^\d\d:\d\d:\d\d$/);
  await context.setOffline(true); await expect(w.locator('output').first()).toHaveText('Not connected'); await context.setOffline(false); await expect(w.locator('output').first()).toHaveText('Connected'); await w.getByRole('tab', { name: 'Support' }).click(); await expect(w).toContainText('127.0.0.1');
});

test('network places a visitor deletes stay deleted', async ({ page }) => {
  await desk(page); await page.evaluate(() => { for (const n of XP.os.vfs.children('network')) XP.os.vfs.remove(n.id); });
  await page.reload(); await expect(page.locator('html')).toHaveAttribute('data-state', 'desktop'); expect(await page.evaluate(() => XP.os.vfs.children('network').length)).toBe(0);
});

test('Scheduled Tasks: a program opens at its time, and at log on', async ({ page }) => {
  await page.clock.install({ time: new Date('2026-12-25T08:58:00') }); await desk(page); await launch(page, 'tasks'); await page.getByRole('option', { name: 'Add Scheduled Task' }).click(); await next(page); await page.getByLabel('Program', { exact: true }).selectOption('calculator'); await next(page); await next(page); await next(page); await expect(page.locator('.window.active')).toContainText('Calculator'); await finish(page);
  await expect(page.locator('.window.active')).toContainText(/every day/); await page.clock.runFor(100_000); await expect(page.locator('[data-app="calculator"]')).toHaveCount(0); await page.clock.runFor(40_000); await expect(page.locator('[data-app="calculator"]')).toHaveCount(1); await page.clock.runFor(60_000); await expect(page.locator('[data-app="calculator"]')).toHaveCount(1);
  await page.evaluate(() => { const s = XP.os.settings; s.set('tasks', s.get('tasks').map((t) => ({ ...t, when: 'logon' }))); }); await page.reload(); await page.clock.runFor(3000); await expect(page.locator('[data-app="calculator"]')).toHaveCount(1);
});

test('New Shortcut: program, folder, web address, and something that is not there', async ({ page }) => {
  await desk(page); const make = async (where, name) => { await page.evaluate(() => XP.launch('addshortcut', { parent: 'desktop' }, { force: true })); await page.getByLabel('Type the location').fill(where); await next(page); if (name) { await page.getByLabel('Type a name').fill(name); await finish(page); await expect(page.locator('[data-app="addshortcut"]')).toHaveCount(0); } };
  await make('calc', 'Sums'); await make('C:\\Hammad\\My Pictures', 'Photos'); await make('www.example.com', 'Example'); await make('nothing here'); await expect(page.getByText('Windows cannot find "nothing here"')).toBeVisible();
  await page.locator('#icons .fv-item', { hasText: 'Sums' }).dblclick(); await expect(page.locator('.window.active')).toHaveAttribute('data-app', 'calculator'); await page.locator('#icons .fv-item', { hasText: 'Photos' }).dblclick(); await expect(page.locator('.window.active .title-text')).toHaveText('My Pictures');
  expect(await page.evaluate(() => XP.os.vfs.children('desktop').find((n) => n.name === 'Example.url').content)).toBe('https://www.example.com/');
});

test('New Rich Text Document opens in WordPad', async ({ page }) => {
  await desk(page); await page.evaluate(async () => { const n = await XP.os.files.newRich('documents'); XP.os.files.open(n); }); await expect(page.locator('.window.active .title-text')).toContainText('New Rich Text Document');
});
