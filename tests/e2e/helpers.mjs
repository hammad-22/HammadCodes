import { test as base, expect } from '@playwright/test';

/** Every test fails if the page logged an error, warned, or asked another server for anything. */
export const test = base.extend({
  page: async ({ page, baseURL }, use, info) => {
    const problems = [];
    page.on('pageerror', (e) => problems.push(`page error: ${e.stack || e.message}`));
    // Without a graphics card Chromium copies WebGL pictures through memory, and says so itself. The site never reads pixels back.
    const driver = (m) => info.annotations.some((a) => a.type === 'software-webgl') && /GL Driver Message .*GPU stall due to ReadPixels/.test(m.text());
    page.on('console', (m) => { if (!driver(m) && ['error', 'warning'].includes(m.type()) && !info.annotations.some((a) => a.type === 'expects-console')) problems.push(`console ${m.type()}: ${m.text()}`); });
    page.on('request', (r) => { const u = r.url(); if (!u.startsWith(baseURL) && !/^(data|blob|about):/.test(u) && !info.annotations.some((a) => a.type === 'visits-web')) problems.push(`outside request: ${u}`); });
    await use(page);
    expect(problems).toEqual([]);
  },
});
export { expect };

export async function desk(page, { url = '/?boot=skip', seen = true } = {}) {
  if (seen) await page.addInitScript(() => { if (window.top !== window) return; if (!localStorage.getItem('xp.settings')) localStorage.setItem('xp.settings', '{"visits":3}'); });
  await page.goto(url);
  await expect(page.locator('html')).toHaveAttribute('data-state', 'desktop');
}
export const launch = async (page, id, args = {}) => { await page.waitForFunction(() => document.documentElement.dataset.state === 'desktop'); /* after a reload the programs take a moment to arrive */ await page.evaluate(([i, a]) => { XP.launch(i, { ...window.ARGS?.[i], ...a }, { force: true }); }, [id, args]); await page.waitForFunction(() => !XP.os.wm.windows.some((w) => w.loading)); return page.locator('section.window.active'); };
export const windows = (page) => page.evaluate(() => XP.os.wm.windows.map((w) => ({ title: w.title, min: w.minimized, max: w.maximized, ...w.rect })));
export const win = (page, name) => page.getByRole('dialog', { name, exact: false }).last();
export const icon = (page, name) => page.locator('#icons .fv-item', { has: page.locator('.fv-name', { hasText: new RegExp(`^${name}$`) }) });
export const menu = async (page, top, item) => { await page.locator('.window.active .menubar-item', { hasText: new RegExp(`^${top}$`) }).click(); await page.locator('.menu .menu-item', { hasText: item }).first().click(); };
export async function drag(page, from, to, { steps = 8 } = {}) { await page.mouse.move(...from); await page.mouse.down(); await page.mouse.move(...to, { steps }); await page.mouse.up(); }
export const center = async (l) => { const b = await l.boundingBox(); return [b.x + b.width / 2, b.y + b.height / 2]; };
