import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Neighbors } from '../../js/core/neighbors.js';

/** Channels that reach each other at once, as tabs of one browser do. */
const wire = () => { const all = new Set(); return class { constructor() { all.add(this); } postMessage(m) { const c = structuredClone(m); for (const o of all) if (o !== this) o.onmessage?.({ data: c }); } }; };
const tab = (Channel, id, base = 'PC') => new Neighbors({ Channel, id, base: () => base });

test('tabs find each other, and each has a name of its own', () => { const C = wire(), a = tab(C, 'b'), b = tab(C, 'c'), c = tab(C, 'd'); assert.deepEqual([a, b, c].map((x) => x.name), ['PC', 'PC-2', 'PC-3']); assert.deepEqual(a.list().map((o) => o.name), ['PC-2', 'PC-3']); let told = 0; a.on('change', () => told++); b.leave(); assert.deepEqual(a.list().map((o) => o.name), ['PC-3']); assert.equal(told, 1); tab(C, 'e'); assert.deepEqual(a.list().map((o) => o.name), ['PC-2', 'PC-3']); });
test('the window that was there first keeps its name', () => { const C = wire(), a = new Neighbors({ Channel: C, id: 'z', base: () => 'PC', born: 1 }), b = new Neighbors({ Channel: C, id: 'a', base: () => 'PC', born: 2 }); assert.deepEqual([a.name, b.name], ['PC', 'PC-2']); });
test('names stay apart whichever id came first, and a new name is told', () => { const C = wire(); let base = 'ONE'; const a = tab(C, 'z'), b = new Neighbors({ Channel: C, id: 'a', base: () => base }); assert.notEqual(a.name, b.name); assert.equal(new Set([a.n, b.n]).size, 2); base = 'TWO'; b.renamed(); assert.match(a.list()[0].name, /^TWO/); });
test('a message arrives where it was sent, and the sender hears whether it was shown', async () => { const C = wire(), a = tab(C, 'a'), b = tab(C, 'b'), c = tab(C, 'c'), got = []; b.accept = (m) => { got.push(m); return true; }; c.accept = () => false; assert.equal(await a.send('b', 'hello', 20), true); assert.equal(got[0].text, 'hello'); assert.equal(got[0].from, 'PC'); assert.equal(await a.send('c', 'hello', 20), false); assert.equal(await a.send('nobody', 'hello', 20), false); });
test('nonsense on the channel does nothing, and no channel is fine too', () => { const C = wire(), a = tab(C, 'a'), bad = new C(); for (const m of [null, 5, 'x', {}, { id: 'q', type: 'here', n: 'many' }, { id: 5, type: 'hello', n: 2 }, { id: 'q', type: 'send', to: 'a', text: {} }]) bad.postMessage(m); assert.deepEqual(a.list(), []); assert.equal(new Neighbors({ Channel: null, base: () => 'PC' }).name, 'PC'); });
