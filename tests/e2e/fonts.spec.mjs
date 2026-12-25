import { test, expect, desk } from './helpers.mjs';

test('Extra Large Fonts: no program or text is cut off sideways', async ({ page }) => {
  test.setTimeout(90000); await desk(page); await page.evaluate(() => XP.os.settings.set('fontSize', 'xlarge'));
  const bad = await page.evaluate(async () => {
    const out = [];
    for (const id of ['binprops', 'region', 'power', 'narrator', 'utilman', 'inetopt', 'magnifier', 'backgammon', 'eventvwr', 'devmgr', 'spades', 'regedit', 'transfer', 'security', 'about', 'resume', 'projects', 'contact', 'explorer', 'run', 'search', 'help', 'taskmgr', 'display', 'notepad', 'wordpad', 'calculator', 'browser', 'paint', 'media', 'volume', 'mines', 'solitaire', 'hearts', 'reversi', 'checkers', 'moviemaker', 'recorder', 'osk', 'mail', 'compose', 'addresses', 'tour', 'restore', 'programs', 'fonts', 'folderopts', 'printers', 'addprinter', 'netstatus', 'tasks', 'addtask', 'access', 'control', 'sounds', 'mouse', 'users', 'datetime', 'taskbar', 'system']) {
      const w = XP.launch(id, {}, { force: true }); await new Promise((r) => setTimeout(r, 60)); const box = w.el.getBoundingClientRect(), body = w.body;
      if (body.scrollWidth > body.clientWidth + 1) out.push(`${id}: body is ${body.scrollWidth - body.clientWidth} too wide`); if (body.scrollHeight > body.clientHeight + 1) out.push(`${id}: body is ${body.scrollHeight - body.clientHeight} too tall`);
      for (const b of w.el.querySelectorAll('button, select, input, legend, h2')) { const r = b.getBoundingClientRect(); if (r.width && (r.right > box.right + 1 || r.left < box.left - 1) && !b.closest('.scroll')) out.push(`${id}: "${(b.textContent || b.id).slice(0, 30)}" sticks out`); if (b.matches('.btn, .tab') && b.scrollWidth > b.clientWidth + 1) out.push(`${id}: "${b.textContent}" is clipped`); }
      w.destroy();
    }
    return out;
  });
  expect(bad).toEqual([]);
});
