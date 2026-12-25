import { test, expect, desk, launch } from './helpers.mjs';

const APPS = ['backgammon', 'eventvwr', 'devmgr', 'spades', 'regedit', 'transfer', 'security', 'about', 'resume', 'projects', 'contact', 'explorer', 'run', 'search', 'help', 'taskmgr', 'display', 'notepad', 'wordpad', 'charmap', 'viewer', 'cmd', 'calculator', 'browser', 'paint', 'media', 'volume', 'defrag', 'cleanup', 'msinfo', 'winver', 'mines', 'solitaire', 'freecell', 'spider', 'hearts', 'recorder', 'osk', 'mail', 'compose', 'addresses', 'reversi', 'checkers', 'moviemaker', 'tour', 'restore', 'programs', 'fonts', 'folderopts', 'unused', 'printers', 'addprinter', 'netstatus', 'addplace', 'tasks', 'addtask', 'addshortcut', 'access', 'pinball', 'orbit', 'control', 'sounds', 'mouse', 'users', 'datetime', 'taskbar', 'system'];
const touch = { hasTouch: true, isMobile: true };
for (const [w, h, opts] of [[375, 667, touch], [667, 375, touch], [768, 1024, touch], [1024, 768, {}], [1440, 900, {}], [2560, 1440, {}]]) {
  test.describe(`${w} x ${h}`, () => {
    test.use({ viewport: { width: w, height: h }, ...opts });
    test('every app fits, with nothing cut off sideways', async ({ page, browserName }) => {
      test.skip(browserName === 'firefox' && !!opts.isMobile, 'Firefox has no phone emulation');
      await desk(page);
      for (const id of APPS) {
        await launch(page, id); await page.waitForTimeout(60);
        const r = await page.evaluate(() => { const W = document.querySelector('.window.active'), b = W.getBoundingClientRect(), t = document.getElementById('taskbar').getBoundingClientRect(); const wide = [...W.querySelectorAll('.window-body, .toolbar, .tabpanel, .button-row, .calc, .mp, .paint-colors')].filter((e) => e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).overflowX !== 'auto').map((e) => `${e.className} ${e.scrollWidth}>${e.clientWidth}`); const cut = [...W.querySelectorAll('.window-body button')].filter((e) => { const q = e.getBoundingClientRect(); return q.width && (q.right > b.right + 1 || q.left < b.left - 1) && !e.closest('.scroll, .toolbar, .fileview, .paint-scroll'); }).map((e) => e.textContent || e.className); return { left: b.left, right: b.right, bottom: b.bottom, top: b.top, bar: t.top, wide, cut, page: document.documentElement.scrollWidth }; });
        expect(r.wide, id).toEqual([]); expect(r.cut, id).toEqual([]); expect(r.left, id).toBeGreaterThanOrEqual(-1); expect(r.right, id).toBeLessThanOrEqual(w + 1); expect(r.bottom, id).toBeLessThanOrEqual(r.bar + 1); expect(r.top, id).toBeGreaterThanOrEqual(0); expect(r.page).toBe(w);
        await page.evaluate(() => XP.os.wm.windows.slice().forEach((x) => x.destroy()));
      }
    });
  });
}
test.describe('phone', () => {
  test.use({ viewport: { width: 375, height: 667 }, ...touch });
  test('one tap opens, long press shows a menu, targets are large', async ({ page }) => {
    await desk(page); await page.locator('#icons .fv-item', { hasText: 'Resume' }).tap(); await expect(page.locator('.window.active .title-text')).toContainText('Resume');
    for (const b of await page.locator('.window.active .titlebar .title-controls button, .task, #start-button, .window.active .menubar-item').all()) { const r = await b.boundingBox(); expect(r.height).toBeGreaterThanOrEqual(36); }
    await page.locator('.window.active').getByRole('button', { name: 'Close' }).tap(); const b = await page.locator('#icons .fv-item', { hasText: 'Paint' }).boundingBox();
    await page.evaluate(([x, y]) => { const el = document.elementFromPoint(x, y); el.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, pointerId: 7, pointerType: 'touch', clientX: x, clientY: y, button: 0, buttons: 1 })); }, [b.x + 30, b.y + 20]); await expect(page.locator('.menu .menu-item', { hasText: 'Open' })).toBeVisible();
  });
  test('rotation keeps windows on screen', async ({ page }) => { await desk(page); await launch(page, 'calculator'); await launch(page, 'notepad'); await page.setViewportSize({ width: 667, height: 375 }); await page.waitForTimeout(150); for (const w of await page.locator('.window').all()) { const b = await w.boundingBox(); expect(b.x + b.width).toBeLessThanOrEqual(668); expect(b.y).toBeGreaterThanOrEqual(0); } await page.setViewportSize({ width: 375, height: 667 }); const b = await page.locator('.window.active').boundingBox(); expect(Math.round(b.width)).toBe(375); });
  test('pinball by touch: hold the right side to launch, left side flips', async ({ page }) => {
    await desk(page); await launch(page, 'pinball'); await page.locator('.pb-cover .btn').tap(); const g = (f) => page.evaluate((s) => new Function('g', `return ${s}`)(XP.os.wm.active.debug.game), f); await expect.poll(() => g('g.waiting')).toBe(true); const b = await page.locator('.pb-canvas').boundingBox();
    const send = (type, x, id) => page.evaluate(([t, i, j, k]) => { (t === 'pointerdown' ? document.elementFromPoint(i, j) : window).dispatchEvent(new PointerEvent(t, { bubbles: true, pointerId: k, pointerType: 'touch', clientX: i, clientY: j, button: 0 })); }, [type, x, b.y + b.height / 2, id]);
    await send('pointerdown', b.x + b.width * 0.8, 5); await page.waitForTimeout(800); await send('pointerup', b.x + b.width * 0.8, 5); await expect.poll(() => g('g.waiting')).toBe(false); await send('pointerdown', b.x + 30, 6); await expect.poll(() => g('g.world.flippers[0].angle')).toBeLessThan(-0.4); await send('pointerup', b.x + 30, 6);
  });
});
test('2x screens and reduced motion', async ({ browser, baseURL }) => { const c = await browser.newContext({ baseURL, deviceScaleFactor: 2, reducedMotion: 'reduce' }), page = await c.newPage(); await page.goto('/?boot=skip'); await page.evaluate(() => XP.launch('pinball')); const k = await page.locator('.pb-canvas').evaluate((e) => e.width / e.getBoundingClientRect().width); expect(k).toBeGreaterThan(1.9); await page.evaluate(() => { const w = XP.launch('media'); return w.title; }); await expect(page.locator('.mp-stage')).toHaveClass(/show-art/); await c.close(); });
test('page zoom: small CSS viewports still work', async ({ page }) => { await page.setViewportSize({ width: 640, height: 400 }); await desk(page); await page.click('#start-button'); const b = await page.locator('.start-menu').boundingBox(); expect(b.y).toBeGreaterThanOrEqual(0); });
test('missing wallpaper and slow files still give a usable desktop', { annotation: { type: 'expects-console' } }, async ({ page }) => { await page.route('**/*.webp', (r) => r.abort()); await page.route('**/*.js', async (r) => { await new Promise((f) => setTimeout(f, 40)); r.continue(); }); await desk(page); await expect(page.locator('#icons .fv-item').first()).toBeVisible(); await launch(page, 'display'); });
test('names for assistive technology', async ({ page }) => { await desk(page); for (const id of APPS) { await launch(page, id); const bad = await page.evaluate(() => [...document.querySelectorAll('button, input, select, textarea, [role=listbox], [role=dialog], [role=img]')].filter((e) => e.offsetParent && !(e.getAttribute('aria-label') || e.getAttribute('aria-labelledby') || e.textContent.trim() || e.title || e.labels?.length)).map((e) => e.outerHTML.slice(0, 120))); expect(bad, id).toEqual([]); await page.evaluate(() => XP.os.wm.windows.slice().forEach((x) => x.destroy())); } });
test.describe('phone Explorer', () => {
  test.use({ viewport: { width: 375, height: 667 }, ...touch });
  test('the Tasks button shows and hides the task pane', async ({ page }) => {
    await desk(page); await launch(page, 'explorer'); const pane = page.locator('.window.active nav.task-pane'), b = page.locator('.window.active [aria-label*="task pane" i], .window.active [title*="task pane" i]').first();
    await expect(pane).toBeHidden(); await expect(b).toHaveAttribute('aria-pressed', 'false'); await b.tap(); await expect(pane).toBeVisible(); await expect(b).toHaveAttribute('aria-pressed', 'true'); await b.tap(); await expect(pane).toBeHidden();
  });
});
test('Contact: the email address stays on one line', async ({ page }) => { await desk(page); const w = await launch(page, 'contact'); const s = w.locator('.big-link small', { hasText: '@gmail.com' }); expect(await s.evaluate((e) => { const r = document.createRange(); r.selectNodeContents(e); return r.getClientRects().length; })).toBe(1); });
test('titles are readable in every color scheme', async ({ page }) => {
  await desk(page); await launch(page, 'notepad');
  for (const t of ['harbor', 'graphite', 'meadow']) {
    await page.evaluate((x) => XP.os.settings.set('theme', x), t);
    const k = await page.locator('.window.active .titlebar').evaluate((e) => { const L = (c) => { const f = c.match(/[\d.]+/g).slice(0, 3).map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * f[0] + 0.7152 * f[1] + 0.0722 * f[2]; }; const probe = document.createElement('i'); e.append(probe); const l = ['--t2', '--t3'].map((v) => { probe.style.color = `var(${v})`; return L(getComputedStyle(probe).color); }); probe.remove(); return 1.05 / (Math.max(...l) + 0.05); });
    expect(k, t).toBeGreaterThanOrEqual(4.5);
  }
});
