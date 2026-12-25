import test from 'node:test';
import assert from 'node:assert/strict';
const data = new Map(); globalThis.localStorage = { setItem: (k, v) => { if (v.length > 60000) throw new Error('full'); data.set(k, String(v)); }, getItem: (k) => data.get(k) ?? null, removeItem: (k) => data.delete(k) };
const { points, savePoint, checkpoint, applyPoint } = await import('../../js/core/restore.js');
const { seedTree } = await import('../../js/core/vfs-seed.js');
const { storage } = await import('../../js/core/storage.js');
test('restore points: saved, one a day, capped, and applied', () => {
  const disk = seedTree(), noon = Date.parse('2026-01-02T12:00'); storage.write('settings', { volume: 0.3 });
  assert.equal(checkpoint(disk, noon), true); assert.equal(checkpoint(disk, noon + 3600e3), false); assert.equal(checkpoint(disk, noon + 864e5), true);
  for (let i = 0; i < 9; i++) savePoint(`Point ${i}`, disk, noon + 2 * 864e5 + i); assert.ok(points().length <= 6); assert.equal(points()[0].name, 'Point 8');
  storage.write('settings', { volume: 1 }); assert.equal(applyPoint(points()[0]), true); assert.deepEqual(storage.read('settings', null), { volume: 0.3 });
});
test('restore points: a disk too big for this browser is refused, and bad data is ignored', () => {
  const disk = seedTree(); const n = Object.values(disk.nodes).find((x) => typeof x.content === 'string'); n.content = 'x'.repeat(70000);
  assert.equal(savePoint('Too big', disk), false); assert.deepEqual(points(), []); storage.write('restore', [{ at: 1 }]); assert.deepEqual(points(), []);
});
test('restore points: mail written since then is kept', () => {
  const disk = seedTree(), now = [{ id: 'b', folder: 'drafts', subject: 'New', body: '', at: 2 }]; storage.write('settings', { volume: 0.2, mailItems: [] }); savePoint('Before', disk);
  storage.write('settings', { volume: 1, mailItems: now }); assert.equal(applyPoint(points()[0]), true); assert.deepEqual(storage.read('settings', null), { volume: 0.2, mailItems: now });
});
