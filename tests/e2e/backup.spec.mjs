import { test, expect, desk, launch, menu } from './helpers.mjs';
import { readFile } from 'node:fs/promises';

const bk = (page) => page.locator('.window[data-app="backup"]'), next = (page) => bk(page).getByRole('button', { name: 'Next' }).click();
const make = (page) => page.evaluate(() => { const v = XP.os.vfs, a = v.mkdir('documents', 'Work'); v.write(a.id, 'note.txt', 'one'); v.write(a.id, 'plan.txt', 'two'); });
const read = (page, path) => page.evaluate((p) => XP.os.vfs.resolve(p)?.content ?? null, path);
const NOTE = 'C:\\Hammad\\My Documents\\Work\\note.txt', PLAN = 'C:\\Hammad\\My Documents\\Work\\plan.txt';

test('Backup wizard: chosen files go to a .bkf file and come back from it', async ({ page }) => {
  await desk(page); await make(page); await launch(page, 'backup'); await expect(bk(page)).toContainText('Welcome to the Backup or Restore Wizard'); await next(page); await next(page);
  await bk(page).getByLabel('Let me choose').check(); await bk(page).getByRole('button', { name: 'Open My Documents' }).click(); await bk(page).getByLabel('My Documents', { exact: true }).check(); await expect(bk(page).getByLabel('Hammad', { exact: true })).toHaveJSProperty('indeterminate', true);
  await next(page); await bk(page).getByLabel('Backup file name').fill('Mine'); await next(page); await expect(bk(page)).toContainText('Mine.bkf'); const [file] = await Promise.all([page.waitForEvent('download'), bk(page).getByRole('button', { name: 'Finish' }).click()]); expect(file.suggestedFilename()).toBe('Mine.bkf'); await expect(page.getByText('The backup is complete')).toBeVisible();
  await page.getByRole('button', { name: 'Report' }).click(); await expect(page.locator('.notepad-area')).toHaveValue(/Backup Type: Normal[\s\S]*Files: [1-9]/);
  await page.evaluate((p) => { const v = XP.os.vfs; v.update(v.resolve(p[0]).id, 'changed'); v.trash(v.resolve(p[1]).id); v.emptyTrash(); }, [NOTE, PLAN]);
  await launch(page, 'backup', { restore: true }); await next(page); await expect(bk(page).getByLabel('Restore files and settings')).toBeChecked(); await next(page); await next(page); await expect(page.getByText('Choose a backup first')).toBeVisible(); await page.keyboard.press('Enter');
  const [chooser] = await Promise.all([page.waitForEvent('filechooser'), bk(page).getByRole('button', { name: 'Browse' }).click()]); await chooser.setFiles({ name: 'Mine.bkf', mimeType: 'application/octet-stream', buffer: await readFile(await file.path()) });
  await expect(bk(page).getByLabel('C:', { exact: true })).toBeChecked(); await next(page); await next(page); await bk(page).getByRole('button', { name: 'Finish' }).click(); await expect(page.getByText('The restore is complete')).toBeVisible(); await page.getByRole('button', { name: 'Close' }).last().click();
  expect(await read(page, PLAN)).toBe('two'); expect(await read(page, NOTE)).toBe('changed');
});

