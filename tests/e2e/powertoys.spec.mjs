import { test, expect, desk, launch, win, icon } from './helpers.mjs';

const set = (page, all) => page.evaluate((o) => { for (const [k, v] of Object.entries(o)) XP.os.settings.set(k, v); }, all);
const tasks = (page) => page.locator('.task-strip .task').allTextContents();
const onDesk = (page, n) => page.getByRole('toolbar', { name: 'Desktop Manager' }).getByRole('button', { name: new RegExp(`^Desktop ${n},`) });
const picture = (page, name = 'big.jpg', w = 1600, h = 900) => page.evaluate(([n, a, b]) => { const c = document.createElement('canvas'); c.width = a; c.height = b; const x = c.getContext('2d'); x.fillStyle = '#3a7'; x.fillRect(0, 0, a, b); return XP.os.vfs.create('pictures', { name: n, content: c.toDataURL(n.endsWith('.png') ? 'image/png' : 'image/jpeg') }).id; }, [name, w, h]);
const sizeOf = (page, name) => page.evaluate(async (n) => { const f = XP.os.vfs.childNamed('pictures', n); if (!f) return null; const i = new Image(); i.src = f.content; await i.decode(); return [i.naturalWidth, i.naturalHeight, f.content.slice(5, 15)]; }, name);

test('Desktop Manager: four desktops, each with its own windows', async ({ page }) => {
  await desk(page);
  await page.locator('#taskbar .task-strip').click({ button: 'right', position: { x: 400, y: 10 } }); await page.getByRole('menuitem', { name: 'Toolbars' }).hover(); await page.getByRole('menuitemcheckbox', { name: 'Desktop Manager' }).click();
  await launch(page, 'calculator'); await launch(page, 'notepad'); await expect(onDesk(page, 1)).toHaveAccessibleName('Desktop 1, 2 windows');
  await onDesk(page, 2).click(); await expect(onDesk(page, 2)).toHaveAttribute('aria-pressed', 'true'); await expect(page.locator('.window:visible')).toHaveCount(0); expect(await tasks(page)).toEqual([]);
  await launch(page, 'charmap'); expect(await tasks(page)).toEqual(['Character Map']);
  // Alt+Tab, Show Desktop and closing stay on this desktop.
  await page.keyboard.down('Alt'); await page.keyboard.press('Backquote'); await expect(page.getByRole('listbox', { name: 'Switch windows' }).getByRole('option')).toHaveCount(1); await page.keyboard.press('Escape'); await page.keyboard.up('Alt');
  await page.evaluate(() => { XP.os.wm.toggleDesktop(); XP.os.wm.toggleDesktop(); }); await expect(page.locator('.window:visible')).toHaveCount(1);
  await win(page, 'Character Map').getByRole('button', { name: 'Close' }).first().click(); await expect(page.locator('.window:visible')).toHaveCount(0);
  await page.keyboard.press('Control+Alt+1'); expect(await tasks(page)).toEqual(['Calculator', 'Untitled - Notepad']); await expect(page.locator('.window.active')).toContainText('Notepad');
  // A program that is already open brings its desktop with it.
  await launch(page, 'control'); await page.keyboard.press('Control+Alt+3'); await launch(page, 'control'); await expect(onDesk(page, 1)).toHaveAttribute('aria-pressed', 'true');
});

