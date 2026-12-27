import { test, expect, desk, launch, windows, icon, drag, center, menu } from './helpers.mjs';

const names = (page, id) => page.evaluate((i) => XP.os.vfs.children(i).map((n) => n.name), id);
const row = (page, name) => page.locator('.window.active .fv-item', { has: page.locator('.fv-name', { hasText: name }) }).first();

test('desktop: select, Ctrl and Shift select, marquee, clear', async ({ page }) => {
  await desk(page); const sel = () => page.locator('#icons .fv-item[aria-selected=true]').count();
  await icon(page, 'About Me').click(); expect(await sel()).toBe(1);
  await icon(page, 'Resume').click({ modifiers: ['Control'] }); expect(await sel()).toBe(2); await icon(page, 'Resume').click({ modifiers: ['Control'] }); expect(await sel()).toBe(1);
  await icon(page, 'Contact Me').click({ modifiers: ['Shift'] }); expect(await sel()).toBe(3);
  await page.mouse.click(700, 400); expect(await sel()).toBe(0);
  await page.mouse.move(400, 330); await page.mouse.down(); await page.mouse.move(20, 20, { steps: 6 }); await expect(page.locator('.marquee')).toBeVisible(); expect(await sel()).toBeGreaterThanOrEqual(4); await page.mouse.up(); await expect(page.locator('.marquee')).toHaveCount(0);
});
test('desktop: icons move, snap to the grid, never overlap, and stay after a reload', async ({ page }) => {
  await desk(page); await drag(page, await center(icon(page, 'Resume')), [640, 300]); const at = await icon(page, 'Resume').boundingBox(); expect(Math.abs(at.x - 600)).toBeLessThan(90);
  await drag(page, await center(icon(page, 'Paint')), await center(icon(page, 'Resume')));
  await page.reload(); await expect(icon(page, 'Resume')).toBeVisible(); const now = await icon(page, 'Resume').boundingBox(); expect(Math.round(now.x)).toBe(Math.round(at.x));
  const spots = await page.locator('#icons .fv-item').evaluateAll((l) => l.map((e) => `${e.style.left},${e.style.top}`)); expect(new Set(spots).size).toBe(spots.length);
  await page.setViewportSize({ width: 500, height: 420 }); await expect.poll(() => page.locator('#icons .fv-item').evaluateAll((l) => l.filter((e) => { const b = e.getBoundingClientRect(); return b.x >= 500 || b.y >= 400; }).length)).toBe(0);
});
test('desktop: Escape cancels a drag', async ({ page }) => { await desk(page); const was = await icon(page, 'Resume').boundingBox(); await page.mouse.move(...(await center(icon(page, 'Resume')))); await page.mouse.down(); await page.mouse.move(600, 400, { steps: 4 }); await expect(page.locator('.drag-ghost')).toHaveCount(1); await page.keyboard.press('Escape'); await page.mouse.up(); await expect(page.locator('.drag-ghost')).toHaveCount(0); expect(await icon(page, 'Resume').boundingBox()).toEqual(was); });
test('desktop: rename with odd names', async ({ page }) => {
  await desk(page); await page.evaluate(() => XP.os.vfs.write('desktop', 'a.txt', 'hi')); await icon(page, 'a.txt').click(); await page.keyboard.press('F2');
  await page.keyboard.press('Control+a'); await page.keyboard.type('bad/name'); await page.keyboard.press('Enter'); await expect(page.getByRole('alertdialog')).toBeVisible(); await page.keyboard.press('Enter');
  await page.locator('.fv-rename').fill('<img src=x onerror=alert(1)> 🎞️.txt'.replace(/[<>]/g, '')); await page.keyboard.press('Enter'); expect(await names(page, 'desktop')).toContain('img src=x onerror=alert(1) 🎞️.txt');
  await page.keyboard.press('F2'); await page.locator('.fv-rename').fill('x'.repeat(190)); await page.keyboard.press('Enter'); expect((await names(page, 'desktop')).some((n) => n.length === 190)).toBe(true);
  await page.keyboard.press('F2'); await page.locator('.fv-rename').fill('Resume'); await page.keyboard.press('Escape'); expect((await names(page, 'desktop')).some((n) => n.length === 190)).toBe(true);
});
test('desktop: context menu makes files, and the keyboard walks and opens icons', async ({ page }) => {
  await desk(page); await page.mouse.click(700, 300, { button: 'right' }); await page.locator('.menu-item', { hasText: 'New' }).click(); await page.locator('.menu-item', { hasText: 'Folder' }).first().click(); await page.keyboard.type('My stuff'); await page.keyboard.press('Enter'); expect(await names(page, 'desktop')).toContain('My stuff');
  await icon(page, 'My Computer').click(); await page.keyboard.press('ArrowDown'); await page.keyboard.press('ArrowDown'); await page.keyboard.press('Enter'); await expect(page.locator('.window.active .title-text')).toContainText('Resume');
});
test('Delete sends to the Recycle Bin, which restores and empties', async ({ page }) => {
  await desk(page); await icon(page, 'Paint').click(); await page.keyboard.press('Delete'); await expect(page.locator('section.window.active')).toContainText('send the shortcut "Paint" to the Recycle Bin'); await page.keyboard.press('Enter'); await expect(icon(page, 'Paint')).toHaveCount(0);
  await icon(page, 'Recycle Bin').dblclick(); await row(page, 'Paint').click(); await page.getByRole('button', { name: 'Restore this item' }).click(); await expect(icon(page, 'Paint')).toHaveCount(1);
  await page.getByRole('button', { name: 'Empty the Recycle Bin' }).click(); await page.getByRole('button', { name: 'Yes', exact: true }).click(); expect(await names(page, 'trash')).toEqual([]); await expect(page.getByRole('button', { name: 'Empty the Recycle Bin' })).toBeDisabled();
});
test('dragging onto the Recycle Bin and into a folder', async ({ page }) => {
  await desk(page); await page.evaluate(() => { XP.os.vfs.mkdir('desktop', 'Box'); XP.os.vfs.write('desktop', 'n.txt', ''); }); await drag(page, await center(icon(page, 'n.txt')), await center(icon(page, 'Box'))); expect(await names(page, 'desktop')).not.toContain('n.txt');
  await drag(page, await center(icon(page, 'Box')), await center(icon(page, 'Recycle Bin'))); await expect.poll(() => names(page, 'trash')).toContain('Box');
});
test('Explorer: open folders, back, forward, up, address bar and views', async ({ page }) => {
  await desk(page); await launch(page, 'explorer', { folder: 'root' }); const title = page.locator('.window.active .title-text');
  await page.locator('.window.active input[aria-label="Address"], .window.active .addr-box input').first().fill('C:\\Hammad\\My Pictures'); await page.keyboard.press('Enter'); await expect(title).toHaveText('My Pictures');
  await page.keyboard.press('Backspace'); await expect(title).not.toHaveText('My Pictures'); await page.keyboard.press('Alt+ArrowLeft'); await expect(title).toHaveText('My Pictures'); await page.keyboard.press('Alt+ArrowRight'); await expect(title).not.toHaveText('My Pictures');
  await page.locator('.window.active .addr-box input').fill('C:\\nowhere'); await page.keyboard.press('Enter'); await expect(page.getByRole('alertdialog')).toContainText('nowhere'); await page.keyboard.press('Enter'); await page.evaluate(() => XP.os.wm.windows.forEach((w) => w.destroy()));
  await launch(page, 'explorer', { folder: 'documents' });
  for (const v of ['Thumbnails', 'Tiles', 'Icons', 'List', 'Details']) { await menu(page, 'View', v); await expect(page.locator('.window.active .fileview')).toHaveClass(new RegExp(`mode-${v.toLowerCase()}`)); await expect(page.locator('.window.active .fv-item')).toHaveCount(3); }
  await page.locator('.detail-col', { hasText: 'Name' }).click(); await expect(page.locator('.window.active .fv-item').first()).toContainText('Resume.doc');
});
test('Explorer: cut, copy, paste, select all, and a folder deleted while open', async ({ page }) => {
  await desk(page); await page.evaluate(() => { XP.t = XP.os.vfs.mkdir('documents', 'T').id; XP.os.vfs.write(XP.t, 'a.txt', '1'); XP.launch('explorer', { folder: XP.t }); });
  await page.locator('.window.active .fileview').focus(); await page.keyboard.press('Control+a'); await page.keyboard.press('Control+c'); await page.keyboard.press('Control+v'); await expect(page.locator('.window.active .fv-item')).toHaveCount(2);
  await page.evaluate(() => XP.os.vfs.trash(XP.t)); await page.evaluate(() => XP.os.vfs.emptyTrash()); await expect(page.locator('.window.active .title-text')).toHaveText('My Documents');
});
test('file changes appear in every open window and in another tab', async ({ page, context }) => {
  await desk(page); await launch(page, 'explorer', { folder: 'documents' }); const two = await context.newPage(); await two.goto('/?boot=skip'); await expect(two.locator('html')).toHaveAttribute('data-state', 'desktop'); await two.evaluate(() => XP.launch('explorer', { folder: 'documents' }));
  await page.evaluate(() => XP.os.vfs.write('documents', 'shared.txt', 'hi')); await expect(row(page, 'shared.txt')).toBeVisible(); await expect(row(two, 'shared.txt')).toBeVisible();
});
test('corrupt, wrong and hostile storage never stops the desktop', async ({ page }) => {
  await desk(page);
  for (const junk of ['{', 'null', '[]', '{"version":1,"nodes":{"root":{"id":"root","parent":"root"}}}', '"<script>"']) { await page.evaluate((j) => { for (const k of ['disk', 'settings', 'visits', 'iconPositions', 'volume', 'theme', 'wallpaper', 'pinballScores', 'recentApps', 'wallpaper-image']) localStorage.setItem(`xp.${k}`, j); localStorage.setItem('xp.settings', j[0] === '{' && j.length > 1 ? '{"volume":"loud","theme":7,"visits":-1,"iconPositions":[1],"wallpaper":{"id":9},"pinballScores":"x","recentApps":{}}' : j); }, junk); await page.reload(); await expect(page.locator('html')).toHaveAttribute('data-state', 'desktop'); await expect(icon(page, 'Resume')).toBeVisible(); }
});
test('blocked storage still gives a working session', async ({ page }) => {
  await page.addInitScript(() => Object.defineProperty(window, 'localStorage', { get() { throw new DOMException('blocked', 'SecurityError'); } })); await page.goto('/?boot=skip'); await expect(icon(page, 'Resume')).toBeVisible();
  await page.evaluate(() => XP.os.vfs.write('documents', 'temp.txt', 'x')); await expect(page.locator('.balloon')).toContainText('not being saved'); expect(await names(page, 'documents')).toContain('temp.txt');
});
test('full storage warns once and keeps the file for this session', async ({ page }) => {
  await desk(page); await page.evaluate(() => { let s = 'x'.repeat(1 << 20), i = 0; while (s.length > 200) { try { localStorage.setItem(`fill${i++}`, s); } catch { s = s.slice(s.length / 2); } } XP.os.vfs.write('documents', 'big.txt', 'y'.repeat(300000)); });
  await expect(page.locator('.balloon')).toContainText('not being saved'); expect(await names(page, 'documents')).toContain('big.txt');
});
test('dragging a file over a place that cannot take it shows the no-drop pointer', async ({ page }) => {
  await desk(page); await launch(page, 'calculator'); await page.evaluate(() => XP.os.wm.active.setRect({ x: 600, y: 100 })); await page.mouse.move(...(await center(icon(page, 'Resume')))); await page.mouse.down(); await page.mouse.move(700, 250, { steps: 5 });
  await expect(page.locator('body')).toHaveClass(/no-drop/); expect(await page.locator('.window .titlebar').first().evaluate((e) => getComputedStyle(e).cursor)).toContain('cursors/no'); await page.mouse.move(450, 600, { steps: 3 }); await expect(page.locator('body')).not.toHaveClass(/no-drop/); await page.keyboard.press('Escape'); await page.mouse.up(); await expect(page.locator('body')).not.toHaveClass(/dragging/);
});
test('My Computer: drives in groups, an empty drive asks for a disk, C: opens and Up comes back', async ({ page }) => {
  await desk(page); await icon(page, 'My Computer').dblclick(); const w = page.locator('.window', { has: page.locator('.drives') }), title = w.locator('.title-text'); await expect(title).toHaveText('My Computer'); await expect(w.locator('.drive')).toHaveCount(4);
  await w.locator('.drive', { hasText: 'Floppy' }).dblclick(); await expect(page.locator('.window.active')).toContainText('insert a disk into drive A:'); await page.keyboard.press('Enter');
  await w.locator('.drive', { hasText: 'Local Disk' }).click(); await expect(w.locator('.pane-info')).toContainText('Used space'); await page.keyboard.press('Enter'); await expect(title).toHaveText('Local Disk (C:)'); await expect(w.locator('.fileview')).toBeVisible();
  await w.getByRole('button', { name: 'Up one level' }).click(); await expect(title).toHaveText('My Computer'); await expect(w.getByRole('button', { name: 'Up one level' })).toBeDisabled(); await w.getByRole('button', { name: 'Back', exact: true }).click(); await expect(title).toHaveText('Local Disk (C:)');
});
test('Folders tree: opens, walks with the keyboard, follows new folders', async ({ page }) => {
  await desk(page); await launch(page, 'explorer', { folder: 'documents' }); const w = page.locator('.window.active'), title = w.locator('.title-text'); await w.getByRole('button', { name: 'Folders' }).click(); const tree = w.getByRole('tree'); await expect(tree).toBeVisible(); await expect(w.locator('.task-pane')).toBeHidden();
  await expect(tree.getByRole('treeitem', { selected: true })).toContainText('My Documents'); await tree.getByRole('treeitem', { name: 'Recycle Bin' }).click(); await expect(title).toHaveText('Recycle Bin'); await page.keyboard.press('Home'); await expect(title).toHaveText('Desktop'); await page.keyboard.press('ArrowDown'); await expect(title).toHaveText('My Documents');
  await page.evaluate(() => XP.os.vfs.mkdir('documents', 'Fresh')); await page.keyboard.press('ArrowRight'); await page.keyboard.press('ArrowRight'); await expect(title).toHaveText('Fresh'); await page.keyboard.press('ArrowLeft'); await expect(title).toHaveText('My Documents'); await w.getByRole('button', { name: 'Folders' }).click(); await expect(w.locator('.task-pane')).toBeVisible();
});
test('info tips are yellow boxes and the title comes back after', async ({ page }) => {
  await desk(page); const c = page.locator('#clock'), t = await c.getAttribute('title'); await c.hover(); await expect(page.locator('.tooltip')).toHaveText(t); expect(await c.getAttribute('title')).toBe(null); await page.mouse.move(500, 300); await expect(page.locator('.tooltip')).toHaveCount(0); expect(await c.getAttribute('title')).toBe(t);
});
test('Properties: rename, read-only, hidden and a folder icon; Folder Options shows hidden files', async ({ page }) => {
  await desk(page); const ids = await page.evaluate(() => { const v = XP.os.vfs; return [v.create('documents', { name: 'plan.txt', content: 'one' }).id, v.mkdir('documents', 'Trips').id]; }), props = (i) => page.evaluate((x) => { XP.os.files.properties(x); }, ids[i]), w = page.locator('.window.active'), ok = () => w.getByRole('button', { name: 'OK' }).click();
  await props(0); await expect(w.getByRole('button', { name: 'Apply' })).toBeDisabled(); await w.getByLabel('Name').fill('Trips'); await w.getByRole('button', { name: 'Apply' }).click(); await expect(page.getByText('already exists')).toBeVisible(); await page.keyboard.press('Enter'); await w.getByLabel('Name').fill('final.txt'); await w.getByLabel('Read-only').check(); await ok();
  expect(await page.evaluate((i) => { const n = XP.os.vfs.get(i); let refused = ''; try { XP.os.vfs.update(i, 'two'); } catch (e) { refused = e.code; } return [n.name, refused, XP.os.vfs.get(i).content]; }, ids[0])).toEqual(['final.txt', 'READONLY', 'one']);
  await props(1); await page.getByRole('tab', { name: 'Customize' }).click(); await page.getByRole('radio', { name: 'star' }).click(); await ok(); await props(0); await w.getByLabel('Hidden').check(); await ok();
  await page.evaluate(() => { XP.launch('explorer', { folder: 'documents' }, { force: true }); }); const file = page.locator('.window .fv-item', { hasText: 'final.txt' }); await expect(page.locator('.window .fv-item', { hasText: 'Trips' })).toBeVisible(); await expect(file).toHaveCount(0);
  await page.locator('.window.active .menubar-item', { hasText: 'Tools' }).click(); await page.locator('.menu-item', { hasText: 'Folder Options' }).click(); await page.getByRole('radio', { name: /Single-click/ }).check(); await page.getByRole('tab', { name: 'View' }).click(); await page.getByLabel('Show hidden files and folders', { exact: true }).check(); await ok(); await expect(file).toBeVisible();
  await page.locator('.window .fv-item', { hasText: 'Trips' }).click(); await expect(page.locator('.window.active .title-text')).toHaveText('Trips');
});
test('a folder of pictures shows them on its thumbnail; the disk has a pie chart', async ({ page }) => {
  await desk(page); await page.evaluate(() => { const v = XP.os.vfs, f = v.mkdir('documents', 'Shots'), one = v.children('pictures').flatMap((n) => (n.type === 'folder' ? v.children(n.id) : [n])).find((n) => /^asset:|^data:image/.test(n.content)); v.copy(one.id, f.id); XP.os.settings.set('explorerView', 'thumbnails'); XP.launch('explorer', { folder: 'documents' }); }); await expect(page.locator('.fv-item', { hasText: 'Shots' }).locator('.fv-peek img')).toHaveCount(1); await page.evaluate(() => { XP.os.files.properties('root'); }); await expect(page.locator('.prop-pie svg')).toBeVisible();
});

test('the clock keeps its yellow tip when the minute changes under the mouse', async ({ page }) => {
  await page.clock.install({ time: new Date('2026-05-05T10:00:55') }); await desk(page); const c = page.locator('#clock'), was = await c.textContent(); await c.hover(); await page.clock.runFor(1000); await expect(page.locator('.tooltip')).toHaveCount(1); await page.clock.runFor(4500); await expect(c).not.toHaveText(was); expect(await c.getAttribute('title')).toBe(null); await expect(c).toHaveAttribute('aria-label', /May 5, 2026/);
});
