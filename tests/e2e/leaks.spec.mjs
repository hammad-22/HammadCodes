import { test, expect, desk } from './helpers.mjs';

for (const id of ['binprops', 'region', 'power', 'narrator', 'utilman', 'inetopt', 'magnifier', 'backgammon', 'eventvwr', 'devmgr', 'spades', 'regedit', 'transfer', 'security', 'about', 'resume', 'projects', 'contact', 'explorer', 'run', 'search', 'help', 'taskmgr', 'display', 'notepad', 'wordpad', 'charmap', 'viewer', 'cmd', 'calculator', 'browser', 'paint', 'media', 'volume', 'defrag', 'cleanup', 'msinfo', 'winver', 'mines', 'solitaire', 'freecell', 'spider', 'hearts', 'recorder', 'osk', 'mail', 'compose', 'addresses', 'reversi', 'checkers', 'moviemaker', 'tour', 'restore', 'programs', 'fonts', 'folderopts', 'unused', 'printers', 'addprinter', 'netstatus', 'addplace', 'tasks', 'addtask', 'addshortcut', 'access', 'pinball', 'orbit', 'control', 'sounds', 'mouse', 'users', 'datetime', 'taskbar', 'system']) {
  test(`${id}: opened and closed 50 times leaves nothing behind`, async ({ page }) => {
    await desk(page); await page.mouse.click(700, 420);
    const r = await page.evaluate(async (app) => {
      const { os, live, soundState } = XP, pause = () => new Promise((f) => setTimeout(f, 12)), snap = () => ({ ...live, nodes: document.querySelectorAll('*').length, windows: os.wm.windows.length, channels: soundState().channels });
      const once = async () => { const w = os.launch(app, {}, { force: true }); w.el.querySelector('.mp-play, .pb-cover .btn')?.click(); await pause(); w.destroy(); await pause(); };
      for (let i = 0; i < 3; i++) await once(); await new Promise((f) => setTimeout(f, 300)); const before = snap(); for (let i = 0; i < 50; i++) await once(); await new Promise((f) => setTimeout(f, 300)); return { before, after: snap() };
    }, id);
    expect(r.after).toEqual(r.before);
  });
}
