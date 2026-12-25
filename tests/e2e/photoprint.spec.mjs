import { test, expect, desk, launch } from './helpers.mjs';

const hold = (page) => page.addInitScript(() => { window.print = () => { dispatchEvent(new Event('beforeprint')); window.printed = document.getElementById('print-root').cloneNode(true); }; });
const folder = (page) => page.evaluate(() => { const { vfs } = XP.os, walk = (id) => { const kids = vfs.children(id), pics = kids.filter((n) => n.content?.startsWith?.('asset:')); return pics.length > 2 ? { id, pics: pics.map((n) => n.id), names: pics.map((n) => n.name) } : kids.filter((n) => n.type === 'folder').map((n) => walk(n.id)).find(Boolean); }; return walk('pictures'); });
const next = (w) => w.getByRole('button', { name: 'Next', exact: true }).click();

test('Photo Printing Wizard: pick, choose a layout, and the pages that print are the ones shown', async ({ page, browserName }) => {
  await hold(page); await desk(page); const f = await folder(page); await launch(page, 'explorer', { folder: f.id });
  await page.locator('.window.active').getByRole('button', { name: 'Print pictures' }).click(); const w = page.getByRole('dialog', { name: 'Photo Printing Wizard' }); await next(w);
  await expect(w.getByRole('checkbox')).toHaveCount(f.pics.length); await w.getByRole('button', { name: 'Clear All' }).click(); await next(w); await expect(w.getByRole('alert')).toHaveText('Select at least one picture.');
  await w.getByRole('button', { name: 'Select All' }).click(); await w.getByRole('checkbox').first().uncheck(); await expect(w).toContainText(`${f.pics.length - 1} of ${f.pics.length} pictures selected`); await next(w);
  await w.getByLabel('Paper size:').selectOption('letter'); await next(w);
  await expect(w.getByRole('status')).toHaveText(`Page 1 of ${f.pics.length - 1}`); await w.getByRole('button', { name: 'Next page' }).click(); await expect(w.getByRole('status')).toHaveText(`Page 2 of ${f.pics.length - 1}`);
  await w.getByLabel('Available layouts:').selectOption('wallet'); await w.getByLabel('Number of times').fill('5'); const n = Math.ceil((f.pics.length - 1) * 5 / 9); await expect(w.getByRole('status')).toHaveText(`Page 1 of ${n}`); await expect(w.locator('.pw-view img')).toHaveCount(9);
  await next(w); await expect(w).toContainText(`on ${n} pages of Letter paper`); await w.getByRole('button', { name: 'Finish' }).click(); await expect(w).toHaveCount(0);
  expect(await page.evaluate(() => [window.printed.querySelectorAll('.photo-sheet').length, window.printed.querySelectorAll('img').length, window.printed.querySelector('style').textContent])).toEqual([n, (f.pics.length - 1) * 5, expect.stringContaining('size: 8.5in 11in')]);
  if (browserName === 'chromium') expect((await page.pdf({ preferCSSPageSize: true })).toString('latin1').match(/\/Type\s*\/Page\b/g).length).toBe(n);
});
test('Print on one picture starts with only that one, and a contact sheet shows names', async ({ page }) => {
  await hold(page); await desk(page); const f = await folder(page); await launch(page, 'viewer', { file: f.pics[1] }); await page.keyboard.press('Control+p');
  const w = page.getByRole('dialog', { name: 'Photo Printing Wizard' }); await next(w); await expect(w.getByRole('checkbox', { checked: true })).toHaveCount(1); await expect(w).toContainText(`1 of ${f.pics.length}`); await next(w); await next(w);
  await w.getByLabel('Available layouts:').selectOption('contact'); await expect(w.locator('.pw-view figcaption')).toHaveText([f.names[1]]);
});
