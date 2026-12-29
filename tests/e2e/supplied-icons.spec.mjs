// Proves that the preview file shows Hammad's own XP icons in the right places. The pictures
// are not in the public repository, so without local/icons these tests are skipped.
import { test, expect } from '@playwright/test';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';

const at = (p) => fileURLToPath(new URL(`../../${p}`, import.meta.url)), DIR = at('local/icons/'), FILE = at('dist/Windows-XP-preview.html');
const NAMES = existsSync(DIR) ? new Map(readdirSync(DIR).filter((f) => f.endsWith('.png')).map((f) => [`data:image/png;base64,${readFileSync(DIR + f).toString('base64')}`, f.replace(/-\d+\.png$/, '').replace('question', 'help')])) : new Map();
test.beforeEach(async ({ page }) => {
  test.skip(!NAMES.size || !existsSync(FILE), 'needs the supplied icons in local/ and a built preview'); await page.addInitScript(() => localStorage.setItem('xp.settings', '{"visits":3,"deskDocuments":true,"deskNetwork":true}'));
  await page.goto(`${pathToFileURL(FILE)}?boot=skip`); await expect(page.locator('html')).toHaveAttribute('data-state', 'desktop');
});
/** The supplied picture in an element: its name, or "drawn" for one of the site's own. */
const shown = async (l) => { const i = l.locator('.icon').first(); await i.waitFor(); const src = await i.getAttribute('src'); return src ? NAMES.get(src) || 'unknown' : 'drawn'; };
const all = async (rows) => { for (const [what, l, name] of rows) expect.soft(await shown(l), what).toBe(name); };

test('the desktop and the Start menu', async ({ page }) => {
  await page.evaluate(() => { for (const n of XP.os.vfs.children('trash')) XP.os.vfs.remove(n.id); }); const on = (n) => page.locator('#icons .fv-item', { hasText: n }); await all([['My Computer', on('My Computer'), 'computer'], ['My Documents', on('My Documents'), 'documents'], ['My Network Places', on('My Network Places'), 'network'], ['Internet Explorer', on('Internet'), 'browser'], ['empty bin', on('Recycle Bin'), 'recycle']]);
  await page.evaluate(() => { const v = XP.os.vfs; v.trash(v.create('documents', { name: 'a.txt', content: 'x' }).id); }); await expect.poll(() => shown(on('Recycle Bin'))).toBe('recycle-full');
  await page.locator('#start-button').click(); const s = (n) => page.locator('.start-menu').getByRole('button', { name: n, exact: true });
  await all([['My Documents', s('My Documents'), 'documents'], ['Recent', s('My Recent Documents'), 'documents.recent'], ['Pictures', s('My Pictures'), 'pictures'], ['Music', s('My Music'), 'music'], ['Computer', s('My Computer'), 'computer'], ['Places', s('My Network Places'), 'network'], ['Control Panel', s('Control Panel'), 'control'], ['Printers', s('Printers and Faxes'), 'print'], ['Help', s('Help and Support'), 'help'], ['Search', s('Search'), 'search'], ['Run', s('Run...'), 'run'], ['Log Off', s('Log Off'), 'logoff'], ['Turn Off', s('Turn Off Computer'), 'shutdown']]);
});
test('My Computer and Control Panel', async ({ page }) => {
  await page.evaluate(() => { XP.launch('explorer', { folder: 'computer' }); }); const d = (n) => page.locator('.drive', { hasText: n }); await all([['C:', d('(C:)'), 'drive'], ['A:', d('(A:)'), 'floppy'], ['D:', d('(D:)'), 'disc.drive'], ['documents', d('Shared Documents'), 'documents']]);
  await page.evaluate(() => { XP.os.settings.set('controlView', 'category'); XP.launch('control'); }); const c = (n) => page.locator('.window[data-app="control"] .cp-main button', { hasText: n }).first();
  await all([['Appearance', c('Appearance and Themes'), 'display.look'], ['Sounds', c('Sounds, Speech'), 'sounds'], ['Programs', c('Add or Remove'), 'addremove'], ['Accounts', c('User Accounts'), 'users'], ['Accessibility', c('Accessibility'), 'access'], ['Region', c('Date, Time'), 'link.region'], ['Printers', c('Printers and Other'), 'print.hardware'], ['Network', c('Network and Internet'), 'network.net'], ['Performance', c('Performance'), 'system.pie']]);
});
test('files, folders and message boxes', async ({ page }) => {
  await page.evaluate(() => { const v = XP.os.vfs, f = v.mkdir('documents', 'Test'); v.create(f.id, { name: 'n.txt', content: 'x' }); v.create(f.id, { name: 'b.bat', content: 'x' }); v.create(f.id, { name: 's.wav', content: 'x' }); v.mkdir(f.id, 'Sub'); XP.launch('explorer', { folder: f.id }); }); const i = (n) => page.locator('.window .fv-item', { hasText: n }).first();
  await all([['text', i('n.txt'), 'text'], ['batch file', i('b.bat'), 'batch'], ['sound', i('s.wav'), 'audio'], ['folder', i('Sub'), 'folder']]);
  for (const [k, n] of [['info', 'info'], ['question', 'help']]) { await page.evaluate((x) => { XP.os.dialogs.alert({ title: 'T', text: 'T', icon: x }); }, k); const src = await page.locator('.window.active img.icon-own').evaluateAll((l) => l.map((e) => e.src)); expect(src.map((x) => NAMES.get(x))).toContain(n); await page.keyboard.press('Escape'); }
});
test('every supplied picture is one that the site has a place for', async ({ page }) => { expect(await page.evaluate(() => Object.keys(globalThis.XP_ICONS).length)).toBe(new Set(readdirSync(DIR).map((f) => f.replace(/-\d+\.png$/, ''))).size); });