test('Desktop Manager: send a window away, share the taskbar, switch it off', async ({ page }) => {
  await desk(page); await set(page, { deskTools: true }); await launch(page, 'notepad'); await launch(page, 'calculator');
  await page.locator('.task', { hasText: 'Notepad' }).click({ button: 'right' }); await page.getByRole('menuitem', { name: 'Move to Desktop' }).hover(); await page.getByRole('menuitemradio', { name: 'Desktop 4' }).click();
  expect(await tasks(page)).toEqual(['Calculator']); await expect(onDesk(page, 4)).toHaveAccessibleName('Desktop 4, 1 window');
  await page.getByRole('toolbar', { name: 'Desktop Manager' }).click({ button: 'right' }); await page.getByRole('menuitemcheckbox', { name: 'Shared Desktops' }).click();
  await page.locator('.task', { hasText: 'Notepad' }).click(); await expect(onDesk(page, 4)).toHaveAttribute('aria-pressed', 'true'); await expect(page.locator('[data-app="notepad"]')).toBeVisible(); await expect(page.locator('[data-app="calculator"]')).toBeHidden();
  // A question from a window on another desktop is never asked out of sight.
  await page.locator('[data-app="notepad"] textarea').fill('keep me'); await onDesk(page, 1).click(); await page.evaluate(() => { XP.os.wm.windows.find((w) => w.appId === 'notepad').close(); });
  await expect(page.getByRole('button', { name: 'Cancel' })).toBeVisible(); await expect(onDesk(page, 4)).toHaveAttribute('aria-pressed', 'true'); await page.getByRole('button', { name: 'Cancel' }).click();
  await set(page, { deskTools: false }); await expect(page.locator('.window:visible')).toHaveCount(2); await expect(page.locator('.desk-band')).toHaveCount(0);
  expect(await page.evaluate(() => XP.os.wm.windows.every((w) => w.desk === 0))).toBe(true);
});

test('Desktop Manager: the preview shows all four and leaves the real windows alone', async ({ page }) => {
  await desk(page); await set(page, { deskTools: true, deskPapers: ['same', 'night', 'same', 'none'] }); await launch(page, 'tweakui', { tab: 'explorer' });
  await page.getByRole('radio', { name: 'Light arrow' }).check(); await onDesk(page, 2).click(); await launch(page, 'calculator'); await expect(page.locator('#wallpaper')).toHaveAttribute('data-wallpaper', 'night');
  await page.keyboard.press('Control+Alt+0'); const view = page.getByRole('dialog', { name: 'All desktops' }); await expect(view.getByRole('button')).toHaveCount(4); await expect(view.getByRole('button', { name: 'Desktop 2, 1 window, in view' })).toBeFocused();
  await expect(view.locator('.snapshot')).toHaveCount(2); expect(await view.locator('[id], [name]').count()).toBe(0);
  const b = await view.locator('.desk-cell').nth(1).boundingBox(), s = await view.locator('.snapshot').nth(1).boundingBox(); expect(s.x).toBeGreaterThan(b.x); expect(s.x + s.width).toBeLessThan(b.x + b.width);
  await page.keyboard.press('ArrowLeft'); await page.keyboard.press('Enter'); await expect(view).toHaveCount(0); await expect(page.locator('#wallpaper')).toHaveAttribute('data-wallpaper', 'meadow');
  await expect(page.getByRole('radio', { name: 'Light arrow' })).toBeChecked(); // copying a radio button must not clear the real one
  await page.getByRole('button', { name: 'Preview all desktops' }).click(); await page.keyboard.press('Escape'); await expect(view).toHaveCount(0);
  // Display Properties changes the desktop in view.
  await onDesk(page, 2).click(); await set(page, { wallpaper: 'golden' }); await expect(page.locator('#wallpaper')).toHaveAttribute('data-wallpaper', 'golden');
});

test('Desktop Manager: a narrow screen puts every window back within reach', async ({ page }) => {
  await desk(page); await set(page, { deskTools: true }); await onDesk(page, 3).click(); await launch(page, 'notepad'); await onDesk(page, 1).click();
  await page.setViewportSize({ width: 390, height: 780 }); await expect(page.locator('[data-app="notepad"]')).toBeVisible(); await expect(page.locator('.desk-band')).toHaveCount(0);
  await page.setViewportSize({ width: 1280, height: 800 }); await expect(page.locator('.desk-band')).toBeVisible();
});

