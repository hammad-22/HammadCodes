import { test, expect, desk, launch } from './helpers.mjs';

const serve = (page, v) => page.route('**/js/core/version.js', (r) => (r.request().resourceType() === 'fetch' ? r.fulfill({ contentType: 'text/javascript', body: `export const VERSION = '${v}';` }) : r.continue()));

test('Windows Update: up to date, a newer copy that installs, and a failed check', async ({ page }) => {
  await desk(page); const w = await launch(page, 'wupdate'); await w.getByRole('button', { name: 'Check for Updates', exact: true }).click(); await expect(w).toContainText('up to date'); await expect(w).not.toContainText('Never');
  await serve(page, 'ffffffffffff'); await w.getByRole('button', { name: 'Check Again' }).click(); await expect(w).toContainText('A newer copy of this site is ready');
  await page.unroute('**/js/core/version.js'); await page.route('**/js/core/version.js', (r) => (r.request().resourceType() === 'fetch' ? r.fulfill({ body: 'nonsense' }) : r.continue())); await w.getByRole('button', { name: 'Check for updates', exact: true }).click(); await expect(w).toContainText('could not check for updates');
  await w.getByRole('button', { name: 'Review your update history' }).click(); await expect(w).toContainText('Deep Orbit Pinball');
  await page.unroute('**/js/core/version.js'); await serve(page, 'ffffffffffff'); await w.getByRole('button', { name: 'Check for updates', exact: true }).click(); await page.evaluate(() => { window.old = true; }); await w.getByRole('button', { name: 'Install Now' }).click(); await expect.poll(() => page.evaluate(() => window.old === undefined)).toBe(true);
});

test('Automatic Updates: tells of a newer copy after logging on, and not when turned off', async ({ page }) => {
  await desk(page); await serve(page, 'eeeeeeeeeeee'); const run = () => page.evaluate(async () => { const m = await import('/js/apps/wupdate.js'); XP.os.settings.set('updateChecked', 0); m.autoUpdate(XP.os); });
  await launch(page, 'system', { tab: 'updates' }); await page.getByLabel('Turn off Automatic Updates').check(); await page.getByRole('button', { name: 'OK' }).click(); await run(); await page.waitForTimeout(400); await expect(page.getByText('Updates are ready')).toHaveCount(0);
  await launch(page, 'security'); await expect(page.locator('.sec-part', { hasText: 'Automatic Updates' })).toContainText('OFF'); await page.evaluate(() => XP.os.settings.set('autoUpdate', 'ask')); await expect(page.locator('.sec-part', { hasText: 'Automatic Updates' })).toContainText('ON');
  await run(); await page.getByRole('button', { name: /Updates are ready/ }).click(); await expect(page.locator('.window[data-app="wupdate"]')).toContainText('A newer copy');
});

test('Shared Documents is in My Computer, and an older disk gains it', async ({ page }) => {
  await desk(page); await launch(page, 'explorer', { folder: 'computer' }); await page.getByRole('option', { name: /Shared Documents/ }).dblclick(); const w = page.locator('.window.active'); await expect(w).toContainText('Shared Pictures'); await expect(w.locator('.title-text')).toContainText('Shared Documents');
  await page.evaluate(async () => { const v = XP.os.vfs.toJSON(); for (const id of ['shared', 'shared-music', 'shared-pictures', 'shared-samples', 'shared-tunes']) delete v.nodes[id]; const m = await import('/js/core/vfs-seed.js'); window.made = Object.values(m.refreshSeeds(v).nodes).filter((n) => n.id.startsWith('shared')).map((n) => n.name); }); expect(await page.evaluate(() => window.made)).toEqual(['Shared Documents', 'Shared Music', 'Shared Pictures']);
});

test('Taskbar toolbars: Desktop, Links and a folder of your own, which stay after a reload', async ({ page }) => {
  await desk(page); const tool = async (name) => { await page.locator('.task-strip').click({ button: 'right' }); await page.getByRole('menuitem', { name: 'Toolbars' }).click(); await page.getByRole('menuitemcheckbox', { name, exact: true }).or(page.getByRole('menuitem', { name, exact: true })).click(); };
  await tool('Desktop'); const bar = page.getByRole('group', { name: 'Desktop toolbar' }); await bar.getByRole('button').click(); await page.getByRole('menuitem', { name: 'My Documents' }).click(); await page.getByRole('menuitem', { name: 'Read Me' }).click(); await expect(page.locator('.window[data-app="notepad"]')).toBeVisible();
  await tool('Links'); await page.getByRole('group', { name: 'Links toolbar' }).getByRole('button').click(); await expect(page.getByRole('menu', { name: 'Links' }).getByRole('menuitem').first()).toBeVisible(); await page.keyboard.press('Escape');
  await tool('New Toolbar...'); await page.locator('.window.active').getByRole('button', { name: 'OK' }).click(); await expect(page.getByRole('group', { name: 'My Documents toolbar' })).toBeVisible();
  await page.reload(); await expect(bar).toBeVisible(); await bar.click({ button: 'right' }); await page.getByRole('menuitem', { name: 'Close Toolbar' }).click(); await expect(bar).toHaveCount(0); await expect(page.getByRole('group', { name: 'My Documents toolbar' })).toBeVisible();
});

test('The crash keys work only when the registry says so', async ({ page }) => {
  await desk(page); const press = async () => { await page.keyboard.down('ControlRight'); await page.keyboard.press('ScrollLock'); await page.keyboard.press('ScrollLock'); await page.keyboard.up('ControlRight'); };
  await press(); await expect(page.locator('#crash')).toHaveCount(0); await page.evaluate(() => XP.os.settings.set('crashKeys', true)); await press(); await expect(page.locator('#crash')).toContainText('LIGHT_LEAK'); await page.waitForTimeout(450); await page.keyboard.press('a'); await expect(page.locator('#crash')).toHaveCount(0);
});

test('Blue Screen saver draws a stop screen', async ({ page }) => {
  await desk(page); await page.evaluate(() => XP.os.saver.start('bluescreen')); await expect.poll(() => page.evaluate(() => { const c = document.querySelector('#screensaver canvas'), o = document.createElement('canvas'), x = o.getContext('2d', { willReadFrequently: true }); o.width = o.height = 1; x.drawImage(c, -c.width / 2, -c.height + 5); return [...x.getImageData(0, 0, 1, 1).data].join(); })).toBe('0,0,130,255'); await page.keyboard.press('a'); await expect(page.locator('#screensaver')).toHaveCount(0);
});
