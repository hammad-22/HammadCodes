import { test, expect, desk, launch, windows, icon, drag } from './helpers.mjs';

test('boot, welcome, desktop: first visit opens About Me', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('html')).toHaveAttribute('data-state', 'boot');
  await expect(page.locator('html')).toHaveAttribute('data-state', 'welcome', { timeout: 8000 });
  await page.getByRole('button', { name: /Hammad Shahid/ }).click();
  await expect(page.locator('html')).toHaveAttribute('data-state', 'desktop');
  await expect(page.locator('.window.active .title-text')).toHaveText('About Me');
  await expect(page.locator('.balloon')).toContainText('Welcome to Windows XP');
});
test('boot can be skipped with a key, and hammering keys and clicks logs in once', async ({ page }) => {
  await page.goto('/');
  await page.keyboard.press('Space');
  await expect(page.locator('html')).toHaveAttribute('data-state', 'welcome');
  await page.locator('.login-user').dblclick();
  await expect(page.locator('html')).toHaveAttribute('data-state', 'desktop');
  expect((await windows(page)).length).toBe(1);
});
test('boot is shorter on later visits', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('xp.settings', '{"visits":4}'));
  await page.goto('/');
  await expect(page.locator('html')).toHaveAttribute('data-state', 'welcome', { timeout: 2600 });
});
test('log off, sign in, restart and turn off', async ({ page }) => {
  await desk(page);
  await launch(page, 'notepad');
  await page.click('#start-button'); await page.getByRole('button', { name: 'Log Off' }).or(page.getByRole('menuitem', { name: 'Log Off' })).first().click();
  await page.locator('.power-option', { hasText: 'Log Off' }).click();
  await expect(page.locator('html')).toHaveAttribute('data-state', 'welcome');
  expect((await windows(page)).length).toBe(0);
  await page.locator('.login-user').click();
  await expect(page.locator('html')).toHaveAttribute('data-state', 'desktop');
  await page.evaluate(() => { XP.os.shell.restart(); });
  await expect(page.locator('html')).toHaveAttribute('data-state', 'boot');
  await page.keyboard.press('Enter');
  await page.locator('.login-user').click();
  await expect(page.locator('html')).toHaveAttribute('data-state', 'desktop');
  await page.evaluate(() => { XP.os.shell.shutDown(); });
  await expect(page.locator('html')).toHaveAttribute('data-state', 'halted');
  await page.locator('.power-on').click();
  await expect(page.locator('html')).toHaveAttribute('data-state', 'boot');
});
test('unsaved work can stop a shutdown', async ({ page }) => {
  await desk(page);
  await launch(page, 'notepad');
  await page.locator('.notepad-area').fill('draft');
  await page.evaluate(() => { XP.os.shell.shutDown(); });
  await page.getByRole('button', { name: 'Cancel' }).click();
  await expect(page.locator('html')).toHaveAttribute('data-state', 'desktop');
  await expect(page.locator('.notepad-area')).toHaveValue('draft');
});
test('Start menu: opens, flies out, launches, closes on Escape and outside click', async ({ page }) => {
  await desk(page);
  await page.click('#start-button');
  await expect(page.locator('.start-menu')).toBeVisible();
  await page.getByText('All Programs').click();
  await page.locator('.menu-item', { hasText: 'Games' }).click();
  await page.locator('.menu-item', { hasText: 'Minesweeper' }).click();
  await expect(page.locator('.window.active .title-text')).toHaveText('Minesweeper');
  await expect(page.locator('.start-menu')).toBeHidden();
  await page.click('#start-button'); await page.keyboard.press('Escape'); await expect(page.locator('.start-menu')).toBeHidden();
  await page.click('#start-button'); await page.mouse.click(900, 200); await expect(page.locator('.start-menu')).toBeHidden();
  await page.click('#start-button'); await page.click('#start-button'); await expect(page.locator('.start-menu')).toBeHidden();
});
test('every Start menu entry works', async ({ page }) => {
  await desk(page);
  await page.click('#start-button');
  const n = await page.locator('.start-menu .sm-item').count();
  expect(n).toBeGreaterThan(12);
  for (let i = 0; i < n; i++) {
    if (!(await page.locator('.start-menu').isVisible())) await page.click('#start-button');
    const it = page.locator('.start-menu .sm-item').nth(i), name = await it.innerText();
    if (/All Programs|Recent/.test(name)) continue; // these open menus
    await it.click();
    await expect(page.locator('.window.active'), name).toBeVisible();
    await page.evaluate(() => XP.os.wm.windows.slice().forEach((w) => w.destroy()));
  }
});
test('Run and Search', async ({ page }) => {
  await desk(page);
  await launch(page, 'run'); await page.keyboard.type('calc'); await page.keyboard.press('Enter');
  await expect(page.locator('.window.active .title-text')).toHaveText('Calculator');
  await launch(page, 'run'); await page.keyboard.type('nonsense<b>'); await page.keyboard.press('Enter');
  await expect(page.getByRole('alertdialog')).toContainText('nonsense<b>'); await page.keyboard.press('Enter');
  await page.evaluate(() => XP.os.wm.windows.slice().forEach((w) => w.destroy()));
  await launch(page, 'search'); await page.keyboard.type('resume');
  await expect(page.locator('.result').first()).toContainText(/Resume/);
  await page.locator('.result').first().click();
  await expect(page.locator('.window.active .title-text')).toContainText('Resume');
});
test('clock opens a calendar that changes month', async ({ page }) => {
  await desk(page);
  await page.click('#clock');
  const head = page.locator('.cal-head'); const was = await head.innerText();
  await page.getByRole('button', { name: 'Next month' }).click();
  expect(await head.innerText()).not.toBe(was);
  await page.keyboard.press('Escape'); await expect(page.locator('.calendar')).toBeHidden();
});
test('volume and mute work and persist', async ({ page }) => {
  await desk(page);
  await page.locator('#tray-volume').click();
  const r = page.locator('.tray-popup input[type=range]'); await r.focus(); await page.keyboard.press('Home');
  expect(await page.evaluate(() => XP.soundState().level)).toBe(0);
  await page.keyboard.press('End');
  await page.locator('.tray-popup input[type=checkbox]').check();
  expect(await page.evaluate(() => XP.soundState().level)).toBe(0);
  await page.reload();
  expect(await page.evaluate(() => [XP.os.settings.get('muted'), XP.os.settings.get('volume')])).toEqual([true, 1]);
});
test('sound waits for a gesture, then unlocks', async ({ page }) => {
  await desk(page);
  expect(await page.evaluate(() => XP.soundState().unlocked)).toBe(false);
  await page.mouse.click(700, 400);
  await expect.poll(() => page.evaluate(() => XP.soundState().state)).toBe('running');
});
test('core.sys crashes the system and it always recovers', async ({ page }) => {
  await desk(page);
  await launch(page, 'notepad');
  const crash = () => page.evaluate(() => XP.os.files.open(XP.os.vfs.get('core-sys')));
  await crash(); await crash(); await expect(page.locator('#crash')).toHaveCount(1);
  await page.waitForTimeout(450); await page.keyboard.press('a');
  await expect(page.locator('#crash')).toHaveCount(0); await expect(page.locator('.window')).toHaveCount(1);
  await crash(); await expect(page.locator('#crash')).toHaveCount(1); await expect(page.locator('#crash')).toHaveCount(0, { timeout: 15000 });
});
test('screen saver starts from Display Properties and any key ends it', async ({ page }) => {
  await desk(page);
  for (const id of ['logo', 'bokeh', 'stars', 'pipes', 'blank', 'marquee', 'pictures', 'mystify', 'starfield', 'flowerbox', 'flying', 'text3d', 'beziers']) { await page.evaluate((i) => XP.os.saver.start(i), id); await expect(page.locator('#screensaver')).toBeVisible(); await page.waitForTimeout(700); await page.keyboard.press('a'); await expect(page.locator('#screensaver')).toHaveCount(0); }
});
test('theme, wallpaper and reset', async ({ page }) => {
  await desk(page);
  await launch(page, 'display', { tab: 'desktop' });
  await page.locator('.pick', { hasText: 'Golden Hour' }).click(); await page.getByRole('tab', { name: 'Appearance' }).click(); await page.getByLabel('Color scheme:').selectOption('graphite');
  await page.getByRole('button', { name: 'Apply' }).click();
  await expect(page.locator('#wallpaper')).toHaveAttribute('data-wallpaper', 'golden'); await expect(page.locator('html')).toHaveAttribute('data-theme', 'graphite');
  await page.reload(); await expect(page.locator('html')).toHaveAttribute('data-theme', 'graphite');
  await launch(page, 'display', { tab: 'desktop' }); await page.locator('.pick', { hasText: 'Safelight' }).click(); await page.getByRole('button', { name: 'Cancel' }).click();
  await expect(page.locator('#wallpaper')).toHaveAttribute('data-wallpaper', 'golden');
  await launch(page, 'display', { tab: 'settings' }); await page.getByRole('button', { name: 'Advanced' }).click(); await page.getByRole('button', { name: 'Reset Windows...' }).click(); await page.getByRole('button', { name: 'Yes', exact: true }).or(page.getByRole('button', { name: 'Reset', exact: true })).click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'harbor');
});
test('uploading a wallpaper: a picture works and a text file is refused', async ({ page }) => {
  await desk(page);
  const png = await page.evaluate(() => { const c = document.createElement('canvas'); c.width = c.height = 32; c.getContext('2d').fillRect(0, 0, 9, 9); return c.toDataURL().split(',')[1]; });
  await launch(page, 'display', { tab: 'desktop' });
  let [f] = await Promise.all([page.waitForEvent('filechooser'), page.getByRole('button', { name: 'Browse...' }).click()]);
  await f.setFiles({ name: 'x.png', mimeType: 'image/png', buffer: Buffer.from(png, 'base64') });
  await page.getByRole('button', { name: 'Apply' }).click();
  await expect(page.locator('#wallpaper')).toHaveAttribute('data-wallpaper', 'custom');
  [f] = await Promise.all([page.waitForEvent('filechooser'), page.getByRole('button', { name: 'Browse...' }).click()]);
  await f.setFiles({ name: 'x.png', mimeType: 'image/png', buffer: Buffer.from('not a picture') });
  await expect(page.getByRole('alertdialog')).toBeVisible();
});
test('keyboard: shortcuts for windows and system', async ({ page }) => {
  await desk(page);
  await launch(page, 'notepad'); await launch(page, 'calculator');
  await page.keyboard.down('Alt'); await page.keyboard.press('Backquote'); await expect(page.locator('.switcher')).toBeVisible(); await page.keyboard.up('Alt');
  await expect(page.locator('.window.active .title-text')).toContainText('Notepad');
  await page.keyboard.press('Control+Alt+m'); await expect(page.locator('.window.active .title-text')).toHaveText('Calculator');
  await page.keyboard.press('Control+Alt+q'); expect((await windows(page)).length).toBe(1);
  await page.keyboard.press('Control+Alt+s'); await expect(page.locator('.start-menu')).toBeVisible(); await page.keyboard.press('Escape');
  await page.keyboard.press('Control+Alt+t'); await expect(page.locator('.window.active .title-text')).toHaveText('Windows Task Manager');
  await page.keyboard.press('Control+Alt+r'); await expect(page.locator('.window.active .title-text')).toHaveText('Run');
});
test('opens an app from the address, and ignores unknown ones', async ({ page }) => {
  await desk(page, { url: '/?open=resume' });
  await expect(page.locator('.window.active .title-text')).toContainText('Resume');
  await page.goto('/?open=__proto__'); await expect(page.locator('html')).toHaveAttribute('data-state', 'boot');
});
test('single and double click on desktop icons', async ({ page }) => {
  await desk(page);
  await icon(page, 'Resume').click(); await page.waitForTimeout(100); expect((await windows(page)).length).toBe(0);
  await icon(page, 'Resume').dblclick(); await expect(page.locator('.window.active .title-text')).toContainText('Resume');
});
test('the screen saver starts after the wait, and not while music plays', async ({ page }) => {
  await page.clock.install(); await desk(page); await page.evaluate(() => { XP.os.settings.set('screensaver', 'logo'); XP.os.settings.set('screensaverWait', 1); }); await page.mouse.move(600, 300);
  await page.clock.fastForward(30_000); await expect(page.locator('#screensaver')).toHaveCount(0); await page.clock.runFor(45_000); await expect(page.locator('#screensaver')).toHaveCount(1); await page.keyboard.press('a'); await expect(page.locator('#screensaver')).toHaveCount(0);
  await launch(page, 'media'); await page.locator('.mp-play').click(); await page.clock.runFor(70_000); await expect(page.locator('#screensaver')).toHaveCount(0);
});
test('the clock is right again after the computer sleeps', async ({ page }) => {
  await page.clock.install({ time: new Date('2026-05-04T10:00:00') }); await desk(page); await expect(page.locator('#clock')).toContainText('10:00'); await page.clock.setSystemTime(new Date('2026-05-04T15:42:00')); await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange'))); await expect(page.locator('#clock')).toContainText('3:42');
});
test('it is called Windows XP everywhere, with no trace of the old name', async ({ page }) => {
  await page.goto('/'); await expect(page.getByRole('img', { name: 'Microsoft Windows XP' })).toBeVisible(); await expect(page).toHaveTitle('Hammad Shahid | Windows XP'); await page.keyboard.press('Space'); await expect(page.locator('.welcome-left')).toContainText('To begin, click your user name'); await page.locator('.login-user').click(); await expect(page.locator('html')).toHaveAttribute('data-state', 'desktop');
  for (const id of ['about', 'help', 'display', 'cmd', 'browser', 'media', 'taskmgr', 'projects']) { const w = await launch(page, id); for (const t of await w.locator('.tab').all()) { await t.click(); expect(await w.innerText(), id).not.toMatch(/hammad ?os/i); } expect(await w.innerText(), id).not.toMatch(/hammad ?os/i); }
});
test('XP pointers load and are used', async ({ page }) => {
  await desk(page); await launch(page, 'notepad'); const cur = (s) => page.locator(s).first().evaluate((e) => getComputedStyle(e).cursor);
  expect(await cur('#desktop')).toContain('cursors/arrow'); expect(await cur('.window.active .edge-e')).toContain('cursors/ew'); expect(await cur('.window.active .edge-nw')).toContain('cursors/nwse'); expect(await cur('.notepad-area')).toContain('cursors/text'); expect(await cur('#start-button')).toContain('cursors/arrow');
  const all = await page.evaluate(async () => { const s = [...document.styleSheets].find((x) => x.href?.includes('cursors')); const urls = [...new Set([...s.cssRules].flatMap((r) => r.cssText.match(/[\w@]+\.png/g) || []))].filter((u) => u !== 'x.png'); return Promise.all(urls.map(async (u) => [u, (await fetch(`assets/cursors/${u}`)).status])); });
  expect(all.length).toBe(26); for (const [u, s] of all) expect(s, u).toBe(200);
});
test('selection is dotted: the drag box and the focused icon label', async ({ page }) => {
  await desk(page); await page.locator('#icons .fv-item').first().click(); const n = page.locator('#icons .fv-item[aria-selected=true] .fv-name'); expect(await n.evaluate((e) => { const c = getComputedStyle(e); return `${c.outlineStyle} ${c.outlineWidth}`; })).toBe('dotted 1px');
  await page.mouse.move(420, 330); await page.mouse.down(); await page.mouse.move(200, 160, { steps: 4 }); const m = page.locator('.marquee'); expect(await m.evaluate((e) => { const c = getComputedStyle(e); return [c.backgroundColor, /repeating-linear-gradient/.test(c.backgroundImage)]; })).toEqual(['rgba(0, 0, 0, 0)', true]); await page.mouse.up();
});