test('Tweak UI: version, balloons, shortcuts, thumbnails, taskbar groups and Control Panel', async ({ page }) => {
  await desk(page); await launch(page, 'tweakui'); const w = page.locator('[data-app="tweakui"]'), tab = (n) => w.getByRole('tab', { name: n }).click();
  await tab('General'); await w.getByLabel('Show Windows version on desktop').check(); await w.getByLabel('Enable balloon tips').uncheck(); await expect(page.locator('.desk-version')).toHaveCount(0);
  await tab('Explorer'); await w.getByRole('radio', { name: 'None' }).check(); await w.getByLabel('Prefix "Shortcut to" on new shortcuts').uncheck(); await w.getByLabel('Thumbnail size').fill('160');
  await tab('Taskbar'); await w.getByLabel('Group any program with at least 2 windows').check();
  await tab('Control Panel'); await w.getByLabel('Fonts').uncheck(); await w.getByRole('button', { name: 'OK' }).click();
  await expect(page.locator('.desk-version')).toContainText('Windows XP'); await expect(page.locator('#icons .fv-shortcut').first()).toBeHidden();
  await page.evaluate(() => { XP.os.notify({ title: 'Hello', text: 'there' }); XP.os.files.shortcutTo('documents'); }); await expect(page.locator('.balloon')).toHaveCount(0); await expect(icon(page, 'My Documents')).toBeVisible();
  await launch(page, 'notepad'); await page.evaluate(() => XP.launch('notepad', {}, { force: true })); await expect(page.locator('.task.group')).toHaveCount(1);
  await set(page, { controlView: 'classic' }); await launch(page, 'control'); await expect(page.locator('.cp-applet', { hasText: 'Mouse' })).toBeVisible(); await expect(page.locator('.cp-applet', { hasText: 'Fonts' })).toHaveCount(0);
  await picture(page); await set(page, { picturesView: 'thumbnails' }); await launch(page, 'explorer', { folder: 'pictures' }); expect((await page.locator('.mode-thumbnails .fv-icon').first().boundingBox()).width).toBe(160);
});

test('Tweak UI: activation follows the mouse, with and without raising', async ({ page }) => {
  await desk(page); await launch(page, 'notepad'); await launch(page, 'calculator');
  await page.evaluate(() => { const [n, c] = ['notepad', 'calculator'].map((a) => XP.os.wm.windows.find((w) => w.appId === a)); n.setRect({ x: 100, y: 60, w: 500, h: 400 }); c.setRect({ x: 450, y: 100 }); });
  const front = () => page.evaluate(() => XP.os.wm.stack()[0].appId), n = page.locator('[data-app="notepad"]');
  await page.mouse.move(900, 600); await page.mouse.move(200, 300); await page.waitForTimeout(400); await expect(n).not.toHaveClass(/active/);
  await set(page, { hoverFocus: true, hoverRaise: false, hoverDelay: 100 }); await page.mouse.move(900, 600); await page.mouse.move(200, 300); await expect(n).toHaveClass(/active/); expect(await front()).toBe('calculator');
  await page.keyboard.type('hi'); await expect(n.locator('textarea')).toHaveValue('hi');
  await page.mouse.move(600, 200); await expect(page.locator('[data-app="calculator"]')).toHaveClass(/active/); await set(page, { hoverRaise: true }); await page.mouse.move(200, 300); await expect(n).toHaveClass(/active/); expect(await front()).toBe('notepad');
});

test('Alt+Tab can show a picture of each window', async ({ page }) => {
  await desk(page); await set(page, { altTabPreview: true }); await launch(page, 'notepad'); await page.locator('[data-app="notepad"] textarea').fill('seen in the picture'); await launch(page, 'calculator');
  await page.keyboard.down('Alt'); await page.keyboard.press('Backquote'); const shot = page.locator('.switcher-shot .window'); await expect(shot).toHaveCount(1); await expect(shot.locator('textarea')).toHaveValue('seen in the picture');
  const a = await shot.boundingBox(), r = await page.evaluate(() => XP.os.wm.windows.find((w) => w.appId === 'notepad').rect); expect(a.width / a.height).toBeCloseTo(r.w / r.h, 1);
  await page.keyboard.up('Alt'); await expect(page.locator('.window.active')).toContainText('Notepad'); await expect(page.locator('.switcher')).toHaveCount(0);
});

