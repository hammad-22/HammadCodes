// Sweeps over every program: readable text, a visible focus, room for a finger.
import { test, expect, desk, launch } from './helpers.mjs';
import { PROGRAMS, arm } from './programs.mjs';

test('the program list is complete', async ({ page }) => {
  await desk(page); const ids = await page.evaluate(async () => (await import('/js/core/registry.js')).allApps().map((a) => a.id)); expect([...ids].sort()).toEqual([...PROGRAMS].sort());
});
// Title bars have a test of their own that measures behind the letters. The rest are drawings, or a gradient whose light end holds no text.
const SKIP = 'svg, option, .look-sample, .visually-hidden, .title-text, .glyph, .winver-head em, [data-theme="classic"] .pane-box summary, :disabled, [aria-disabled="true"]';
for (const theme of ['harbor', 'meadow', 'graphite', 'royale', 'noir', 'zune', 'classic']) test(`${theme}: text stands out from what is behind it in every program`, async ({ page }) => {
  test.setTimeout(90_000); await desk(page); await page.evaluate((t) => XP.os.settings.set('theme', t), theme); await arm(page);
  const bad = await page.evaluate(async (skip) => {
    const out = [], parse = (c) => { const m = c.match(/[\d.]+/g).map(Number); return m.length < 4 ? [...m, 1] : m; }, over = (a, z) => [0, 1, 2].map((i) => a[i] * a[3] + z[i] * (1 - a[3])).concat(1);
    const lum = (v) => { const q = v.slice(0, 3).map((x) => { x /= 255; return x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4; }); return 0.2126 * q[0] + 0.7152 * q[1] + 0.0722 * q[2]; };
    /** Every color that could be behind an element, gradients included. Null over a photo. */
    const behind = (el) => {
      const layers = [];
      for (let e = el; e; e = e.parentElement) {
        const s = getComputedStyle(e), flat = parse(s.backgroundColor), stops = s.backgroundImage.match(/rgba?\([^)]*\)/g)?.map(parse);
        if (s.backgroundImage.includes('url(')) return null; if (stops) layers.push(stops); if (flat[3]) layers.push([flat]); if (flat[3] === 1 || stops?.every((c) => c[3] === 1)) break;
      }
      return layers.reverse().reduce((base, l) => l.flatMap((c) => base.map((z) => over(c, z))).slice(0, 60), [[255, 255, 255, 1]]);
    };
    for (const id of window.IDS) {
      const w = XP.launch(id, window.ARGS[id] || {}, { force: true }), seen = new Set(); await new Promise((r) => setTimeout(r, 80)); const walk = document.createTreeWalker(w.el, NodeFilter.SHOW_TEXT);
      while (walk.nextNode()) {
        const text = walk.currentNode.data.trim(), el = walk.currentNode.parentElement; if (!text || el.closest(skip) || !el.checkVisibility({ opacityProperty: true })) continue;
        const colors = behind(el); if (!colors) continue; const s = getComputedStyle(el), ink = parse(s.color), size = parseFloat(s.fontSize), need = size >= 24 || (size >= 18.6 && +s.fontWeight >= 700) ? 3 : 4.5;
        const r = Math.min(...colors.map((c) => { const a = lum(over(ink, c)), b = lum(c); return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05); })), key = `${el.tagName}.${el.className}`; if (r < need && !seen.has(key)) { seen.add(key); out.push(`${id}: "${text.slice(0, 25)}" ${key} ${r.toFixed(2)}`); }
      }
      w.destroy();
    }
    return out;
  }, SKIP);
  expect(bad).toEqual([]);
});
test('the keyboard focus can be seen on every control, and no two parts share an id', async ({ page }) => {
  test.setTimeout(120_000); await desk(page); await arm(page); const bad = [];
  for (const id of PROGRAMS) {
    await launch(page, id); await page.waitForTimeout(40);
    bad.push(...await page.evaluate((i) => { const all = [...document.querySelectorAll('[id]')].map((e) => e.id); return [...new Set(all.filter((x, k) => all.indexOf(x) !== k))].map((x) => `${i}: id ${x} twice`); }, id));
    for (let k = 0; k < 40; k++) {
      await page.keyboard.press('Tab');
      const r = await page.evaluate(() => {
        const e = document.activeElement, w = XP.os.wm.active; if (!w?.el.contains(e) || e.dataset.seen) return null; e.dataset.seen = 1; if (e.tagName === 'IFRAME') return ''; // the page inside has the focus then, and a frame never matches :focus
        if (e.matches('input:not([type=checkbox], [type=radio], [type=range], [type=color]), textarea, [contenteditable]')) return ''; // a caret shows
        const look = () => [e.parentElement, e, ...e.querySelectorAll('*')].slice(0, 30).map((x) => { const s = getComputedStyle(x); return [s.outlineStyle === 'none' ? '' : s.outline, s.boxShadow, s.backgroundColor, s.backgroundImage, s.borderColor, s.color].join('|'); }).join('~');
        const on = look(); e.blur(); const off = look(); e.focus({ focusVisible: true }); return on === off ? `${e.tagName}.${e.className} "${(e.getAttribute('aria-label') || e.textContent).slice(0, 30)}"` : '';
      });
      if (r === null) break; if (r) bad.push(`${id}: ${r}`);
    }
    await page.evaluate(() => XP.os.wm.windows.slice().forEach((w) => w.destroy()));
  }
  expect([...new Set(bad)]).toEqual([]);
});
test.describe('phone', () => {
  test.skip(({ browserName }) => browserName === 'firefox', 'Firefox has no phone emulation'); test.use({ viewport: { width: 375, height: 667 }, hasTouch: true, isMobile: true });
  test('controls in every program have room for a finger', async ({ page }) => {
    test.setTimeout(90_000); await desk(page); await arm(page);
    const bad = await page.evaluate(async () => {
      const out = [];
      for (const id of window.IDS) {
        const w = XP.launch(id, window.ARGS[id] || {}, { force: true }); await new Promise((r) => setTimeout(r, 60)); const seen = new Set();
        for (const e of w.el.querySelectorAll('button, input:not([type=range]), select, a[href], [role=option], [role=tab], [role=treeitem]')) {
          if (!e.checkVisibility() || e.disabled || e.closest('.paper, .swatches, .osk, li')) continue; // print preview is a picture of paper; a palette and a keyboard have to fit in a row, and links inside a sentence follow its lines
          const size = (x) => { const q = x.getBoundingClientRect(); return [q.width, q.height]; }, label = e.closest('label') || e.labels?.[0], [a, b] = size(e), [c, d] = label ? size(label) : [0, 0], W = Math.max(a, c), H = Math.max(b, d), key = `${e.tagName}.${e.className || e.type}`;
          if (W && (H < 28 || W < 24) && !seen.has(key)) { seen.add(key); out.push(`${id}: ${key} "${(e.getAttribute('aria-label') || e.textContent).slice(0, 20)}" ${Math.round(W)}x${Math.round(H)}`); }
        }
        w.destroy();
      }
      return out;
    });
    expect(bad).toEqual([]);
  });
});
