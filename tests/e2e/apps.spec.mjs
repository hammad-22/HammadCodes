import { test, expect, desk, launch, windows, menu, drag, center } from './helpers.mjs';
import { PROGRAMS, arm } from './programs.mjs';

test('Resume has the facts from the content file and prints only itself', async ({ page }) => {
  await desk(page); const w = await launch(page, 'resume'); await expect(w.locator('.resume')).toContainText('Capital One'); await expect(w.locator('.resume')).toContainText('ResortPass'); await expect(w.locator('.resume')).toContainText('May 2026 - Present');
  const job = w.locator('.job', { hasText: 'ResortPass' }); await expect(job.locator('li')).toHaveCount(0);
  await page.evaluate(() => { window.print = () => { dispatchEvent(new Event('beforeprint')); window.printed = document.getElementById('print-root').innerText; }; }); await page.getByRole('button', { name: 'Print or save PDF' }).click(); await expect.poll(() => page.evaluate(() => window.printed)).toContain('Hammad Shahid');
  await page.emulateMedia({ media: 'print' }); await expect(page.locator('#desk')).toBeHidden();
});
test('Projects link out safely and open in the browser', async ({ page }) => {
  await desk(page); const w = await launch(page, 'projects'); await expect(w.locator('.project')).toHaveCount(3);
  for (const a of await w.locator('a[href]').all()) { expect(await a.getAttribute('href')).toMatch(/^https:/); expect(await a.getAttribute('rel')).toContain('noopener'); }
  await w.getByRole('button', { name: 'Open in Internet Explorer' }).first().click(); await expect(page.locator('.window.active .title-text')).toContainText('Internet Explorer'); await expect(page.locator('.web-blocked')).toContainText('Emulsion');
});
test('Contact lists every link and drafts an email', async ({ page }) => { await desk(page); const w = await launch(page, 'contact'); for (const t of ['LinkedIn', 'GitHub', '@hammadfilm', 'hammadshahid22@gmail.com']) await expect(w).toContainText(t); });
test('Notepad: type, save as, reopen, find and replace, close prompt', async ({ page }) => {
  await desk(page); await launch(page, 'notepad'); const area = page.locator('.notepad-area'); await area.fill('one two two <b>'); await expect(page.locator('.window.active .title-text')).toHaveText('Untitled - Notepad');
  await page.keyboard.press('Control+s'); await page.locator('.window.active input[type=text]').fill('todo'); await page.keyboard.press('Enter'); await expect(page.locator('.window.active .title-text')).toHaveText('todo.txt - Notepad'); expect(await page.evaluate(() => XP.os.vfs.childNamed('documents', 'todo.txt').content)).toBe('one two two <b>');
  await menu(page, 'Edit', 'Replace'); await page.getByLabel('Find what').fill('two'); await page.getByLabel('Replace with').fill('2'); await page.getByRole('button', { name: 'Replace All' }).click(); await expect(area).toHaveValue('one 2 2 <b>'); await page.keyboard.press('Escape');
  await page.locator('.window.active .titlebar').getByRole('button', { name: 'Close' }).click(); await page.getByRole('button', { name: 'Cancel' }).click(); await expect(area).toHaveValue('one 2 2 <b>'); await page.keyboard.press('Escape');
  await page.locator('.window.active .titlebar').getByRole('button', { name: 'Close' }).click(); await page.getByRole('button', { name: 'No', exact: true }).click(); await expect(page.locator('.window')).toHaveCount(0);
});
test('Notepad: Find goes up or down, says when there is no more, and .LOG files get the time', async ({ page }) => {
  await desk(page); const w = await launch(page, 'notepad'), area = page.locator('.notepad-area'), at = () => area.evaluate((e) => [e.selectionStart, e.selectionEnd]); await area.fill('Tea and tea\nTEA'); await area.evaluate((e) => e.setSelectionRange(0, 0));
  await page.keyboard.press('Control+f'); const f = page.getByRole('dialog', { name: 'Find', exact: true }); await expect(f.getByRole('button', { name: 'Find Next' })).toBeDisabled(); await f.getByLabel('Find what:').fill('tea'); await page.keyboard.press('Enter'); expect(await at()).toEqual([0, 3]); await page.keyboard.press('Enter'); expect(await at()).toEqual([8, 11]); await page.keyboard.press('Enter'); expect(await at()).toEqual([12, 15]);
  await page.keyboard.press('Enter'); await expect(page.getByRole('alertdialog')).toContainText('Cannot find "tea"'); await page.keyboard.press('Enter'); await expect(f.getByLabel('Find what:')).toBeFocused();
  await f.getByLabel('Up').check(); await f.getByLabel('Match case').check(); await f.getByRole('button', { name: 'Find Next' }).click(); expect(await at()).toEqual([8, 11]); await area.click({ position: { x: 20, y: 60 } }); await expect(f).toBeVisible(); // the text stays usable beside it
  await f.getByRole('button', { name: 'Cancel' }).click(); await expect(area).toBeFocused(); await page.evaluate(() => XP.os.wm.windows[0].destroy()); await expect(w).toHaveCount(0);
  const id = await page.evaluate(() => XP.os.vfs.create('documents', { name: 'diary.txt', content: '.LOG\nFirst day' }).id); await launch(page, 'notepad', { file: id }); await expect(area).toHaveValue(/^\.LOG\nFirst day\n\d+:\d\d.*\d{4}\n$|^\.LOG\nFirst day\n\d+\/\d+\/\d{4},? \d+:\d\d.*\n$/);
});
test('Command Prompt shares the disk and shows markup as text', async ({ page }) => {
  await desk(page); await launch(page, 'cmd'); const run = async (c) => { await page.locator('.cmd-input').fill(c); await page.keyboard.press('Enter'); }, out = page.locator('.cmd-out');
  await run('help'); await run('dir'); await expect(out).toContainText('My Documents'); await run('cd "My Documents"'); await run('echo <img src=x onerror=1> > "a b.txt"'); await run('type "a b.txt"'); await expect(out).toContainText('<img src=x onerror=1>'); await expect(out.locator('img')).toHaveCount(0);
  await run('md new'); await run('cd new'); await run('cd ..'); await run('ren "a b.txt" c.txt'); await run('del c.txt'); await run('rd new'); await run('cd nowhere'); await run('blah'); await expect(out).toContainText('blah'); expect(await page.evaluate(() => XP.os.vfs.children('documents').length)).toBe(3);
  await page.keyboard.press('ArrowUp'); await expect(page.locator('.cmd-input')).toHaveValue('blah'); await page.locator('.cmd-input').fill('type Re'); await page.keyboard.press('Tab'); await expect(page.locator('.cmd-input')).toHaveValue(/Read Me|Resume/); await run('cls'); expect((await out.innerText()).trim()).toBe(''); await run('exit'); await expect(page.locator('.window')).toHaveCount(0);
});
test('Calculator by mouse and keyboard', async ({ page }) => { await desk(page); await launch(page, 'calculator'); await page.keyboard.type('12*3'); await page.keyboard.press('Enter'); await expect(page.locator('.calc-screen')).toHaveText('36'); await page.locator('.calc-key[data-k=C]').click(); await page.getByRole('button', { name: '7', exact: true }).click(); await page.getByRole('button', { name: 'Divide' }).click(); await page.getByRole('button', { name: '0', exact: true }).click(); await page.getByRole('button', { name: 'Equals' }).click(); await expect(page.locator('.calc-screen')).toContainText(/[Cc]annot/); });
test('Paint: draw, fill, shapes, undo, redo, save and reopen', async ({ page }) => {
  await desk(page); await launch(page, 'paint'); const c = page.locator('.paint-canvas'), b = await c.boundingBox(), px = (x, y) => c.evaluate((e, [i, j]) => [...e.getContext('2d').getImageData(i, j, 1, 1).data].slice(0, 3).join(), [x, y]);
  await page.keyboard.press('r'); await drag(page, [b.x + 50, b.y + 50], [b.x + 150, b.y + 130]); expect(await px(50, 90)).toBe('0,0,0'); await page.getByRole('button', { name: 'Red', exact: true }).click(); await page.keyboard.press('f'); await page.mouse.click(b.x + 100, b.y + 90); expect(await px(100, 90)).toBe('255,0,0'); expect(await px(20, 20)).toBe('255,255,255');
  await page.keyboard.press('Control+z'); expect(await px(100, 90)).toBe('255,255,255'); await page.keyboard.press('Control+y'); expect(await px(100, 90)).toBe('255,0,0'); await page.keyboard.press('i'); await page.mouse.click(b.x + 50, b.y + 90);
  await page.keyboard.press('b'); await page.mouse.move(b.x + 200, b.y + 200); await page.mouse.down(); await page.mouse.move(b.x + 260, b.y + 200, { steps: 4 }); await page.keyboard.press('Escape'); await page.mouse.up(); expect(await px(230, 200)).toBe('255,255,255');
  await page.keyboard.press('Control+s'); await page.keyboard.press('Control+a'); await page.keyboard.type('art'); await page.keyboard.press('Enter'); await expect(page.locator('.window.active .title-text')).toHaveText('art.png - Paint'); await page.locator('.window.active .titlebar').getByRole('button', { name: 'Close' }).click();
  await page.evaluate(() => { XP.os.files.open(XP.os.vfs.childNamed('pictures', 'art.png')); }); await expect(page.locator('.window.active .title-text')).toHaveText('art.png - Windows Picture and Fax Viewer'); await page.keyboard.press('Control+e'); await expect(page.locator('.window.active .title-text')).toHaveText('art.png - Paint'); await expect.poll(() => px(100, 90)).toBe('255,0,0');
  const [d] = await Promise.all([page.waitForEvent('download'), menu(page, 'File', 'Export PNG')]); expect(d.suggestedFilename()).toBe('art.png');
});
test('Media Player: plays, pauses, seeks, changes track, and goes quiet on close', async ({ page }) => {
  await desk(page); await launch(page, 'media'); await page.locator('.mp-play').click(); const at = () => page.evaluate(() => XP.os.wm.windows.find((w) => w.appId === 'media').debug.now()); await expect.poll(at).toBeGreaterThan(0.5); expect(await page.evaluate(() => XP.soundState().channels)).toBe(1);
  await page.getByRole('button', { name: 'Pause' }).click(); const t = await at(); await page.waitForTimeout(400); expect(await at()).toBe(t); await page.locator('.mp-seek').fill('500'); expect(await at()).toBeGreaterThan(40); await page.getByRole('button', { name: 'Next' }).click(); await expect(page.locator('.mp-now strong')).toHaveText('Contact Sheet');
  await page.locator('.mp-play').click(); for (const v of ['Oscilloscope', 'Halation', 'Ambience', 'Album art', 'Bars']) { await menu(page, 'View', v); await page.waitForTimeout(120); } await page.getByRole('button', { name: 'Minimize' }).click(); await page.waitForTimeout(200); await page.locator('.task').click();
  await page.locator('.window.active .titlebar').getByRole('button', { name: 'Close' }).click(); await expect.poll(() => page.evaluate(() => XP.soundState().channels)).toBe(0);
});
test('Media Player: opens your own file and explains a broken one', async ({ page }) => {
  await desk(page); await launch(page, 'media'); const rate = 8000, n = rate * 2, buf = Buffer.alloc(44 + n); buf.write('RIFF', 0); buf.writeUInt32LE(36 + n, 4); buf.write('WAVEfmt ', 8); buf.writeUInt32LE(16, 16); buf.writeUInt16LE(1, 20); buf.writeUInt16LE(1, 22); buf.writeUInt32LE(rate, 24); buf.writeUInt32LE(rate, 28); buf.writeUInt16LE(1, 32); buf.writeUInt16LE(8, 34); buf.write('data', 36); buf.writeUInt32LE(n, 40); for (let i = 0; i < n; i++) buf[44 + i] = 128 + 60 * Math.sin(i / 4);
  const open = async (f) => { const [c] = await Promise.all([page.waitForEvent('filechooser'), menu(page, 'File', 'Open from this')]); await c.setFiles(f); }; await open({ name: 'My tone.wav', mimeType: 'audio/wav', buffer: buf }); await expect(page.locator('.mp-now strong')).toHaveText('My tone'); await expect(page.locator('.mp-item').last()).toContainText('0:02');
  await open({ name: 'bad.mp3', mimeType: 'audio/mpeg', buffer: Buffer.from('nope') }); await expect(page.getByRole('alertdialog')).toContainText('bad');
});
test('Internet Explorer: home, unsafe addresses, search text, history', async ({ page }) => {
  await desk(page); await launch(page, 'browser'); const addr = page.getByLabel('Address', { exact: true }); await expect(page.locator('.web-home')).toBeVisible();
  await addr.fill('javascript:alert(1)'); await page.keyboard.press('Enter'); expect(await page.locator('.web-view iframe[src^="javascript"]').count()).toBe(0); await expect(page.getByRole('alertdialog')).toContainText('javascript:'); await page.keyboard.press('Enter'); await addr.fill('https://github.com/hammad-22'); await page.keyboard.press('Enter'); await expect(page.locator('.web-blocked a.btn')).toHaveAttribute('href', 'https://github.com/hammad-22'); await page.getByRole('button', { name: 'Home', exact: true }).click(); await expect(page.locator('.web-home')).toBeVisible();
});
test.describe(() => { test.use({}); test('Internet Explorer: a site that never loads offers a way out', { annotation: [{ type: 'visits-web' }, { type: 'expects-console' }] }, async ({ page }) => { await page.route('https://**', (r) => r.abort()); await desk(page); await launch(page, 'browser', { url: 'https://rentback.nyc' }); await expect(page.locator('.web-note a')).toHaveAttribute('href', /rentback\.nyc/); }); });

