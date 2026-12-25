import { test, expect, desk, launch } from './helpers.mjs';

/** A tiny real WAV file. */
function wav(seconds = 0.1) { const n = Math.floor(8000 * seconds), b = Buffer.alloc(44 + n * 2); b.write('RIFF', 0); b.writeUInt32LE(36 + n * 2, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22); b.writeUInt32LE(8000, 24); b.writeUInt32LE(16000, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(n * 2, 40); for (let i = 0; i < n; i++) b.writeInt16LE(Math.round(Math.sin(i / 3) * 8000), 44 + i * 2); return b; }
const get = (page, k) => page.evaluate((key) => XP.os.settings.get(key), k);
const active = (page) => page.locator('section.window.active');

test('Control Panel: categories, tasks, classic view, back', async ({ page }) => {
  await desk(page); await page.click('#start-button'); await page.locator('.sm-right .sm-item', { hasText: 'Control Panel' }).click(); const w = active(page);
  await w.getByRole('button', { name: 'Appearance and Themes' }).click(); await expect(w.locator('.title-text')).toHaveText('Appearance and Themes'); await w.getByRole('button', { name: 'Choose a screen saver' }).click();
  await expect(active(page).getByRole('tab', { name: 'Screen Saver' })).toHaveAttribute('aria-selected', 'true'); await page.keyboard.press('Escape');
  await page.getByRole('button', { name: 'Switch to Classic View' }).click(); await expect(page.locator('.cp-applet')).toHaveCount(14); expect(await get(page, 'controlView')).toBe('classic');
});
test('every Control Panel task opens a window', async ({ page }) => {
  await desk(page); await launch(page, 'control');
  for (let c = 0; c < 6; c++) { await page.locator('.cp-cats button').nth(c).click(); const n = await page.locator('.cp-tasks button').count(); for (let i = 0; i < n; i++) { await page.locator('.cp-tasks button').nth(i).click(); await expect.poll(() => page.evaluate(() => XP.os.wm.active.appId)).not.toBe('control'); await page.evaluate(() => XP.os.wm.active.destroy()); } await page.locator('.task-pane').getByRole('button', { name: 'All categories' }).click(); }
});
test('Sounds: Apply waits, No Sounds silences, a file of your own is kept, Default clears it', async ({ page }) => {
  await desk(page); await launch(page, 'sounds'); const w = active(page), apply = w.getByRole('button', { name: 'Apply' });
  await expect(apply).toBeDisabled(); await w.getByLabel('Sound scheme:').selectOption('none'); expect(await get(page, 'silentSounds')).toEqual([]); await apply.click(); expect((await get(page, 'silentSounds')).length).toBe(15);
  expect(await page.evaluate(() => XP.os.play('error'))).toBe(false); await w.getByLabel('Sound scheme:').selectOption('default'); await apply.click(); expect(await page.evaluate(() => XP.os.play('error'))).toBe(true);
  await w.getByRole('option', { name: 'Default Beep' }).click(); const pick = page.waitForEvent('filechooser'); await w.getByRole('button', { name: 'Browse...' }).click(); await (await pick).setFiles({ name: 'my beep.wav', mimeType: 'audio/wav', buffer: wav() }); await expect(w.locator('.cp-sound')).toContainText('my beep.wav');
  await page.goto('/?boot=skip'); await launch(page, 'sounds'); await active(page).getByRole('option', { name: 'Default Beep' }).click(); await expect(active(page).locator('.cp-sound')).toContainText('my beep.wav');
  await active(page).getByLabel('Sound scheme:').selectOption('default'); await expect(active(page).locator('.cp-sound')).toHaveText('');
});
test('Sounds: several files find their events by name, and a bad file is refused', async ({ page }) => {
  await desk(page); await launch(page, 'sounds'); let pick = page.waitForEvent('filechooser'); await active(page).getByRole('button', { name: 'Browse...' }).click();
  await (await pick).setFiles([['Windows XP Startup.wav', wav()], ['Windows XP Critical Stop.wav', wav()], ['Windows XP Logon Sound.wav', wav()], ['Windows XP Start.wav', wav()], ['Windows XP Hardware Remove.wav', wav()], ['holiday.wav', wav()], ['Windows XP Balloon.wav', Buffer.from('not a sound')]].map(([name, buffer]) => ({ name, mimeType: 'audio/wav', buffer })));
  await expect(active(page)).toContainText('holiday.wav: no matching event'); await expect(active(page)).toContainText('Windows XP Balloon.wav: not a sound'); await page.keyboard.press('Enter');
  for (const [event, file] of [['Start Windows', 'Startup'], ['Critical Stop', 'Critical'], ['Windows Logon', 'Logon'], ['Start Navigation', 'XP Start.wav'], ['Device Disconnect', 'Hardware Remove']]) { await active(page).getByRole('option', { name: event, exact: true }).click(); await expect(active(page).locator('.cp-sound')).toContainText(file); }
});
test('every sound renders: audible, not clipped, and it ends', async ({ page }) => {
  await desk(page); const bad = await page.evaluate(async () => { const m = await import('/js/core/sound.js'), out = []; for (const n of m.SOUND_NAMES) { const d = await m.renderSound(n, 7, 22050); let peak = 0, end = 0; d.forEach((v, i) => { const a = Math.abs(v); peak = Math.max(peak, a); if (a > 0.003) end = i / 22050; }); if (!(peak > 0.02 && peak < 0.95 && end < 6)) out.push([n, peak, end]); } return out; }); expect(bad).toEqual([]);
});
test('Mouse: Black pointers and trails apply and go back', async ({ page }) => {
  await desk(page); await launch(page, 'mouse'); const w = active(page), cur = () => page.evaluate(() => document.documentElement.style.getPropertyValue('--cur-arrow').slice(0, 14)); await w.locator('select').selectOption('black'); expect(await cur()).toBe(''); await w.getByRole('button', { name: 'Apply' }).click(); await expect.poll(cur).toBe('url(data:image');
  await w.getByRole('tab', { name: 'Pointer Options' }).click(); await w.getByLabel('Display pointer trails').check(); await w.getByRole('button', { name: 'Apply' }).click(); await expect(page.locator('.pointer-trail')).toHaveCount(7);
  await page.evaluate(() => { XP.os.settings.set('pointerScheme', 'xp'); XP.os.settings.set('pointerTrails', false); }); expect(await cur()).toBe(''); await expect(page.locator('.pointer-trail')).toHaveCount(0);
});
test('User Accounts: the picture shows on Start and Welcome, own photo survives a reload', async ({ page }) => {
  await desk(page); await launch(page, 'users'); await page.getByRole('radio', { name: 'Robot' }).click(); await page.getByRole('button', { name: 'Change Picture' }).click(); expect(await get(page, 'userPicture')).toBe('robot'); await page.click('#start-button'); await expect(page.locator('.sm-head .avatar.photo svg')).toBeVisible(); await page.keyboard.press('Escape');
  const pick = page.waitForEvent('filechooser'); await page.getByRole('button', { name: 'Browse for more pictures' }).click(); await (await pick).setFiles('assets/cursors/hand@2x.png'); await expect.poll(() => get(page, 'userPicture')).toBe('own'); await page.goto('/'); await page.keyboard.press('Enter'); await expect(page.locator('.login-user .avatar img')).toBeVisible();
});
test('Taskbar: auto-hide, Quick Launch, clock and time zone', async ({ page }) => {
  await desk(page); const top = () => page.evaluate(() => Math.round(innerHeight - document.getElementById('taskbar').getBoundingClientRect().top)); await launch(page, 'taskbar'); const w = active(page);
  await w.getByLabel('Auto-hide the taskbar').check(); await w.getByLabel('Show Quick Launch').uncheck(); await w.getByLabel('Show the clock').uncheck(); await w.getByRole('button', { name: 'OK' }).click();
  await page.mouse.click(700, 300); await expect.poll(top).toBe(3); await expect(page.locator('#clock')).toBeHidden(); await expect(page.locator('[title="Show Desktop"]')).toBeHidden(); await page.mouse.move(500, await page.evaluate(() => innerHeight - 1)); await expect.poll(top).toBe(30);
  await page.evaluate(() => { XP.os.settings.set('autoHide', false); XP.os.settings.set('showClock', true); XP.os.settings.set('timeZone', 'Asia/Karachi'); }); const want = await page.evaluate(() => new Date().toLocaleTimeString([], { hour: 'numeric', minute: '2-digit', timeZone: 'Asia/Karachi' })); await expect(page.locator('#clock')).toHaveText(want);
  await page.locator('#clock').click({ button: 'right' }); await page.getByRole('menuitem', { name: 'Adjust Date/Time' }).click(); await expect(active(page).locator('.title-text')).toHaveText('Date and Time Properties');
});

test('Accessibility: larger text, no animations, ToggleKeys and SoundSentry', async ({ page }) => {
  await desk(page); const size = () => page.evaluate(() => getComputedStyle(document.querySelector('.window.active .tab')).fontSize); await page.evaluate(() => XP.launch('access')); expect(await size()).toBe('11px');
  await page.getByRole('tab', { name: 'Display' }).click(); await page.getByLabel('Font size:').selectOption('xlarge'); await page.getByLabel('Turn off animations').check(); await page.getByRole('tab', { name: 'Keyboard' }).click(); await page.getByLabel('Use ToggleKeys').check(); await page.getByRole('tab', { name: 'Sound', exact: true }).click(); await page.getByLabel('Use SoundSentry').check(); expect(await size()).toBe('11px');
  await page.getByRole('button', { name: 'Apply' }).click(); expect(await size()).toBe('15px'); expect(await page.evaluate(() => [document.documentElement.hasAttribute('data-calm'), XP.os.settings.get('toggleKeys')])).toEqual([true, true]);
  await page.keyboard.press('CapsLock'); await expect(page.locator('.window.active')).toHaveClass(/sentry/); await expect(page.locator('.window.active')).not.toHaveClass(/sentry/);
  await page.reload(); await expect(page.locator('html')).toHaveAttribute('data-font', 'xlarge'); await page.evaluate(() => XP.launch('display', { tab: 'look' })); await page.getByLabel('Font size:').selectOption('normal'); await page.getByRole('button', { name: 'OK' }).click(); await expect(page.locator('html')).not.toHaveAttribute('data-font');
});

test('High Contrast: every program reads as white on black, and turning it off brings the old style back', async ({ page }) => {
  test.setTimeout(90000); await desk(page); await page.evaluate(() => XP.launch('access', { tab: 'display' })); await page.getByLabel('Use High Contrast').check(); await page.getByRole('button', { name: 'OK' }).click(); await expect(page.locator('html')).toHaveAttribute('data-contrast', 'black');
  const bad = await page.evaluate(async () => {
    const out = [], lum = (c) => { const v = c.match(/[\d.]+/g).slice(0, 3).map((x) => { x /= 255; return x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4; }); return 0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2]; };
    for (const id of ['about', 'resume', 'projects', 'contact', 'explorer', 'run', 'search', 'help', 'taskmgr', 'display', 'notepad', 'wordpad', 'calculator', 'browser', 'media', 'volume', 'recorder', 'osk', 'mail', 'compose', 'addresses', 'tour', 'restore', 'programs', 'fonts', 'printers', 'addprinter', 'netstatus', 'tasks', 'addtask', 'access', 'control', 'sounds', 'mouse', 'users', 'datetime', 'taskbar', 'system', 'msinfo', 'moviemaker']) {
      const w = XP.launch(id, {}, { force: true }); await new Promise((r) => setTimeout(r, 50)); const seen = new Set();
      const walk = document.createTreeWalker(w.el, NodeFilter.SHOW_TEXT);
      while (walk.nextNode()) {
        const el = walk.currentNode.parentElement; if (!walk.currentNode.data.trim() || el.closest('svg, option, .look-sample, .visually-hidden') || !el.getClientRects().length) continue;
        let b = el; while (b && /rgba\(0, 0, 0, 0\)|transparent/.test(getComputedStyle(b).backgroundColor)) b = b.parentElement;
        const f = lum(getComputedStyle(el).color), g = b ? lum(getComputedStyle(b).backgroundColor) : 0, r = (Math.max(f, g) + 0.05) / (Math.min(f, g) + 0.05); if (r < 4.5 && !seen.has(el.className)) { seen.add(el.className); out.push(`${id}: "${walk.currentNode.data.trim().slice(0, 25)}" .${el.className} ${r.toFixed(1)}`); }
      }
      w.destroy();
    }
    return out;
  });
  expect(bad).toEqual([]); await page.evaluate(() => XP.launch('access', { tab: 'display' })); await page.getByLabel('Use High Contrast').uncheck(); await page.getByRole('button', { name: 'OK' }).click(); await expect(page.locator('html')).not.toHaveAttribute('data-contrast'); await expect(page.locator('html')).toHaveAttribute('data-theme', 'harbor');
});
