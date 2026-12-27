import test from 'node:test';
import assert from 'node:assert/strict';
import { fromCards, isContacts, matches, resolve, toCard, written } from '../../js/core/contacts.js';

const ann = { id: 'a', first: 'Ann', last: 'Example', nick: 'annie', email: 'ann@example.com', street: '1 Main St; Apt 2', city: 'Town', notes: 'One, two\nthree', birthday: '1990-02-03', workPhone: '555-0100' }, bo = { id: 'b', first: 'Bo', email: 'bo@example.com' }, none = { id: 'c', first: 'Cy' }, team = { id: 't', group: true, name: 'Team', members: ['a', 'b', 'c', 'gone'] };

test('recipients: addresses, names, nicknames and groups, each once, and what is not known', () => {
  const r = resolve('Team; annie, Someone <new@example.org>; Cy; who; bad@', [ann, bo, none, team]);
  assert.deepEqual(r, { emails: ['ann@example.com', 'bo@example.com', 'new@example.org'], unknown: ['Cy', 'who', 'bad@'] });
  assert.equal(written(ann), 'Ann Example <ann@example.com>'); assert.equal(written({ id: 'x', first: 'A, <b>', email: 'x@y.zz' }), 'A b <x@y.zz>'); assert.deepEqual(resolve('x@y.zz?bcc=q@r.ss', []).emails, []);
});
test('a business card comes back as it was, and cards from elsewhere are read', () => {
  const { id, ...rest } = ann; assert.ok(id); assert.deepEqual(fromCards(toCard(ann)), [rest]);
  assert.deepEqual(fromCards('BEGIN:VCARD\nVERSION:2.1\nFN:Zo\\, X\nitem1.EMAIL;type=INTERNET:zo@example.com\nNOTE;ENCODING=QUOTED-PRINTABLE:caf=C3=\n=A9\nTEL;CELL:1\nEND:VCARD\nBEGIN:VCARD\nEND:VCARD'), [{ first: 'Zo,', last: 'X', email: 'zo@example.com', notes: 'caf\u00e9', mobile: '1' }]);
  assert.deepEqual(fromCards('nothing here'), []);
});
test('stored contacts are checked, and found by any words', () => {
  assert.ok(isContacts([ann, bo, none, team])); assert.ok(!isContacts([ann, ann])); assert.ok(!isContacts([{ id: 'x' }])); assert.ok(!isContacts([{ ...bo, evil: 1 }])); assert.ok(!isContacts([{ ...team, name: '' }]));
  assert.ok(matches(ann, 'town EXA')); assert.ok(!matches(ann, 'town bo'));
});