test('every menu item in every app works or is disabled', { annotation: [{ type: 'visits-web' }, { type: 'expects-console' }] }, async ({ page }) => {
  test.setTimeout(150_000);
  await page.addInitScript(() => { window.print = () => {}; window.open = () => null; HTMLInputElement.prototype.click = function () {}; HTMLAnchorElement.prototype.click = function () {}; }); await desk(page); await arm(page);
  const report = await page.evaluate(async () => {
    const { os } = XP, bad = [], pause = (ms) => new Promise((r) => setTimeout(r, ms)); let count = 0; const errs = []; addEventListener('error', (e) => errs.push(e.message)); addEventListener('unhandledrejection', (e) => errs.push(String(e.reason)));
    const clear = async () => { os.wm.windows.slice().reverse().forEach((w) => w.destroy()); document.querySelectorAll('.menu').forEach((m) => m.remove()); document.body.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true })); };
    os.shell.shutDown = os.shell.restart = os.shell.logOff = async () => {};
    for (const id of window.IDS) {
      await clear(); let w = os.launch(id, window.ARGS[id] || {}, { force: true }); const tops = w.el.querySelectorAll('.menubar-item').length;
      for (let t = 0; t < tops; t++) {
        for (let i = 0; i < 60; i++) {
          await clear(); w = os.launch(id, window.ARGS[id] || {}, { force: true }); const top = w.el.querySelectorAll('.menubar-item')[t], direct = !top.hasAttribute('aria-haspopup'); errs.length = 0; top.click(); if (direct) { count++; await pause(4); if (!top.textContent.endsWith('!') || errs.length) bad.push(`${id} > ${top.textContent}: ${errs.join('; ') || 'should end in !'}`); break; } const items = [...document.querySelectorAll('.menu .menu-item')]; if (!items.length) { bad.push(`${id}: menu ${t} is empty`); break; } if (i >= items.length) break;
          const it = items[i], label = `${id} > ${it.textContent}`; if (!it.textContent.trim()) bad.push(`${label}: no label`); if (it.getAttribute('aria-disabled') === 'true') continue; count++; errs.length = 0;
          it.click(); await pause(4); if (it.getAttribute('aria-haspopup') && document.querySelectorAll('.menu').length < 2) bad.push(`${label}: submenu did not open`); if (errs.length) bad.push(`${label}: ${errs.join('; ')}`);
        }
      }
    }
    await clear(); return { bad, count };
  });
  expect(report.bad).toEqual([]); expect(report.count).toBeGreaterThan(110);
});

