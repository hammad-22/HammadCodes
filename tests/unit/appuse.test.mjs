import test from 'node:test';
import assert from 'node:assert/strict';
import { SORTS, KINDS, currentFor, howOften } from '../../js/core/appuse.js';
import { noteUse } from '../../js/core/recent.js';
import { settings } from '../../js/core/settings.js';

test('each opening is counted with its day', () => {
  const day = new Date(2026, 0, 5, 23, 59); let u = noteUse({}, 'paint', day); u = noteUse(u, 'paint', new Date(2026, 1, 7));
  assert.deepEqual(u, { paint: [2, '2026-02-07'] }); assert.deepEqual(noteUse({}, 'paint', day).paint, [1, '2026-01-05']); settings.set('appUse', u); assert.deepEqual(settings.get('appUse'), u);
  assert.deepEqual(noteUse({}, 'constructor', day).constructor, [1, '2026-01-05']);
  for (const bad of [null, [], { a: 1 }, { a: [0, '2026-01-01'] }, { a: [1, 'soon'] }]) { settings.set('appUse', bad); assert.deepEqual(settings.get('appUse'), u); }
});
test('how often is told in words, and sorts the list', () => {
  assert.deepEqual([1, 3, 4, 9, 10].map(howOften), ['rarely', 'rarely', 'occasionally', 'occasionally', 'frequently']);
  const apps = ['C', 'A', 'B'].map((n) => ({ id: n, name: n })), use = { B: [5, '2026-01-01'], C: [2, '2026-03-01'] }, by = (k) => [...apps].sort(SORTS[k][1](use)).map((a) => a.id).join('');
  assert.equal(by('name'), 'ABC'); assert.equal(by('often'), 'BCA'); assert.equal(by('last'), 'CBA');
});
test('a kind of file has one current program, or none when they differ', () => {
  const text = KINDS.find((k) => k.id === 'text'); assert.equal(currentFor(text, () => 'notepad'), 'notepad'); assert.equal(currentFor(text, (e) => (e === 'md' ? 'wordpad' : 'notepad')), null);
});
test('every theme that comes with Windows is made of values the settings accept', async () => {
  const { THEMES } = await import('../../js/core/themes.js'); for (const t of THEMES) for (const [k, v] of Object.entries(t.values)) if (k !== 'wallpaper') assert.ok(settings.accepts(k, v), `${t.name}: ${k} ${v}`);
});
