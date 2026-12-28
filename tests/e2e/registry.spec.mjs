import { test, expect, desk, launch, menu } from './helpers.mjs';
import { readFile } from 'node:fs/promises';

const get = (page, k) => page.evaluate((key) => XP.os.settings.get(key), k);

test('Registry Editor: a changed value takes effect, a wrong one is refused, delete puts the standard back', async ({ page }) => {
  await desk(page); await launch(page, 'regedit'); const w = page.locator('[data-app="regedit"]'), row = (n) => w.getByRole('option', { name: new RegExp(`^${n} `) }), dlg = page.locator('.window.modal');
  await expect(w.locator('.statusbar')).toHaveText('My Computer\\HKEY_CURRENT_USER\\Control Panel\\Desktop');
  await row('desktopColor').dblclick(); await dlg.getByRole('textbox').fill('red'); await dlg.getByRole('button', { name: 'OK' }).click(); await expect(dlg).toContainText('cannot hold'); await dlg.getByRole('textbox').fill('#112233'); await page.keyboard.press('Enter');
  await expect(row('desktopColor')).toContainText('#112233'); expect(await get(page, 'desktopColor')).toBe('#112233');
  await w.getByRole('treeitem', { name: 'Appearance' }).click(); await row('theme').dblclick(); await dlg.getByRole('textbox').fill('classic-wheat'); await page.keyboard.press('Enter'); await expect(page.locator('html')).toHaveAttribute('data-scheme', 'wheat');
  await row('theme').click(); await page.keyboard.press('Delete'); await dlg.getByRole('button', { name: 'Yes' }).click(); await expect(page.locator('html')).toHaveAttribute('data-theme', 'harbor');
  await page.evaluate(() => XP.os.settings.set('fontSize', 'large')); await expect(row('fontSize')).toContainText('large');
});

test('Registry Editor: tree keys, find and export', async ({ page }) => {
  await desk(page); await launch(page, 'regedit'); const w = page.locator('[data-app="regedit"]'), tree = w.getByRole('tree'), dlg = page.locator('.window.modal');
  await tree.focus(); await page.keyboard.press('ArrowLeft'); await expect(w.locator('.statusbar')).toHaveText(/Control Panel$/); await page.keyboard.press('ArrowLeft'); await expect(tree.getByRole('treeitem', { name: 'Desktop' })).toHaveCount(0);
  await page.keyboard.press('Control+f'); await dlg.getByRole('textbox').fill('RegisteredOwner'); await page.keyboard.press('Enter'); await expect(w.getByRole('option', { name: 'RegisteredOwner' })).toHaveAttribute('aria-selected', 'true');
  await w.getByRole('option', { name: 'RegisteredOwner' }).click({ button: 'right' }); await expect(page.getByRole('menuitem', { name: /Modify/ })).toHaveAttribute('aria-disabled', 'true'); await page.keyboard.press('Escape');
  await tree.getByRole('treeitem', { name: 'Software' }).first().dblclick(); await expect(tree.getByRole('treeitem', { name: 'Games' })).toBeVisible();
  await tree.getByRole('treeitem', { name: 'My Computer' }).click();
  const [d] = await Promise.all([page.waitForEvent('download'), (async () => { await w.getByRole('menuitem', { name: 'File' }).click(); await page.getByRole('menuitem', { name: 'Download a copy' }).click(); })()]);
  const text = await readFile(await d.path(), 'utf8'); expect(text).toMatch(/^Windows Registry Editor Version 5\.00/); expect(text).toContain('"showClock"=dword:00000001');
});