test('Backup advanced mode: save on the disk, open it by double-click, replace, and put in another folder', async ({ page }) => {
  await desk(page); await make(page); await launch(page, 'backup', { advanced: true }); const w = bk(page); await w.getByRole('tab', { name: 'Backup', exact: true }).click(); await w.getByRole('button', { name: 'Start Backup' }).click(); await expect(page.getByText('Nothing is selected')).toBeVisible(); await page.keyboard.press('Enter');
  await w.getByLabel('My Documents', { exact: true }).check(); await expect(w.locator('.statusbar')).toContainText('1 item checked'); await w.getByLabel('Where to save').selectOption('documents'); await w.getByRole('button', { name: 'Start Backup' }).click(); await page.locator('.dialog').getByRole('button', { name: 'Start Backup' }).click(); await expect(page.getByText('The backup is complete')).toBeVisible(); await page.keyboard.press('Enter');
  await w.locator('.title-text').click(); await menu(page, 'Tools', 'Options'); await page.locator('.dialog').getByRole('tab', { name: 'Restore' }).click(); await page.getByLabel('Always replace').check(); await page.locator('.dialog').getByRole('button', { name: 'OK' }).click();
  await page.evaluate((p) => { const v = XP.os.vfs; v.update(v.resolve(p).id, 'changed'); XP.os.wm.windows.slice().forEach((x) => x.destroy()); XP.os.files.open(v.childNamed('documents', 'Backup.bkf')); }, NOTE);
  await w.getByRole('button', { name: 'Open My Documents' }).click(); await w.getByLabel('Work', { exact: true }).check(); await w.getByRole('button', { name: 'Open Work' }).click(); await w.getByLabel('plan.txt').uncheck(); await w.getByLabel('Restore files to').selectOption('alternate'); await expect(w.locator('.bk-tab')).toContainText('C:\\Hammad\\Desktop'); await w.getByLabel('Restore files to').selectOption('original'); await w.getByRole('button', { name: 'Start Restore' }).click(); await expect(page.getByText('The restore is complete')).toBeVisible(); await page.keyboard.press('Enter'); expect(await read(page, NOTE)).toBe('one');
});

test('Backup: a scheduled job runs what was checked, and the calendar shows it', async ({ page }) => {
  await desk(page); await make(page); await launch(page, 'backup', { advanced: true }); const w = bk(page); await w.getByRole('tab', { name: 'Backup', exact: true }).click(); await w.getByLabel('My Documents', { exact: true }).check(); await w.getByRole('tab', { name: 'Schedule Jobs' }).click(); await w.getByRole('button', { name: 'Add Job' }).click(); await expect(page.locator('.window[data-app="taskprops"]')).toBeVisible();
  await page.locator('.window[data-app="taskprops"]').getByRole('button', { name: 'OK' }).click(); for (let i = 0; i < 2; i++) await w.getByRole('button', { name: 'Next month' }).click(); await expect(w.locator('.bk-cal button')).toHaveCount(42); // two months on, since next month's page can begin with a today whose hour has passed
  await launch(page, 'tasks'); await page.locator('.window[data-app="tasks"] [role="option"]', { hasText: 'Backup' }).click({ button: 'right' }); await page.getByRole('menuitem', { name: 'Run' }).click(); await expect(page.getByText('saved in Backup.bkf').first()).toBeVisible(); expect(await read(page, 'C:\\Hammad\\My Documents\\Backup.bkf')).toContain('note.txt');
});

test('Picture and Fax Viewer: a turned picture is turned in the file too', async ({ page }) => {
  await desk(page); const id = await page.evaluate(() => { const c = document.createElement('canvas'); c.width = 60; c.height = 20; const g = c.getContext('2d'); g.fillStyle = '#f00'; g.fillRect(0, 0, 10, 20); return XP.os.vfs.write('pictures', 'wide.png', c.toDataURL()).id; });
  await launch(page, 'viewer', { file: id }); await page.getByRole('button', { name: 'Rotate Clockwise' }).click(); const look = () => page.evaluate(async (x) => { const i = new Image(); i.src = XP.os.vfs.get(x).content; await i.decode(); const c = document.createElement('canvas'); c.width = i.width; c.height = i.height; const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(i, 0, 0); return [i.width, i.height, g.getImageData(10, 3, 1, 1).data[0], g.getImageData(10, 50, 1, 1).data[3]]; }, id);
  await expect.poll(look).toEqual([20, 60, 255, 0]); await page.getByRole('button', { name: 'Rotate Counterclockwise' }).click(); await page.evaluate(() => XP.os.wm.active.close()); await expect.poll(async () => (await look()).slice(0, 2)).toEqual([60, 20]);
});

test('Character Map: names the keys that type a character in Windows', async ({ page }) => {
  await desk(page); await launch(page, 'charmap'); const w = page.locator('.window[data-app="charmap"]'), bar = w.locator('.statusbar'); await expect(bar).not.toContainText('Keystroke'); await w.locator('.cm-grid span', { hasText: /^\u00e9$/ }).click(); await expect(bar).toContainText('U+00E9'); await expect(bar).toContainText('Keystroke: Alt+0233');
});
