// Every program, for the tests that sweep through all of them. A test in
// looks.spec.mjs fails when a new program is missing here.
export const PROGRAMS = `explorer about resume projects contact run taskmgr display search tour help restore programs fonts unused printers printqueue addprinter camera remote remotepc photoprint briefcase netstatus netconn newconn netsetup workgroup eudcedit clipbrd compat wupdate components addplace tasks addtask taskprops
  security regedit gpedit drwatson admintools compmgmt netshare shrpubw iexpress package msconfig services perfmon eventvwr devmgr transfer addshortcut control sounds speech mouse users datetime access folderopts taskbar accwiz system joy hdwwiz works frontpage notepad wordpad charmap viewer volume defrag cleanup backup hyperterm msinfo dxdiag winver
  osk narrator utilman zipfolder extract region power binprops inetopt magnifier cmd edit calculator browser mail messenger chat compose mailopt mailread addresses contactprops paint media recorder moviemaker mines reversi checkers solitaire
  whiteboard sigverif journal stickynotes alarm cdlabel analog dancer wpchanger inkwell lightleak swatchbook slides crop film wash vault skim bowling tilt ski powercalc tweakui deskman resizer slidewizard freecell spider hearts spades backgammon pinball orbit`.split(/\s+/);
/** Gives the page the list as IDS, and ARGS for programs that need something to open. */
export const arm = (page, ids = PROGRAMS) => page.evaluate(async (list) => {
  const v = XP.os.vfs; window.IDS = list;
  window.zipId ??= (await XP.os.files.zip(['readme'])).id; XP.os.wm.windows.slice().forEach((w) => w.destroy());
  if (!v.has(window.bagId)) { const bag = v.mkdir('root', 'Bag'); v.mark([[bag.id, { briefcase: true }]]); const n = v.create('documents', { name: 'bagged.txt', content: 'one' }); await XP.os.files.transfer([n.id], bag.id, 'copy'); v.update(n.id, 'two'); window.bagId = bag.id; }
  if (!v.has(window.setupId)) { const m = await import('/js/core/package.js'); window.setupId = v.create('documents', { name: 'Setup.exe', content: await m.buildPackage(v, { ...m.FRESH, title: 'Setup', prompt: 'Do you want to go on?', license: v.path('readme'), files: [v.path('readme')], run: false }) }).id; }
  window.ARGS = { package: { file: window.setupId }, briefcase: { ids: [window.bagId] }, mailread: { id: 'welcome' }, zipfolder: { file: v.has(window.zipId) && window.zipId }, extract: { file: window.zipId }, taskprops: { task: 'look' } };
  XP.os.settings.set('tasks', [{ id: 'look', name: 'Paint', app: 'paint', when: 'daily', time: '09:00', day: 1, on: false, last: 0 }]);
}, ids);
