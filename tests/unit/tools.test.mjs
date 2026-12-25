import test from 'node:test';
import assert from 'node:assert/strict';
import { assetSize, isText, pictureSrc } from '../../js/core/pictures.js';
import { seedTree, refreshSeeds, seedIds } from '../../js/core/vfs-seed.js';
import { existsSync, statSync } from 'node:fs';
test('sample pictures point at real files and state their true size', () => { const t = seedTree(); const pics = Object.values(t.nodes).filter((n) => n.parent === 'samples'); assert.equal(pics.length, 3); for (const p of pics) { const path = pictureSrc(p.content); assert.ok(existsSync(path), path); assert.equal(assetSize(p.content), statSync(path).size); assert.ok(!isText(p.content)); } });
test('only known picture addresses are shown', () => { for (const bad of ['asset:1:../secret.png', 'asset:1:https://x.test/a.png', 'https://x.test/a.png', 'data:text/html,x', 'hello', '']) assert.equal(pictureSrc(bad), null, bad); assert.equal(pictureSrc('data:image/png;base64,AA'), 'data:image/png;base64,AA'); assert.ok(isText('asset: notes')); });
test('a returning visitor gets the sample pictures once, and keeps them deleted', () => {
  const old = seedTree(); for (const id of ['samples', 'pic-meadow', 'pic-golden', 'pic-night']) delete old.nodes[id]; const before = seedIds().filter((id) => id !== 'samples' && !id.startsWith('pic-'));
  const t = refreshSeeds(structuredClone(old), before); assert.equal(t.nodes['pic-meadow'].parent, 'samples'); assert.ok(t.nodes.samples); const again = refreshSeeds(structuredClone(old), seedIds()); assert.ok(!again.nodes.samples && !again.nodes['pic-night']);
});
test('a disk from before My Network Places gains the folder and its links once', () => {
  const old = seedTree(); for (const id of Object.keys(old.nodes)) if (id === 'network' || id.startsWith('net-')) delete old.nodes[id];
  const t = refreshSeeds(old); assert.equal(t.nodes.network.name, 'My Network Places'); assert.ok(t.nodes['net-github']); delete t.nodes['net-github']; assert.ok(!refreshSeeds(t).nodes['net-github']);
});
