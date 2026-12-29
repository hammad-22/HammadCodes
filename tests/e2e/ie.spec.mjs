import { test, expect, desk, launch, menu } from './helpers.mjs';

const web = { annotation: [{ type: 'visits-web' }, { type: 'expects-console' }] };
/** Answers for the whole web: sites that refuse to be framed say so, as the real ones do. */
const internet = (context) => context.route(/^https?:\/\/(?!127\.0\.0\.1)/, (r) => { const u = new URL(r.request().url()); return r.fulfill({ contentType: 'text/html', headers: /archive|wikipedia|rentback/.test(u.hostname) ? {} : { 'x-frame-options': 'DENY' }, body: `<title>${u.hostname}</title><h1>${u.hostname}${u.pathname}</h1><a href="https://example.org/next" target="_blank">next</a>` }); });
const type = async (page, t) => { const a = page.locator('.window.active').getByLabel('Address', { exact: true }); await a.fill(t); await a.press('Enter'); };

test('a site that may be shown opens in the window, and its links to new windows work', web, async ({ page, context }) => {
  await internet(context); await desk(page); const w = await launch(page, 'browser'); await type(page, 'en.wikipedia.org/wiki/Windows_XP'); const f = page.frameLocator('.web-view iframe'); await expect(f.locator('h1')).toHaveText('en.wikipedia.org/wiki/Windows_XP'); await expect(w.locator('.statusbar')).toContainText('Done'); await expect(w.locator('.web-note')).toBeHidden(); expect(context.pages()).toHaveLength(1);
  const [tab] = await Promise.all([context.waitForEvent('page'), f.locator('a').click()]); await expect(tab.locator('h1')).toHaveText('example.org/next');
});
test('a site that refuses opens in a new tab at once, with no error, and only when it is asked for', web, async ({ page, context }) => {
  await internet(context); await desk(page); const w = await launch(page, 'browser'); const [tab] = await Promise.all([context.waitForEvent('page'), type(page, 'github.com/hammad-22')]); await expect(tab.locator('h1')).toHaveText('github.com/hammad-22'); expect(await tab.evaluate(() => window.opener)).toBeNull(); await expect(w.locator('.web-blocked')).toContainText('open in a new tab'); await expect(w).not.toContainText(/does not allow|cannot be|can't/i);
  await type(page, 'home'); await w.getByRole('button', { name: 'Back', exact: true }).click(); await expect(w.locator('.web-blocked')).toBeVisible(); await page.keyboard.press('F5'); await page.waitForTimeout(300); expect(context.pages()).toHaveLength(2);
});
test('a browser that holds back new tabs still leaves one clear button', web, async ({ page, context }) => {
  await internet(context); await page.addInitScript(() => { window.open = () => null; }); await desk(page); const w = await launch(page, 'browser'); await type(page, 'linkedin.com/in/someone'); const b = w.getByRole('link', { name: 'Open linkedin.com in a new tab' }); await expect(b).toBeVisible(); const [tab] = await Promise.all([context.waitForEvent('page'), b.click()]); await expect(tab.locator('h1')).toHaveText('linkedin.com/in/someone');
});
test('Year of the Web shows any address in the window as it was, and Back to today returns', web, async ({ page, context }) => {
  await internet(context); await desk(page); const w = await launch(page, 'browser'); await w.getByRole('button', { name: 'Yahoo!' }).click(); const f = page.frameLocator('.web-view iframe'); await expect(f.locator('h1')).toHaveText('web.archive.org/web/20030615000000if_/http://www.yahoo.com/'); await expect(w.locator('.web-note')).toContainText('around 2003'); await expect(w.getByLabel('Address', { exact: true })).toHaveValue('http://www.yahoo.com/'); expect(context.pages()).toHaveLength(1);
  await menu(page, 'View', 'Year of the Web'); await page.locator('.menu .menu-item', { hasText: '1999' }).click(); await expect(f.locator('h1')).toContainText('/web/19990615'); const [tab] = await Promise.all([context.waitForEvent('page'), w.getByRole('button', { name: 'Back to today' }).click()]); await expect(tab.locator('h1')).toHaveText('www.yahoo.com/');
});
test('words in the Address bar search the web in a new tab', web, async ({ page, context }) => {
  await internet(context); await desk(page); await launch(page, 'browser'); const [tab] = await Promise.all([context.waitForEvent('page'), type(page, 'windows xp pinball')]); expect(tab.url()).toBe('https://duckduckgo.com/?q=windows%20xp%20pinball');
});