test('Registry Editor: a .reg file is saved, opened from its folder, and only what fits is taken', async ({ page }) => {
  await desk(page); await launch(page, 'regedit'); const w = page.locator('[data-app="regedit"]'), dlg = page.locator('.window.modal'), ask = page.getByRole('alertdialog'); await page.evaluate(() => XP.os.settings.set('desktopColor', '#112233'));
  await menu(page, 'File', 'Export...'); await page.keyboard.press('Enter'); await expect.poll(() => page.evaluate(() => XP.os.vfs.childNamed('documents', 'Desktop.reg')?.content)).toContain('"desktopColor"="#112233"');
  await page.evaluate(() => { XP.os.settings.set('desktopColor', '#445566'); XP.os.files.open(XP.os.vfs.childNamed('documents', 'Desktop.reg')); }); await expect(ask).toContainText('Are you sure you want to add the information in Desktop.reg'); await ask.getByRole('button', { name: 'No' }).click(); expect(await get(page, 'desktopColor')).toBe('#445566');
  await page.evaluate(() => XP.os.files.open(XP.os.vfs.childNamed('documents', 'Desktop.reg'))); await ask.getByRole('button', { name: 'Yes' }).click(); await expect(ask).toContainText('successfully entered'); await page.keyboard.press('Enter'); expect(await get(page, 'desktopColor')).toBe('#112233');
  await page.evaluate(() => { const key = '[HKEY_CURRENT_USER\\Control Panel\\Desktop]'; XP.os.vfs.write('documents', 'odd.reg', `REGEDIT4\n\n${key}\n"desktopColor"=-\n"screensaverWait"=dword:00000005\n"wallpaperFit"="sideways"\n"nothing"="x"\n`); XP.os.vfs.write('documents', 'bad.reg', 'hello'); });
  await menu(page, 'File', 'Import...'); await dlg.getByLabel('File name:').fill('odd.reg'); await page.keyboard.press('Enter'); await ask.getByRole('button', { name: 'Yes' }).click(); await expect(ask).toContainText('2 values were entered. 2 values are not in this registry'); await page.keyboard.press('Enter'); expect([await get(page, 'desktopColor'), await get(page, 'screensaverWait')]).toEqual(['#3a6ea8', 5]);
  await page.evaluate(() => XP.os.files.open(XP.os.vfs.childNamed('documents', 'bad.reg'))); await expect(ask).toContainText('not a registration file'); await page.keyboard.press('Enter');
  // Favorites
  await menu(page, 'Favorites', 'Add to Favorites...'); await dlg.getByRole('textbox').fill('My desk'); await page.keyboard.press('Enter'); await w.getByRole('treeitem', { name: 'Mouse' }).click(); await menu(page, 'Favorites', 'My desk'); await expect(w.locator('.statusbar')).toHaveText(/Control Panel\\Desktop$/);
  await menu(page, 'Favorites', 'Remove Favorite...'); await dlg.getByLabel('Favorites').selectOption({ label: 'My desk' }); await dlg.getByRole('button', { name: 'OK' }).click(); expect(await get(page, 'regFavorites')).toEqual([]); await menu(page, 'View', 'Status Bar'); await expect(w.locator('.statusbar')).toBeHidden();
});
test('Files and Settings Transfer: a file saved here brings everything to a fresh Windows, and can be undone', async ({ page, browser }) => {
  await desk(page); await page.evaluate(() => { XP.os.vfs.write('documents', 'Trip plan.txt', 'Pack the camera'); XP.os.settings.set('theme', 'graphite'); });
  await launch(page, 'transfer'); const w = page.locator('[data-app="transfer"]'), next = (l) => l.getByRole('button', { name: /^(Next|Finish)$/ }).click();
  await next(w); await next(w); const [d] = await Promise.all([page.waitForEvent('download'), next(w)]); const path = await d.path(); await expect(w).toHaveCount(0);
  const ctx = await browser.newContext(), other = await ctx.newPage(); await desk(other); await launch(other, 'transfer'); const o = other.locator('[data-app="transfer"]');
  await o.getByLabel(/New computer/).check(); await next(o); await next(o); await other.getByRole('alertdialog').getByRole('button', { name: 'OK' }).click();
  const pick = async (file) => { const [c] = await Promise.all([other.waitForEvent('filechooser'), o.getByRole('button', { name: 'Browse...' }).click()]); await c.setFiles(file); };
  await pick({ name: 'notes.json', mimeType: 'application/json', buffer: Buffer.from('{"a":1}') }); await expect(other.getByRole('alertdialog')).toContainText('not a transfer file'); await other.getByRole('alertdialog').getByRole('button', { name: 'OK' }).click();
  await pick(path); await expect(o).toContainText('files and settings.'); await next(o); await Promise.all([other.waitForEvent('load'), next(o)]);
  await expect(other.locator('html')).toHaveAttribute('data-theme', 'graphite'); expect(await other.evaluate(() => XP.os.vfs.children('documents').some((n) => n.name === 'Trip plan.txt'))).toBe(true);
  expect(await other.evaluate(async () => (await import('/js/core/restore.js')).points()[0].name)).toBe('Before the transfer'); await ctx.close();
});

