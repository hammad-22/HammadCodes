// Choosing and testing the speakers and the microphone, with the pretend devices of Chromium.
import { test, expect, desk, launch } from './helpers.mjs';
test.use({ launchOptions: { args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'] } });
/** The flag above allows the microphone from the start, so this keeps the names back until the page asks, as for a first visit. */
const shy = (page) => page.addInitScript(() => { const m = navigator.mediaDevices, list = m.enumerateDevices.bind(m), ask = m.getUserMedia.bind(m); let told = false; m.enumerateDevices = async () => (await list()).map((d) => (told ? d : { kind: d.kind, deviceId: '', label: '' })); m.getUserMedia = async (c) => { const s = await ask(c); told = true; return s; }; });
const sheet = (page) => page.locator('.window[data-app="sounds"]');

test('Audio: the devices are listed after permission, and the choice is used and kept', async ({ page }) => {
  await shy(page); await desk(page); await launch(page, 'sounds', { tab: 'audio' }); const w = sheet(page), out = w.getByLabel('Default device:').first(), mic = w.getByLabel('Default device:').last(); await expect(out.locator('option')).toHaveCount(1);
  await w.getByRole('button', { name: 'Find Devices' }).click(); await expect.poll(() => out.locator('option').count()).toBeGreaterThan(1); await expect.poll(() => mic.locator('option').count()).toBeGreaterThan(1); await expect(w.getByRole('button', { name: 'Find Devices' })).toBeHidden();
  await out.selectOption({ index: 1 }); await mic.selectOption({ index: 1 }); const picked = [await out.inputValue(), await mic.inputValue()]; await w.getByRole('button', { name: 'OK' }).click(); expect(await page.evaluate(() => ['speakerId', 'micId'].map((k) => XP.os.settings.get(k)))).toEqual(picked);
  await page.evaluate(() => { const real = navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices); window.asked = []; navigator.mediaDevices.getUserMedia = (c) => { window.asked.push(c); return real(c); }; });
  await launch(page, 'recorder'); await page.locator('.window[data-app="recorder"]').getByRole('button', { name: 'Record' }).click(); await expect.poll(() => page.evaluate(() => window.asked[0]?.audio?.deviceId?.ideal)).toBe(picked[1]);
});
test('Audio: sounds go to the chosen speakers, and back to the usual ones when those are gone', async ({ page }) => {
  await page.addInitScript(() => { window.sinks = []; AudioContext.prototype.setSinkId = function (id) { window.sinks.push(id); return id === 'gone' ? Promise.reject(new DOMException('no', 'NotFoundError')) : Promise.resolve(); }; });
  await desk(page); await page.mouse.click(600, 400); await page.evaluate(() => { XP.os.play('ding', { always: true }); XP.os.settings.set('speakerId', 'desk-speakers'); }); expect(await page.evaluate(() => window.sinks)).toEqual(['desk-speakers']);
  await page.evaluate(() => XP.os.settings.set('speakerId', 'gone')); await expect.poll(() => page.evaluate(() => window.sinks)).toEqual(['desk-speakers', 'gone', '']);
  await launch(page, 'sounds', { tab: 'audio' }); await expect(sheet(page).getByLabel('Default device:').first().locator('option:checked')).toHaveText('The device you chose (not connected)');
});
test('Voice and Hardware: the meter hears the microphone, and the devices are listed', async ({ page }) => {
  await desk(page); await launch(page, 'sounds', { tab: 'voice' }); const w = sheet(page); await w.getByRole('button', { name: 'Test Microphone' }).click(); await expect(w).toContainText('The microphone works.', { timeout: 10000 });
  await w.getByRole('button', { name: 'Stop' }).click(); await expect(w.getByRole('meter')).toHaveAttribute('aria-valuenow', '0'); await w.getByRole('tab', { name: 'Hardware' }).click(); await expect.poll(() => w.locator('.pick').count()).toBeGreaterThan(2); await w.locator('.pick', { hasText: 'Camera' }).first().click(); await expect(w).toContainText('Type: Camera');
  await w.getByRole('button', { name: 'Open Device Manager' }).click(); await expect(page.locator('.window[data-app="devmgr"]')).toBeVisible();
});
test('without a microphone it says so', async ({ page }) => {
  await shy(page);
  await page.addInitScript(() => { navigator.mediaDevices.getUserMedia = () => Promise.reject(new DOMException('no', 'NotFoundError')); }); await desk(page); await launch(page, 'sounds', { tab: 'voice' }); const w = sheet(page); await w.getByRole('button', { name: 'Test Microphone' }).click(); await expect(w).toContainText('No microphone was found.');
  await w.getByRole('tab', { name: 'Audio' }).click(); await w.getByRole('button', { name: 'Find Devices' }).click(); await expect(w).toContainText('No microphone was found.');
});
test('Speech: picks a voice and speed, and reads the text', async ({ page }) => {
  await page.addInitScript(() => { const v = ['Ada', 'Ben'].map((name) => ({ name, lang: 'en-US', localService: true, default: name === 'Ada' })); window.said = []; Object.defineProperty(window, 'speechSynthesis', { value: { getVoices: () => v, cancel() {}, speak: (u) => window.said.push(u), addEventListener() {}, removeEventListener() {} } }); window.SpeechSynthesisUtterance = class { constructor(text) { this.text = text; } }; });
  await desk(page); await launch(page, 'speech'); const w = page.locator('.window[data-app="speech"]'); await w.getByLabel('Voice selection').first().selectOption('Ben'); await expect(w.getByLabel('Text for the preview')).toHaveValue(/selected Ben as/); await w.getByLabel('Text for the preview').fill('Hello there'); await w.getByRole('slider', { name: 'Voice speed' }).fill('1.5');
  await w.getByRole('button', { name: 'Preview Voice' }).click(); expect(await page.evaluate(() => { const u = window.said[0]; return [u.text, u.voice.name, u.rate]; })).toEqual(['Hello there', 'Ben', 1.5]); await w.getByRole('button', { name: 'Stop' }).click(); await w.getByRole('button', { name: 'OK' }).click(); expect(await page.evaluate(() => XP.os.settings.get('narratorVoice'))).toBe('Ben');
});
