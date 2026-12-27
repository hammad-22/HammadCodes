import test from 'node:test';
import assert from 'node:assert/strict';
import { STATIONS, radioSong } from '../../js/core/radio.js';

test('every station writes songs that differ, repeat for the same number and stay in range', () => {
  for (const s of STATIONS) {
    const seen = new Set();
    for (let n = 0; n < 40; n++) {
      const a = radioSong(s.id, n); assert.deepEqual(a, radioSong(s.id, n)); assert.ok(a.duration > 30 && a.duration < 180, `${a.duration}`); assert.match(a.title, /^[A-Z][a-z]+ [A-Z][a-z]+$/);
      for (const e of a.events) { assert.ok(e.t >= 0 && e.t < a.duration); if (e.fn !== 'noise') assert.ok(e.f > 30 && e.f < 3000, `${s.id} ${n} ${e.f}`); assert.ok(e.v <= 0.35); }
      seen.add(a.events.filter((e) => e.fn === 'bell').map((e) => e.f.toFixed(1)).join());
    }
    assert.ok(seen.size > 35, `${s.id} ${seen.size}`);
  }
  assert.equal(radioSong('nope', 1), null);
});
