import { test, expect, desk, launch, windows, drag, center, icon } from './helpers.mjs';

const active = (page) => page.evaluate(() => { const w = XP.os.wm.active; return w && { ...w.rect, max: w.maximized, min: w.minimized, title: w.title }; });

test('drag by the title bar, including far off every edge, keeps the title reachable', async ({ page }) => {
  await desk(page); await launch(page, 'notepad');
  for (const [dx, dy] of [[-3000, 0], [3000, 0], [0, 3000], [0, -3000], [120, 90]]) {
    const b = await page.locator('.window.active .titlebar').boundingBox(), v = page.viewportSize(); const x = Math.min(v.width - 130, Math.max(4, b.x + 60)), y = Math.max(2, b.y + 12);
    await drag(page, [x < b.x ? b.x + 6 : x, y], [x + dx, y + dy]);
    const t = await page.locator('.window.active .titlebar').boundingBox();
    expect(t.y).toBeGreaterThanOrEqual(0); expect(t.y).toBeLessThan(v.height - 34); expect(t.x + t.width).toBeGreaterThan(20); expect(t.x).toBeLessThan(v.width - 20);
  }
});
test('resizes from all eight edges and never below the minimum', async ({ page }) => {
  await desk(page); await launch(page, 'notepad');
  for (const [edge, dx, dy] of [['n', 0, -30], ['s', 0, 30], ['e', 40, 0], ['w', -40, 0], ['ne', 20, -20], ['nw', -20, -20], ['se', 20, 20], ['sw', -20, 20]]) {
    const was = await active(page), at = await center(page.locator(`.window.active .edge-${edge}`)); await drag(page, at, [at[0] + dx, at[1] + dy]); const now = await active(page);
    expect(Math.round(now.w - was.w), edge).toBe(Math.abs(dx)); expect(Math.round(now.h - was.h), edge).toBe(Math.abs(dy));
  }
  const at = await center(page.locator('.window.active .edge-nw')), was = await active(page); await drag(page, at, [at[0] + 2000, at[1] + 2000]); const now = await active(page);
  expect(now.w).toBeGreaterThan(200); expect(now.h).toBeGreaterThan(100); expect(Math.round(now.x + now.w)).toBe(Math.round(was.x + was.w));
});
test('letting go outside the page, or losing focus, ends a drag', async ({ page }) => {
  await desk(page); await launch(page, 'notepad');
  const [x, y] = await center(page.locator('.window.active .titlebar'));
  await page.mouse.move(x, y); await page.mouse.down(); await page.mouse.move(x + 50, y + 50); await page.evaluate(() => window.dispatchEvent(new Event('blur'))); const was = await active(page); await page.mouse.move(x + 300, y + 200); expect(await active(page)).toEqual(was); await page.mouse.up();
});
test('minimize, restore, maximize and title double-click', async ({ page }) => {
  await desk(page); await launch(page, 'notepad'); const was = await active(page);
  await page.locator('.window.active .titlebar .title-text').dblclick(); expect((await active(page)).max).toBe(true);
  const b = await page.locator('.window.active').boundingBox(); expect(Math.round(b.width)).toBe(1280);
  await page.locator('.window.active .titlebar .title-text').dblclick(); const now = await active(page); expect(now.max).toBe(false); expect(now.w).toBe(was.w);
  await page.getByRole('button', { name: 'Minimize' }).click(); expect((await windows(page))[0].min).toBe(true);
  await page.locator('.task').click(); expect((await windows(page))[0].min).toBe(false);
  await page.locator('.task').click(); expect((await windows(page))[0].min).toBe(true);
});
test('system menu: move and size with the arrow keys, Escape cancels', async ({ page }) => {
  await desk(page); await launch(page, 'notepad'); const was = await active(page);
  await page.locator('.window.active .title-icon').click(); await page.locator('.menu-item', { hasText: 'Move' }).click();
  await page.keyboard.press('ArrowRight'); await page.keyboard.press('ArrowDown'); await page.keyboard.press('Enter'); const now = await active(page); expect(now.x).toBeGreaterThan(was.x); expect(now.y).toBeGreaterThan(was.y);
  await page.keyboard.press('Control+Alt+Space'); await page.locator('.menu-item', { hasText: 'Size' }).click(); await page.keyboard.press('ArrowRight'); await page.keyboard.press('Escape'); expect((await active(page)).w).toBe(now.w);
});
test('clicking a window raises it, and closing one focuses the next', async ({ page }) => {
  await desk(page); await launch(page, 'notepad'); await launch(page, 'calculator'); await launch(page, 'cmd');
  await page.evaluate(() => { const [a, b, c] = XP.os.wm.windows; a.setRect({ x: 10, y: 10 }); b.setRect({ x: 640, y: 40 }); c.setRect({ x: 300, y: 330 }); });
  await page.locator('.window').first().locator('.titlebar .title-text').click(); expect((await active(page)).title).toContain('Notepad');
  await page.locator('.window.active').getByRole('button', { name: 'Close' }).click(); await expect(page.locator('.window')).toHaveCount(2); await expect(page.locator('.window.active .title-text')).toHaveText('Command Prompt');
});
test('a modal blocks its owner, nested modals stack, and Tab stays inside', async ({ page }) => {
  await desk(page); await launch(page, 'notepad'); await page.locator('.notepad-area').fill('x'); await page.locator('.window.active').getByRole('button', { name: 'Close' }).click();
  const dlg = page.getByRole('alertdialog'); await expect(dlg).toBeVisible();
  for (let i = 0; i < 7; i++) { await page.keyboard.press('Tab'); expect(await page.evaluate(() => !!document.activeElement.closest('[role=alertdialog]'))).toBe(true); }
  await page.locator('.window').first().locator('.titlebar').click({ position: { x: 60, y: 10 }, force: true }); await expect(page.locator('.window.active')).toHaveAttribute('role', 'alertdialog');
  await page.getByRole('button', { name: 'Yes', exact: true }).click(); await expect(page.locator('.window.active .title-text')).toHaveText('Save As');
  await page.locator('.window.active input[type=text]').fill('Read Me.txt'); await page.keyboard.press('Enter'); await expect(page.getByRole('alertdialog')).toBeVisible();
  await page.keyboard.press('Escape'); await expect(page.locator('.window.active .title-text')).toHaveText('Save As'); await page.keyboard.press('Escape');
  await expect(page.locator('.window.active .title-text')).toContainText('Notepad'); await expect(page.locator('.notepad-area')).toHaveValue('x');
});
test('fast repeated opening and closing', async ({ page }) => {
  await desk(page);
  await icon(page, 'About Me').dblclick(); await icon(page, 'About Me').dblclick({ force: true }).catch(() => {}); expect((await windows(page)).filter((w) => w.title === 'About Me').length).toBe(1);
  await page.evaluate(() => { for (let i = 0; i < 30; i++) { const w = XP.launch('notepad', {}, { force: true }); w.minimize(); w.restore(); w.toggleMaximize(); w.close(); w.close(); } });
  await expect(page.locator('.window')).toHaveCount(1); await expect(page.locator('.task')).toHaveCount(1);
});
test('24 windows: grouping, overflow, cascade and tile stay on screen', async ({ page }) => {
  await desk(page);
  await page.evaluate(() => { const ids = ['notepad', 'calculator', 'cmd', 'explorer', 'paint', 'media', 'mines', 'browser']; for (let i = 0; i < 24; i++) XP.launch(ids[i % 8], {}, { force: true }); });
  await expect(page.locator('.window')).toHaveCount(24);
  const fits = () => page.evaluate(() => { const s = document.querySelector('.task-strip').getBoundingClientRect(); return [...document.querySelectorAll('.task-strip > *')].every((t) => t.getBoundingClientRect().right <= s.right + 1); });
  expect(await fits()).toBe(true); await expect(page.locator('.task.group').first()).toBeVisible();
  await page.locator('.task.group').first().click(); await expect(page.locator('.menu .menu-item')).toHaveCount(3); await page.keyboard.press('Escape');
  await page.evaluate(() => XP.os.settings.set('groupTaskbar', false)); expect(await fits()).toBe(true);
  for (const how of ['cascade', 'h', 'v']) { await page.evaluate((x) => { const wm = XP.os.wm; if (x === 'cascade') wm.cascadeAll(); else wm.tile(x); }, how); for (const w of await windows(page)) { expect(w.y).toBeGreaterThanOrEqual(0); expect(w.y).toBeLessThan(740); expect(w.x).toBeLessThan(1240); } }
  await page.setViewportSize({ width: 700, height: 480 }); await expect.poll(async () => Math.max(...(await windows(page)).map((w) => w.x))).toBeLessThan(680); for (const w of await windows(page)) { expect(w.y).toBeLessThan(450); expect(w.x).toBeLessThan(680); } expect(await fits()).toBe(true);
});
test('Show Desktop hides everything and brings it back in order', async ({ page }) => {
  await desk(page); await launch(page, 'notepad'); await launch(page, 'cmd'); await page.locator('[title="Show Desktop"]').click(); expect((await windows(page)).every((w) => w.min)).toBe(true);
  await page.locator('[title="Show Desktop"]').click(); expect((await windows(page)).some((w) => w.min)).toBe(false); await expect(page.locator('.window.active .title-text')).toHaveText('Command Prompt');
});
test('Task Manager lists programs, ends one, and warns about unsaved work', async ({ page }) => {
  await desk(page); await launch(page, 'notepad'); await page.locator('.notepad-area').fill('x'); await launch(page, 'calculator'); await launch(page, 'taskmgr');
  await page.locator('.task-row', { hasText: 'Calculator' }).click(); await page.getByRole('button', { name: 'End Task' }).click(); await expect(page.locator('.task-row', { hasText: 'Calculator' })).toHaveCount(0);
  await page.locator('.task-row', { hasText: 'Notepad' }).click(); await page.getByRole('button', { name: 'End Task' }).click(); await page.getByRole('button', { name: 'No', exact: true }).click(); await expect(page.locator('.task-row', { hasText: 'Notepad' })).toHaveCount(1);
  await page.getByRole('button', { name: 'End Task' }).click(); await page.getByRole('button', { name: 'Yes', exact: true }).click(); await expect(page.locator('.notepad-area')).toHaveCount(0);
});
test('a window that sizes itself always opens above the taskbar', async ({ page }) => {
  await page.setViewportSize({ width: 1024, height: 768 }); await desk(page);
  for (let i = 0; i < 9; i++) { await launch(page, 'calculator'); const r = await page.evaluate(() => { const w = XP.os.wm.active; return w.rect.y + w.el.offsetHeight - XP.os.wm.area().h; }); expect(r, `window ${i}`).toBeLessThanOrEqual(0); }
});
test('Task Manager: processes can be ended, and the desktop comes back', async ({ page }) => {
  await desk(page); await launch(page, 'calculator'); const w = await launch(page, 'taskmgr'); await w.getByRole('tab', { name: 'Processes' }).click(); const end = async (n) => { await page.locator('.procs .task-row', { hasText: n }).click(); await page.getByRole('button', { name: 'End Process' }).click(); await page.getByRole('button', { name: 'Yes', exact: true }).click(); }; await end('calc.exe'); await expect(page.locator('.procs .task-row', { hasText: 'calc.exe' })).toHaveCount(0);
  await end('explorer.exe'); await expect(page.locator('#taskbar')).toBeHidden(); await expect(page.locator('#taskbar')).toBeVisible(); await w.getByRole('tab', { name: 'Users' }).click(); await expect(w).toContainText('Active');
});