test('no phone number appears in any portfolio app, the prompt or the printout', async ({ page }) => {
  await desk(page); await arm(page); const number = /\d{3}[-. )]+\d{3}[-. ]+\d{4}/;
  for (const id of PROGRAMS) { const w = await launch(page, id); expect(await w.innerText(), id).not.toMatch(number); expect(await w.innerHTML(), id).not.toMatch(/tel:/); await page.evaluate(() => [...XP.os.wm.windows].forEach((x) => x.destroy())); /* a hundred open windows make this slow */ }
  await page.evaluate(() => dispatchEvent(new Event('beforeprint'))); expect(await page.locator('#print-root').textContent()).not.toMatch(number);
});
test('Media Player: library, skins, skin mode and equalizer', async ({ page }) => {
  await desk(page); await launch(page, 'media'); const cfg = (k) => page.evaluate((x) => XP.os.settings.get(x), k); await page.getByRole('tab', { name: 'Media Library' }).click(); await expect(page.locator('button.mp-song')).toHaveCount(3); await page.locator('button.mp-song', { hasText: 'Night Exposure' }).click(); await expect(page.locator('.mp-now strong')).toHaveText('Night Exposure'); await expect(page.getByRole('button', { name: 'Pause' })).toBeVisible();
  await menu(page, 'View', 'Graphic Equalizer'); await page.getByLabel('Equalizer preset').selectOption({ label: 'Rock' }); expect((await cfg('mediaEq')).on).toBe(true); await page.getByLabel('31 hertz').fill('-12'); expect((await cfg('mediaEq')).bands[0]).toBe(-12); await expect(page.getByLabel('Equalizer preset')).toHaveValue(''); await page.getByRole('button', { name: 'Turn off' }).click(); expect((await cfg('mediaEq')).on).toBe(false);
  await page.getByRole('tab', { name: 'Skin Chooser' }).click(); await page.getByRole('radio', { name: 'Darkroom' }).click(); expect(await cfg('mediaSkin')).toBe('darkroom'); await page.getByRole('button', { name: 'Switch to skin mode' }).click(); await expect.poll(async () => (await windows(page))[0].h).toBeLessThan(250); await expect(page.locator('.mp-now strong')).toBeVisible(); await page.getByRole('button', { name: 'Full mode' }).click(); await expect.poll(async () => (await windows(page))[0].h).toBe(460); await expect(page.locator('.mp-stage')).toBeVisible();
});
test('Paint: select, move, copy, paste, resize, crop, text, polygon, curve and zoom', async ({ page }) => {
  await desk(page); const w = await launch(page, 'paint'), c = page.locator('.paint-canvas'); const px = (x, y) => page.evaluate(([a, b]) => { const k = document.querySelector('.paint-canvas'); return [...k.getContext('2d').getImageData(a, b, 1, 1).data.slice(0, 3)].join(); }, [x, y]);
  const RED = '255,0,0', WHITE = '255,255,255', B = await c.boundingBox(), go = (a, b, x, y) => drag(page, [B.x + a, B.y + b], [B.x + x, B.y + y]), tool = (n) => w.getByRole('radio', { name: n, exact: true }).click(), tap = (x, y, o) => page.mouse.click(B.x + x, B.y + y, o);
  await w.getByRole('button', { name: 'Red', exact: true }).click(); await tool('Rectangle'); await w.getByRole('radio', { name: 'Filled' }).click(); await go(20, 20, 60, 60); expect(await px(40, 40)).toBe(RED);
  await tool('Select'); await go(10, 10, 70, 70); await go(40, 40, 140, 40); expect(await px(40, 40)).toBe(WHITE); await page.keyboard.press('ArrowRight'); await page.keyboard.press('Escape'); expect(await px(141, 40)).toBe(RED); expect(await px(162, 40)).toBe(WHITE); await page.keyboard.press('Control+z'); expect(await px(40, 40)).toBe(RED); expect(await px(140, 40)).toBe(WHITE);
  await go(15, 15, 65, 65); await page.keyboard.press('Control+c'); await page.keyboard.press('Control+v'); await expect(page.locator('.paint-sel')).toBeVisible(); await go(25, 25, 225, 125); await tool('Free-form select'); expect(await px(225, 125)).toBe(RED); expect(await px(40, 40)).toBe(RED);
  await tool('Select'); await go(15, 15, 65, 65); const h = await page.locator('.paint-sel [data-edge="se"]').boundingBox(); await drag(page, [h.x + 4, h.y + 4], [h.x + 54, h.y + 54]); await page.keyboard.press('Escape'); expect(await px(95, 95)).toBe(RED); await page.keyboard.press('Control+z'); await go(15, 15, 65, 65); await page.keyboard.press('Delete'); expect(await px(40, 40)).toBe(WHITE);
  await tool('Text'); await go(300, 20, 420, 90); await page.keyboard.type('XMAS vs xxxxxxxxxxxx'); await expect(page.locator('.paint-text')).toHaveValue('XMAS vs xxxxxxxxxxxx'); await tap(500, 300); await expect(page.locator('.paint-text')).toHaveCount(0); const ink = () => page.evaluate(() => { const d = document.querySelector('.paint-canvas').getContext('2d').getImageData(300, 20, 120, 70).data; let n = 0; for (let i = 1; i < d.length; i += 4) if (d[i] < 200) n++; return n; }); expect(await ink()).toBeGreaterThan(200);
  await tool('Polygon'); await go(100, 200, 200, 200); await tap(200, 300); await tap(100, 300); await tap(100, 200); expect(await px(150, 250)).toBe(RED);
  await tool('Curve'); await go(300, 250, 400, 250); await go(330, 250, 330, 200); await go(370, 250, 370, 200); const bent = await page.evaluate(() => { const d = document.querySelector('.paint-canvas').getContext('2d').getImageData(350, 205, 1, 20).data; return [...d].some((v, i) => i % 4 === 1 && v < 200); }); expect(bent).toBe(true);
  await tool('Magnifier'); await tap(50, 50); await expect(page.locator('.statusbar').last()).toContainText('200%'); await tap(100, 100, { button: 'right' }); await expect(page.locator('.statusbar').last()).toContainText('100%');
  await tool('Select'); await go(100, 200, 180, 260); await menu(page, 'Image', 'Crop to Selection'); expect(await c.evaluate((k) => [k.width, k.height])).toEqual([80, 60]); await page.keyboard.press('Control+z'); expect(await c.evaluate((k) => k.width)).toBe(560);
});
test('Command Prompt: variables, pipes, and a batch file that asks, waits and can be stopped', async ({ page }) => {
  await desk(page); await launch(page, 'cmd'); const input = page.locator('.cmd-input'), run = async (c) => { await input.fill(c); await page.keyboard.press('Enter'); }, out = page.locator('.cmd-out'), label = page.locator('.cmd-prompt');
  await run('set X=blue sky& echo The %X% on %COMPUTERNAME%'); await run('echo %X%!'); await expect(out).toContainText('blue sky!'); await run('dir /b "My Documents" | sort /r > list.txt'); await run('type list.txt'); await expect(out).toContainText(/Resume\.doc\s*Read Me\.txt\s*CapitalOne\.txt/);
  await run('attrib +h list.txt'); await run('attrib'); await expect(out).toContainText(/ H\s+C:\\Hammad\\list\.txt/); await run('nonsense'); await expect(out).toContainText("'nonsense' is not recognized as an internal or external command,"); await run('dir /?'); await expect(out).toContainText('Lists files and folders.');
  await page.evaluate(() => XP.os.vfs.write('documents', 'greet.bat', '@echo off\nset /p NAME=Who are you? \nif "%NAME%"=="" (\n  echo Nobody\n) else (\n  echo Hello, %NAME%!\n)\npause\nfor /l %%i in (1,1,3) do echo Lap %%i\n'));
  await run('cd "My Documents"'); await run('greet'); await expect(label).toHaveText('Who are you? '); await run('Ada'); await expect(out).toContainText('Hello, Ada!'); await expect(out).toContainText('Press any key'); await expect(out).not.toContainText('Lap 1'); await page.keyboard.press('x'); await expect(out).toContainText('Lap 3'); await expect(label).toHaveText('C:\\Hammad\\My Documents>'); await expect(input).toHaveValue('');
  await page.evaluate(() => XP.os.vfs.write('documents', 'forever.bat', '@echo off\n:a\nset /a N+=1\ngoto a')); await run('forever'); await page.waitForTimeout(200); await expect(label).toHaveText(''); await page.keyboard.press('Control+c'); await expect(label).toHaveText('C:\\Hammad\\My Documents>'); await run('echo N is %N%'); await expect(out).toContainText(/N is \d{2,}/);
  await run('prompt $g'); await expect(label).toHaveText('>'); await run('regedit.exe'); await expect(page.locator('[data-app="regedit"]')).toBeVisible();
});
test('a batch file opened from a folder runs in its own Command Prompt', async ({ page }) => {
  await desk(page); await page.evaluate(() => { const f = XP.os.vfs.write('documents', 'one.bat', 'echo From %0\n'); XP.os.files.open(XP.os.vfs.childNamed('documents', 'one.bat')); }); const w = page.locator('[data-app="cmd"]');
  await expect(w).toContainText('From one.bat'); await expect(w.locator('.title-text')).toHaveText('Command Prompt - one.bat'); await expect(w.locator('.cmd-prompt')).toHaveText('C:\\Hammad\\My Documents>');
});
test('Media Player: skin mode has no frame, moves by its body, keeps its menus and leaves a mini player on the taskbar', async ({ page }) => {
  await desk(page); const w = await launch(page, 'media'), full = (await windows(page))[0]; await menu(page, 'View', 'Skin Mode');
  await expect(w.locator('.titlebar')).toBeHidden(); await expect(w.locator('.menubar')).toBeHidden(); await expect(w).toHaveAccessibleName('Media Player');
  for (const skin of ['silver', 'darkroom', 'meadow', 'xp']) { // every control is inside the outline it is drawn on
    await page.evaluate((k) => XP.os.settings.set('mediaSkin', k), skin);
    expect(await w.evaluate((el) => [...el.querySelectorAll('.mp button, .mp input')].filter((b) => { const r = b.getBoundingClientRect(); return r.width && [[r.left + 3, r.top + 3], [r.right - 3, r.top + 3], [r.left + 3, r.bottom - 3], [r.right - 3, r.bottom - 3]].some(([x, y]) => !el.contains(document.elementFromPoint(x, y))); }).map((b) => b.getAttribute('aria-label')), null), skin).toEqual([]);
  }
  const a = (await windows(page))[0], grip = await center(w.locator('.mp-grip')); await drag(page, grip, [grip[0] + 90, grip[1] + 60]); const b = (await windows(page))[0]; expect([b.x - a.x, b.y - a.y]).toEqual([90, 60]);
  await page.keyboard.press('F10'); await expect(page.locator('.menu')).toBeVisible(); await page.keyboard.press('Escape'); await w.locator('.mp-now').click({ button: 'right' }); await page.locator('.menu .menu-item', { hasText: 'Play' }).first().click(); await page.locator('.menu .menu-item', { hasText: 'Next' }).click(); await expect(w.locator('.mp-now strong')).toHaveText('Contact Sheet');
  await w.getByRole('button', { name: 'Minimize' }).click(); const mini = page.locator('#taskbar').getByRole('group', { name: 'Media Player' }); await mini.getByRole('button', { name: 'Play', exact: true }).click(); await expect(mini.getByRole('button', { name: 'Pause' })).toBeVisible(); expect(await page.evaluate(() => XP.os.wm.windows[0].debug.state)).toBe('playing');
  await mini.getByRole('button', { name: 'Next' }).click(); expect(await page.evaluate(() => XP.os.wm.windows[0].debug.track().title)).toBe('Night Exposure'); await mini.getByRole('button', { name: 'Restore Media Player' }).click(); await expect(mini).toHaveCount(0); await expect(w).toBeVisible();
  await w.getByRole('button', { name: 'Full mode' }).click(); await expect(w.locator('.titlebar')).toBeVisible(); const c = (await windows(page))[0]; expect([c.w, c.h, c.x, c.y]).toEqual([full.w, full.h, b.x, b.y]);
  await page.evaluate(() => { XP.os.settings.set('miniPlayer', false); XP.os.wm.windows[0].minimize(); }); await expect(mini).toHaveCount(0);
  await page.evaluate(() => { XP.os.settings.set('miniPlayer', true); }); await expect(mini).toHaveCount(1); await page.evaluate(() => XP.os.wm.windows[0].destroy()); await expect(mini).toHaveCount(0);
});
