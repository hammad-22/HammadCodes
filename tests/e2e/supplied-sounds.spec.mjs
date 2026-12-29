// Proves that the preview file, opened from the disk, plays Hammad's own XP sounds.
// Each test does what a person would do, then compares what went to the speakers with
// the original file, sample by sample. The files are not in the public repository, so
// without local/originals/sounds these tests are skipped. Build first: npm run bundle.
import { test as base, expect } from '@playwright/test';
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';

const at = (p) => fileURLToPath(new URL(`../../${p}`, import.meta.url)), WAVS = at('local/originals/sounds/'), FILE = at('dist/Windows-XP-preview.html');
/** Event in Sounds and Audio Devices, and the name of its file in the zip. This is the sound scheme of Windows XP. */
const SCHEME = {
  'Start Windows': 'Windows XP Startup', 'Exit Windows': 'Windows XP Shutdown', 'Windows Logon': 'Windows XP Logon Sound', 'Windows Logoff': 'Windows XP Logoff Sound',
  Asterisk: 'Windows XP Error', 'Critical Stop': 'Windows XP Critical Stop', Exclamation: 'Windows XP Exclamation', 'Default Beep': 'Windows XP Ding',
  'Device Connect': 'Windows XP Hardware Insert', 'Device Disconnect': 'Windows XP Hardware Remove', 'Low Battery Alarm': 'Windows XP Battery Low', 'Critical Battery Alarm': 'Windows XP Battery Critical',
  Minimize: 'Windows XP Minimize', Restore: 'Windows XP Restore', 'Empty Recycle Bin': 'Windows XP Recycle', 'Print Complete': 'Windows XP Print complete',
  'Start Navigation': 'Windows XP Start', 'System Notification': 'Windows XP Balloon', 'Messenger: Message Arrives': 'Windows XP Notify',
};
const ORIGINALS = Object.fromEntries([...new Set(Object.values(SCHEME))].map((n) => [n, existsSync(`${WAVS}${n}.wav`) ? readFileSync(`${WAVS}${n}.wav`).toString('base64') : '']));

const test = base.extend({ page: async ({ page }, use) => {
  test.skip(!existsSync(WAVS) || !existsSync(FILE), 'needs the supplied sounds in local/ and a built preview');
  const errors = []; page.on('pageerror', (e) => errors.push(e.message));
  await page.addInitScript(() => {
    globalThis.sent = []; globalThis.synth = 0; const start = AudioBufferSourceNode.prototype.start, beep = OscillatorNode.prototype.start;
    AudioBufferSourceNode.prototype.start = function (...a) { if (!this.loop) globalThis.sent.push(this.buffer); return start.apply(this, a); };
    OscillatorNode.prototype.start = function (...a) { globalThis.synth += 1; return beep.apply(this, a); };
    window.print = () => {}; globalThis.power = Object.assign(new EventTarget(), { level: 0.8, charging: false, chargingTime: Infinity, dischargingTime: 7200 }); Object.defineProperty(navigator, 'getBattery', { value: async () => globalThis.power });
  });
  await use(page); expect(errors).toEqual([]);
} });

/** Names every sound sent to the speakers since the last call. A buffer that matches no original, or any built-in tone, says so. */
const heard = (page) => page.evaluate(async (files) => {
  globalThis.known ||= await Promise.all(Object.entries(files).map(async ([name, b64]) => [name, await new OfflineAudioContext(1, 1, 44100).decodeAudioData(Uint8Array.from(atob(b64), (c) => c.charCodeAt(0)).buffer)]));
  const same = (a, b) => a.length === b.length && a.numberOfChannels === b.numberOfChannels && [...Array(a.numberOfChannels).keys()].every((ch) => { const x = a.getChannelData(ch), y = b.getChannelData(ch); return x.every((v, i) => v === y[i]); });
  const out = globalThis.sent.splice(0).map((b) => globalThis.known.find(([, k]) => same(b, k))?.[0] || `unknown sound, ${b.duration.toFixed(2)} s`); if (globalThis.synth) out.push('built-in tone'); globalThis.synth = 0; return out;
}, ORIGINALS);
const plays = async (page, event) => { const got = []; await expect.poll(async () => { got.push(...await heard(page)); return got; }, { message: event }).toEqual([SCHEME[event]]); await page.waitForTimeout(250); expect(await heard(page), `after ${event}`).toEqual([]); };
const user = (page) => page.locator('.login-user').first(), desktop = (page) => expect(page.locator('html')).toHaveAttribute('data-state', 'desktop');
async function ready(page) { await page.addInitScript(() => { if (!localStorage.getItem('xp.settings')) localStorage.setItem('xp.settings', '{"visits":3}'); }); await page.goto(`${pathToFileURL(FILE)}?boot=skip`); await desktop(page); await page.waitForTimeout(2200); await page.mouse.click(700, 300); await page.waitForTimeout(200); await heard(page); }