test('Image Resizer: copies that fit, custom sizes, and the original in place', async ({ page }) => {
  await desk(page); const id = await picture(page), small = await picture(page, 'tiny.png', 100, 50); await set(page, { picturesView: 'icons' }); await launch(page, 'explorer', { folder: 'pictures' });
  await page.locator('.explorer .fv-item', { hasText: 'big.jpg' }).click({ button: 'right' }); await page.getByRole('menuitem', { name: 'Resize Pictures' }).click();
  const w = page.locator('[data-app="resizer"]'); await expect(w.getByRole('radio', { name: /^Small/ })).toBeFocused(); await w.getByRole('button', { name: 'OK' }).click(); await expect(w).toHaveCount(0); expect(await sizeOf(page, 'big (Small).jpg')).toEqual([640, 360, 'image/jpeg']);
  await launch(page, 'resizer', { files: [id, small] }); await expect(w).toContainText('2 pictures'); await w.getByRole('button', { name: 'Advanced' }).click();
  await w.getByLabel('Width in pixels').fill('0'); await w.getByRole('button', { name: 'OK' }).click(); await expect(page.getByText('between 1 and 4000')).toBeVisible(); await page.keyboard.press('Enter');
  await w.getByLabel('Width in pixels').fill('300'); await w.getByLabel('Height in pixels').fill('300'); await w.getByRole('button', { name: 'OK' }).click(); await expect(w).toHaveCount(0);
  expect(await sizeOf(page, 'big (Custom).jpg')).toEqual([300, 169, 'image/jpeg']); expect(await sizeOf(page, 'tiny (Custom).png')).toEqual([100, 50, 'image/png;']);
  await launch(page, 'resizer', { files: [id] }); await w.getByRole('radio', { name: /^Handheld/ }).check(); await w.getByLabel(/Resize the original/).check(); await w.getByRole('button', { name: 'OK' }).click(); await expect(w).toHaveCount(0); expect(await sizeOf(page, 'big.jpg')).toEqual([240, 135, 'image/jpeg']);
});

test('Open Command Window Here, and the Address toolbar', async ({ page }) => {
  await desk(page); await page.evaluate(() => XP.os.vfs.mkdir('desktop', 'Plans')); await icon(page, 'Plans').click({ button: 'right' }); await page.getByRole('menuitem', { name: 'Open Command Window Here' }).click(); await expect(page.locator('[data-app="cmd"]')).toContainText('Desktop\\Plans>');
  await set(page, { addressBar: true }); const a = page.locator('.address-band').getByLabel('Address'); await a.fill('calc'); await a.press('Enter'); await expect(page.locator('[data-app="calculator"]')).toBeVisible(); await expect(a).toHaveValue('');
  await a.fill('no such thing'); await a.press('Enter'); await expect(page.getByText('Windows cannot find "no such thing"')).toBeVisible();
});

test('Desktops come back after Hibernate', async ({ page }) => {
  await desk(page); await set(page, { deskTools: true }); await onDesk(page, 2).click(); await launch(page, 'notepad'); await onDesk(page, 1).click(); await launch(page, 'calculator');
  const kept = await page.evaluate(async () => { const { noteSession, openSession } = await import('/js/core/session.js'), list = noteSession(XP.os.wm)(); XP.os.wm.windows.slice().forEach((w) => w.destroy()); openSession(list, XP.os); return XP.os.wm.windows.map((w) => [w.appId, w.desk, w.el.hidden]).sort(); });
  expect(kept).toEqual([['calculator', 0, false], ['notepad', 1, true]]);
});
