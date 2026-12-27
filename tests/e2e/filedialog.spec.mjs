import { test, expect, desk, launch } from './helpers.mjs';

const open = async (page) => { await launch(page, 'notepad'); await page.keyboard.press('Control+o'); return page.getByRole('dialog', { name: 'Open', exact: true }); };
test('Open: the places bar, Back, Up and the three views', async ({ page }) => {
  await desk(page); const d = await open(page), list = d.getByRole('listbox', { name: 'Files' }), place = (n) => d.getByRole('group', { name: 'Places' }).getByRole('button', { name: n }), where = d.getByLabel('Look in:'), back = d.getByRole('button', { name: 'Go to last folder visited' });
  await expect(place('My Documents')).toHaveAttribute('aria-pressed', 'true'); await expect(back).toBeDisabled(); await place('My Computer').click(); await expect(list.getByRole('option')).toHaveText(['Local Disk (C:)']); await expect(d.getByRole('button', { name: 'Up one level' })).toBeDisabled(); await expect(d.getByRole('button', { name: 'New folder' })).toBeDisabled();
  await list.getByRole('option').dblclick(); await expect(list.getByRole('option', { name: 'Hammad' })).toBeVisible(); await d.getByRole('button', { name: 'Up one level' }).click(); await expect(where).toHaveValue('computer'); await back.click(); await back.click(); await back.click(); await expect(where).toHaveValue('documents'); await expect(back).toBeDisabled();
  await d.getByRole('button', { name: 'View menu' }).click(); await page.getByRole('menuitemradio', { name: 'Details' }).click(); await expect(list.getByRole('option', { name: /^Read Me\.txt.*Text Document/ })).toBeVisible(); await d.getByRole('button', { name: 'View menu' }).click(); await page.getByRole('menuitemradio', { name: 'Icons' }).click(); await expect(list).toHaveClass(/as-icons/);
  await place('My Recent Documents').click(); await expect(list).toContainText('have not opened any'); await place('My Documents').click(); await list.getByRole('option', { name: 'Read Me.txt' }).dblclick(); await expect(d).toHaveCount(0); await expect(page.getByRole('dialog', { name: 'Read Me.txt - Notepad' })).toBeVisible();
});
test('Open: a file of yours can be renamed and deleted from the list, a built-in one cannot', async ({ page }) => {
  await desk(page); await page.evaluate(() => { XP.os.vfs.create('documents', { name: 'zebra.txt', content: 'stripes' }); XP.os.vfs.create('desktop', { name: 'here.txt', content: 'x' }); }); const d = await open(page), list = d.getByRole('listbox', { name: 'Files' }), z = list.getByRole('option', { name: 'zebra.txt' });
  await list.focus(); await page.keyboard.press('z'); await expect(z).toHaveAttribute('aria-selected', 'true'); await page.keyboard.press('F2'); const p = page.getByRole('dialog', { name: 'Rename' }); await p.getByRole('textbox').fill('horse.txt'); await page.keyboard.press('Enter'); const horse = list.getByRole('option', { name: 'horse.txt' }); await expect(horse).toHaveAttribute('aria-selected', 'true'); await expect(d.getByLabel('File name:')).toHaveValue('horse.txt');
  await horse.click({ button: 'right' }); await page.getByRole('menuitem', { name: 'Delete' }).click(); await page.getByRole('alertdialog').getByRole('button', { name: 'Yes' }).click(); await expect(horse).toHaveCount(0);
  await d.getByRole('button', { name: 'Desktop' }).click(); await d.getByLabel('File name:').fill('here'); await page.keyboard.press('Enter'); await expect(page.getByRole('dialog', { name: 'here.txt - Notepad' })).toBeVisible();
});
test('Save As from a place that is only a list saves to My Documents', async ({ page }) => {
  await desk(page); await launch(page, 'notepad'); await page.locator('.window[data-app="notepad"] textarea').fill('kept'); await page.keyboard.press('Control+s'); const d = page.getByRole('dialog', { name: 'Save As' }); await d.getByRole('button', { name: 'My Computer' }).click(); await d.getByLabel('File name:').fill('kept'); await d.getByRole('button', { name: 'Save', exact: true }).click(); await expect(d).toHaveCount(0);
  expect(await page.evaluate(() => XP.os.vfs.childNamed('documents', 'kept.txt')?.content)).toBe('kept');
});

test('A prompt keeps the first letters when typing starts at once, and typing replaces what was there', async ({ page }) => {
  await desk(page); const got = await page.evaluate(async () => {
    const said = XP.os.dialogs.prompt({ title: 'Name', text: 'Name:', value: 'Old name' }), input = document.querySelector('.window.active input'); await new Promise((ok) => { if (document.activeElement === input) ok(); else input.addEventListener('focus', ok, { once: true }); });
    document.execCommand('insertText', false, 'N'); await new Promise((ok) => setTimeout(ok, 50)); document.execCommand('insertText', false, 'ew'); const v = input.value; input.form.requestSubmit(); return [v, await said];
  }); expect(got).toEqual(['New', 'New']);
});
