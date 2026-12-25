import { test, expect, desk, launch } from './helpers.mjs';

// Pictures are per system (fonts differ). Make yours with: npm run test:e2e -- visual --update-snapshots
const still = async (page) => { await page.clock.setFixedTime(new Date('2026-05-04T10:30:00')); await desk(page); };
for (const [w, h] of [[375, 667], [768, 1024], [1440, 900], [2560, 1440]]) test(`desktop at ${w}`, async ({ page }) => { await page.setViewportSize({ width: w, height: h }); await still(page); await expect(page).toHaveScreenshot(`desktop-${w}.png`); });
for (const id of ['about', 'resume', 'projects', 'contact', 'explorer', 'notepad', 'calculator', 'paint', 'display', 'mines', 'browser']) test(`window: ${id}`, async ({ page }) => { await still(page); await expect(await launch(page, id)).toHaveScreenshot(`${id}.png`); });
test('Start menu', async ({ page }) => { await still(page); await page.click('#start-button'); await expect(page.locator('.start-menu')).toHaveScreenshot('start.png'); });