test('pin to the Start menu and Quick Launch, and remove from the list', async ({ page }) => {
  await desk(page); const item = (id) => page.locator(`.start-menu .sm-item[data-app="${id}"]`), pick = (t) => page.locator('.menu .menu-item', { hasText: t }).click(), quick = page.locator('.quick-app'); await expect(quick).toHaveCount(2);
  await page.click('#start-button'); await item('paint').click({ button: 'right' }); await pick('Pin to Start menu'); await expect(page.locator('.sm-left .sm-item').nth(3)).toContainText('Paint'); await item('solitaire').click({ button: 'right' }); await pick('Remove from This List'); await expect(item('solitaire')).toHaveCount(0);
  await item('paint').click({ button: 'right' }); await pick('Add to Quick Launch'); await expect(quick).toHaveCount(3); await item('paint').click({ button: 'right' }); await pick('Unpin'); await page.keyboard.press('Escape'); await quick.nth(2).click(); await expect(page.locator('.window.active .title-text')).toContainText('Paint'); await quick.nth(2).click({ button: 'right' }); await pick('Remove from Quick Launch'); await expect(quick).toHaveCount(2);
  await page.click('#start-button'); await page.locator('.sm-all').click(); await page.locator('.menu .menu-item', { hasText: 'Accessories' }).click(); await page.locator('.menu .menu-item', { hasText: 'Calculator' }).click({ button: 'right' }); await pick('Send to Desktop'); await expect(page.locator('#icons .fv-name', { hasText: 'Calculator' })).toHaveCount(1); await page.keyboard.press('Escape'); await launch(page, 'solitaire'); await page.click('#start-button'); await expect(item('solitaire')).toBeVisible();
});
test('the marquee screen saver takes its own text', async ({ page }) => {
  await desk(page); await launch(page, 'display', { tab: 'saver' }); const setup = page.getByRole('button', { name: 'Settings', exact: true }); await expect(setup).toBeDisabled(); await page.getByLabel('Screen saver:').selectOption('marquee'); await setup.click(); await page.getByLabel('Text to show:').fill('Hello'); await page.getByRole('button', { name: 'OK', exact: true }).last().click(); expect(await page.evaluate(() => XP.os.settings.get('marqueeText'))).toBe('Hello');
});
test('taskbar: unlock, drag taller, lock again; desktop icons hide', async ({ page }) => {
  await desk(page); const bar = page.locator('#taskbar'), tall = async () => (await bar.boundingBox()).height, at = async () => { const b = await bar.boundingBox(); return [b.x + 700, b.y + 15]; }, pick = async (...names) => { await page.mouse.click(...(await at()), { button: 'right' }); for (const n of names) await page.locator('.menu .menu-item', { hasText: n }).click(); };
  await expect(page.locator('.bar-edge')).toBeHidden(); await pick('Lock the Taskbar'); const b = await bar.boundingBox(); await drag(page, [500, b.y - 1], [500, b.y - 31]); expect(await tall()).toBe(60);
  for (let i = 0; i < 9; i++) await launch(page, ['notepad', 'cmd', 'paint', 'mines', 'calculator', 'help', 'charmap', 'wordpad', 'media'][i]); const rows = await page.locator('.task').evaluateAll((l) => l.map((e) => e.getBoundingClientRect()).every((r) => r.bottom <= innerHeight && r.right <= innerWidth)); expect(rows).toBe(true); await expect(page.locator('.task')).toHaveCount(9);
  await page.evaluate(() => { const w = XP.os.wm.windows.at(-1); w.maximize?.(); XP.os.wm.windows.slice().forEach((x) => x.destroy()); }); await page.locator('.tray').click({ position: { x: 1, y: 50 } }); await page.evaluate(() => XP.os.settings.set('taskbarRows', 1)); expect(await tall()).toBe(30); await pick('Lock the Taskbar'); await expect(page.locator('.bar-edge')).toBeHidden();
  await page.mouse.click(700, 300, { button: 'right' }); await page.locator('.menu .menu-item', { hasText: 'Arrange' }).click(); await page.locator('.menu .menu-item', { hasText: 'Show Desktop Icons' }).click(); await expect(icon(page, 'Resume')).toBeHidden();
});
test('Desktop Cleanup Wizard moves checked shortcuts; the tour runs to the end', async ({ page }) => {
  await desk(page); await launch(page, 'unused'); await page.getByRole('button', { name: 'Next' }).click(); await page.getByLabel('Paint').check(); await page.getByRole('button', { name: 'Next' }).click(); await expect(page.locator('.wizard li')).toHaveText(['Paint']); await page.getByRole('button', { name: 'Finish' }).click(); await expect(icon(page, 'Paint')).toHaveCount(0); await expect(icon(page, 'Unused Desktop Shortcuts')).toBeVisible();
  await launch(page, 'tour'); await expect(page.locator('.tour-page')).not.toContainText('null'); for (const t of ['See the work', 'Find your way', 'Take a break', 'Make it yours']) { await page.keyboard.press('Enter'); await expect(page.locator('.tour-page h2')).toContainText(t); } await page.getByRole('button', { name: 'Finish' }).click(); await expect(page.locator('.tour')).toHaveCount(0);
});
test('the Turn off box has no title bar or taskbar button and grays everything behind it', async ({ page }) => {
  await desk(page); await launch(page, 'calculator'); await page.evaluate(() => { XP.os.shell.powerDialog(); }); await expect(page.locator('.power-dialog')).toBeVisible(); await expect(page.locator('.power-dialog .titlebar')).toBeHidden(); await expect(page.locator('.task')).toHaveCount(1); await expect.poll(() => page.locator('.window', { hasText: 'Calculator' }).first().evaluate((e) => getComputedStyle(e).filter)).toContain('grayscale(1)'); await page.keyboard.press('Escape'); await expect(page.locator('.power-dialog')).toHaveCount(0); await expect(page.locator('.window.active .title-text')).toHaveText('Calculator');
});
test('the boot screen shows before any script has arrived, and the wait counts toward the boot time', async ({ page }) => {
  let release; const gate = new Promise((r) => { release = r; });
  await page.route('**/js/main.js', async (r) => { await gate; await r.continue(); });
  await page.goto('/', { waitUntil: 'commit' });
  await expect(page.locator('#screen .brand')).toBeVisible(); await expect(page.locator('#screen .boot-bar')).toBeVisible(); await expect(page.locator('.boot-skip')).toHaveCount(0);
  await page.locator('#screen .brand').evaluate((el) => { el.dataset.same = '1'; }); await page.waitForTimeout(3200); const t = Date.now(); release();
  await expect(page.locator('html')).toHaveAttribute('data-state', 'welcome', { timeout: 8000 }); expect(Date.now() - t).toBeLessThan(2000);
});
test('Contact Me is as tall as what it holds', async ({ page }) => {
  await desk(page); await launch(page, 'contact'); const gap = await page.locator('.window.active').evaluate((w) => w.querySelector('.contact').getBoundingClientRect().bottom - w.querySelector('.contact fieldset').getBoundingClientRect().bottom); expect(gap).toBeLessThan(30);
});