test('Event Viewer: messages, failures and restore points are written down and kept', async ({ page }) => {
  await desk(page); await page.evaluate(() => { XP.os.dialogs.error('The disk is made of cheese.', 'Test'); dispatchEvent(new Event('offline')); }); await page.keyboard.press('Enter');
  await launch(page, 'eventvwr'); const w = page.locator('[data-app="eventvwr"]'), rows = w.getByRole('listbox', { name: 'Events' }).getByRole('option'), dlg = page.locator('.window.modal');
  await expect(rows.filter({ hasText: 'Winlogon' })).toHaveCount(1); await expect(rows.filter({ hasText: 'EventLog' })).toHaveCount(1); await expect(rows.first()).toContainText('Warning');
  await w.getByRole('option', { name: 'Application', exact: true }).click(); await expect(rows).toHaveCount(1); await rows.first().dblclick(); await expect(dlg.getByLabel('Description')).toHaveValue(/made of cheese/); await dlg.getByRole('button', { name: 'OK' }).click();
  await page.waitForTimeout(500); await page.reload(); await page.waitForFunction(() => window.XP?.os.shell.state === 'desktop'); await launch(page, 'eventvwr'); await w.getByRole('option', { name: 'Application', exact: true }).click(); await expect(rows).toHaveCount(1);
  await w.getByRole('menuitem', { name: 'Action' }).click(); await page.getByRole('menuitem', { name: 'Clear all Events' }).click(); await dlg.getByRole('button', { name: 'Yes' }).click(); await expect(w).toContainText('no items to show');
});

test('Device Manager: opens from System Properties, expands, shows a device', async ({ page }) => {
  await desk(page); await launch(page, 'system'); await page.getByRole('tab', { name: 'Hardware' }).click(); await page.getByRole('button', { name: 'Device Manager' }).click();
  const w = page.locator('[data-app="devmgr"]'), tree = w.getByRole('tree'); await expect(tree.getByRole('treeitem', { name: 'Monitors' })).toBeVisible();
  await tree.getByRole('treeitem', { name: 'Monitors' }).dblclick(); await expect(tree.getByRole('treeitem', { name: /by .* monitor/ })).toBeVisible();
  await tree.focus(); await page.keyboard.press('ArrowRight'); await page.keyboard.press('Enter'); await expect(page.getByRole('alertdialog')).toContainText('Color depth'); await page.keyboard.press('Enter');
  await page.keyboard.press('ArrowLeft'); await page.keyboard.press('ArrowLeft'); await expect(tree.getByRole('treeitem', { name: /by .* monitor/ })).toHaveCount(0);
});
test('Event Viewer: the Security log, Filter, Find and order', async ({ page }) => {
  await desk(page); await page.evaluate(() => { XP.os.settings.set('guestAccount', true); dispatchEvent(new Event('offline')); });
  await launch(page, 'eventvwr', { log: 'security' }); const w = page.locator('[data-app="eventvwr"]'), rows = w.getByRole('listbox', { name: 'Events' }).getByRole('option'), dlg = page.locator('.window.modal'), view = async (item) => { await w.getByRole('menuitem', { name: 'View' }).click(); await page.getByRole('menuitemradio', { name: item }).or(page.getByRole('menuitem', { name: item })).click(); };
  await expect(rows).toHaveCount(2); await expect(rows.first()).toContainText('Account Management'); await expect(rows.last()).toContainText('Success Audit'); await expect(rows.last()).toContainText('Hammad'); await view('Oldest First'); await expect(rows.first()).toContainText('528');
  await rows.first().dblclick(); await expect(dlg.getByLabel('Description')).toHaveValue(/Successful Logon/); await dlg.getByRole('button', { name: 'OK' }).click();
  await w.getByRole('option', { name: 'System', exact: true }).click(); const all = await rows.count(); expect(all).toBeGreaterThan(2); await view('Filter...'); await dlg.getByLabel('Information').uncheck(); await dlg.getByRole('button', { name: 'OK' }).click(); await expect(rows).toHaveCount(1); await expect(w.locator('.statusbar')).toContainText('filtered view'); await view('All Records'); await expect(rows).toHaveCount(all);
  await w.locator('[data-sort=Source]').click(); await expect(rows.first()).toContainText('EventLog'); await w.locator('[data-sort=Date]').click(); await expect(rows.first()).toContainText('Tcpip');
  await view('Find...'); await dlg.getByRole('textbox').fill('signed in'); await dlg.getByRole('button', { name: 'Find Next' }).click(); await expect(rows.and(page.locator('[aria-selected=true]'))).toContainText('Winlogon');
  await w.getByRole('option', { name: 'Security', exact: true }).click(); await w.getByRole('menuitem', { name: 'Action' }).click(); await page.getByRole('menuitem', { name: 'Clear all Events' }).click(); await dlg.getByRole('button', { name: 'Yes' }).click(); await expect(rows).toHaveCount(1); await expect(rows.first()).toContainText('517');
});
