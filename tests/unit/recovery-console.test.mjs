import test from 'node:test';
import assert from 'node:assert/strict';
import { HELP, recoveryConsole, words } from '../../js/core/recovery-console.js';
import { services } from '../../js/core/services.js';
import { Vfs } from '../../js/core/vfs.js';
import { seedTree } from '../../js/core/vfs-seed.js';

const make = () => { const vfs = new Vfs(seedTree()); let flags = ['/noguiboot']; const c = recoveryConsole({ vfs, services, flags: { get: () => flags, clear: () => { flags = []; } } }); return { vfs, c, run: (l) => { const r = c.run(l); return Array.isArray(r) ? r.join('\n') : r; } }; };
test('files: walk, list, make, copy, rename and delete', () => {
  const { vfs, c, run } = make(); assert.equal(c.prompt(), 'C:\\>'); vfs.create('documents', { name: 'a b.txt', content: 'one\ntwo\n' }); run(`cd "${vfs.path('documents')}"`); assert.equal(c.prompt(), `${vfs.path('documents')}>`); assert.match(run('dir *.txt'), /a b\.txt/); assert.equal(run('type "a b.txt"'), 'one\ntwo');
  assert.match(run('copy "a b.txt" c.txt'), /1 file/); const over = run('copy "a b.txt" c.txt'); assert.match(over.ask, /Overwrite c\.txt/); assert.match(over.yes().join(), /1 file/); assert.match(run('copy *.txt x'), /Wildcards/); run('md Deep'); run('ren c.txt d.txt'); assert.ok(vfs.childNamed('documents', 'd.txt')); run('del d.txt'); assert.equal(vfs.childNamed('documents', 'd.txt'), null);
  run('cd Deep'); assert.match(run('rd ..\\Deep'), /Leave it first/); run('cd..'); run('rd Deep'); assert.equal(vfs.childNamed('documents', 'Deep'), null); run('attrib +rh "a b.txt"'); assert.deepEqual([vfs.childNamed('documents', 'a b.txt').readOnly, vfs.childNamed('documents', 'a b.txt').hidden], [true, true]); assert.match(run('dir'), /-rh-.*a b\.txt/); run('systemroot'); assert.equal(c.prompt(), 'C:\\>'); assert.match(run('cd nowhere'), /cannot find/);
});
test('services change their start type, and the Event Log stays', () => {
  const { run } = make(); assert.match(run('disable AudioSrv'), /SERVICE_AUTO_START[^]*SERVICE_DISABLED/); assert.equal(services.startup('audio'), 'disabled'); assert.match(run('listsvc'), /AudioSrv\s+Disabled/); run('enable AudioSrv SERVICE_DEMAND_START'); assert.equal(services.startup('audio'), 'manual'); run('enable Windows Audio'); assert.equal(services.startup('audio'), 'auto'); assert.match(run('disable Eventlog'), /cannot do without/); assert.match(run('disable nothing'), /cannot be located/);
});
test('starting up, help and odd input', () => {
  const { run } = make(); assert.match(run('bootcfg /list'), /noguiboot/); const f = run('fixboot'); assert.match(f.ask, /Are you sure/); f.yes(); assert.doesNotMatch(run('bootcfg /list'), /noguiboot/); assert.deepEqual(run('cls'), { clear: true }); assert.deepEqual(run('exit'), { exit: true }); assert.match(run('chkdsk'), /good condition/);
  for (const [k] of HELP) { assert.match(run('help'), new RegExp(`^${k} `, 'm')); assert.doesNotMatch(run(`${k} /?`), /no help/); } assert.match(run('constructor'), /not recognized/); assert.match(run('del'), /not valid/); assert.equal(run('   '), ''); assert.deepEqual(words('a "b c" d'), ['a', 'b c', 'd']);
});