for (const [how, wait] of [['at once', 0], ['after ten seconds on the Welcome screen', 10_000]]) test(`starting Windows and signing in ${how} plays the startup sound`, async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('xp.settings', '{"visits":3}')); await page.goto(String(pathToFileURL(FILE))); await user(page).waitFor(); await page.waitForTimeout(wait); expect(await heard(page)).toEqual([]); await user(page).click(); await plays(page, 'Start Windows');
});
test('the startup sound plays when a key or a click skips the boot screen', async ({ page }) => {
  await page.goto(String(pathToFileURL(FILE))); await page.mouse.click(400, 300); await user(page).click(); const got = []; await expect.poll(async () => { got.push(...await heard(page)); return got; }).toEqual([SCHEME['Start Windows']]);
});
test('log off, log on, switch user and shut down', async ({ page }) => {
  await ready(page); await page.locator('#start-button').click(); await page.locator('.start-menu').getByRole('button', { name: 'Log Off' }).click(); await page.getByRole('button', { name: 'Log Off', exact: true }).last().click(); await plays(page, 'Windows Logoff');
  await user(page).click(); await plays(page, 'Windows Logon'); await desktop(page); await page.waitForTimeout(2000); await heard(page);
  await page.locator('#start-button').click(); await page.locator('.start-menu').getByRole('button', { name: 'Turn Off Computer' }).click(); await page.getByRole('button', { name: 'Turn Off', exact: true }).last().click(); await plays(page, 'Exit Windows');
});
test('message boxes: information, error and warning; a question is silent, as in XP', async ({ page }) => {
  await ready(page); const box = async (icon, event) => { await page.evaluate((i) => { XP.os.dialogs.alert({ title: 'Test', text: 'Test', icon: i }); }, icon); if (event) await plays(page, event); else { await page.waitForTimeout(400); expect(await heard(page)).toEqual([]); } await page.keyboard.press('Escape'); };
  await box('info', 'Asterisk'); await box('error', 'Critical Stop'); await box('warning', 'Exclamation'); await box('question', null);
  await page.keyboard.press('Control+Alt+r'); await page.evaluate(() => { XP.launch('run'); }); const run = page.locator('.window[data-app="run"]'); await run.locator('input').fill('no such program'); await page.keyboard.press('Enter'); await plays(page, 'Critical Stop');
});
test('windows: minimize, restore, and the click of Explorer', async ({ page }) => {
  await ready(page); await page.evaluate(() => { XP.launch('explorer', { folder: 'documents' }); }); const w = page.locator('.window[data-app="explorer"]'); await w.waitFor(); await page.waitForTimeout(300); await heard(page);
  await w.getByRole('button', { name: 'Minimize' }).click(); await plays(page, 'Minimize'); await page.locator('#taskbar').getByRole('button', { name: /My Documents/ }).click(); await plays(page, 'Restore');
  await page.evaluate(() => { XP.launch('explorer', { folder: 'documents' }); }); await page.locator('.window.active').getByRole('button', { name: 'Up one level' }).first().click(); await page.waitForTimeout(400); await heard(page); await page.locator('.window.active').getByRole('button', { name: 'Back', exact: true }).click(); await plays(page, 'Start Navigation');
});
test('the Recycle Bin, a printed document, a notification and a message', async ({ page }) => {
  await ready(page); await page.evaluate(() => { const { vfs } = XP.os; vfs.trash(vfs.create('documents', { name: 'old.txt', content: 'x' }).id); XP.launch('explorer', { folder: 'trash' }); }); await page.getByRole('button', { name: 'Empty the Recycle Bin' }).click(); await page.waitForTimeout(400); await heard(page); await page.getByRole('button', { name: 'Yes', exact: true }).click(); await plays(page, 'Empty Recycle Bin');
  await page.evaluate(() => { XP.os.settings.set('printers', { text: 'Text Files', def: 'text' }); XP.os.printText('Letter', 'Hello'); }); await plays(page, 'Print Complete'); await page.getByRole('button', { name: 'Close notification' }).click(); await expect(page.locator('.balloon')).toHaveCount(0);
  await page.evaluate(() => { XP.os.notify({ title: 'Test', text: 'Test', icon: 'info' }); }); await plays(page, 'System Notification');
  await page.evaluate(() => { XP.launch('chat'); }); const c = page.getByLabel('Type your message'); await c.waitFor(); await page.waitForTimeout(400); await heard(page); await c.fill('hello'); await page.keyboard.press('Enter'); await plays(page, 'Messenger: Message Arrives');
});
test('losing the network and getting it back', async ({ page, context }) => { await ready(page); await context.setOffline(true); await plays(page, 'Device Disconnect'); await context.setOffline(false); await plays(page, 'Device Connect'); });
test('the battery alarms', async ({ page }) => {
  await ready(page); await page.evaluate(() => { const s = XP.os.settings, a = s.get('powerAlarms'); s.set('powerAlarms', { ...a, low: { ...a.low, sound: true } }); }); // the low alarm only shows a message until this is on, as in XP
  for (const [level, event] of [[0.08, 'Low Battery Alarm'], [0.02, 'Critical Battery Alarm']]) { await page.evaluate((l) => { power.level = l; power.dispatchEvent(new Event('levelchange')); }, level); await plays(page, event); }
});
test('every event in Sounds and Audio Devices plays the file that Windows XP uses for it', async ({ page }) => {
  await ready(page); await page.evaluate(() => { XP.launch('sounds', { tab: 'sounds' }); }); const list = page.getByRole('listbox', { name: 'Program events' }), names = (await list.getByRole('option').allInnerTexts()).map((t) => t.split('\n')[0].trim());
  expect(names.filter((n) => !SCHEME[n]).sort()).toEqual(['Messenger: Nudge', 'Question']); for (const n of Object.keys(SCHEME)) { await list.getByRole('option').nth(names.indexOf(n)).click(); await heard(page); await page.getByRole('button', { name: 'Play the selected sound' }).click(); await plays(page, n); }
});
