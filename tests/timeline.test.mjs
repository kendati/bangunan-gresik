import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { timeline, eraName, takenText } from '../src/lib/timeline.js';
import { takenDate } from '../src/admin/taken.js';

const S = (id, settings = {}, building_id = 'b') => ({ id, title: id, building_id, sort_order: 0, settings }), ids = a => a.map(s => s.id);
test('foto lama masuk ke titik terkininya, urut dari yang paling lama', () => {
  const { current, past } = timeline([S('a', { taken: '2026-10-12' }), S('b'), S('c', { past_of: 'a', taken: '2026-07-31' }), S('d', { past_of: 'a', taken: '2026-05-20' }), S('e', { past_of: 'a' })]);
  assert.deepEqual([ids(current), ids(past)], [['a', 'b'], ['c', 'd', 'e']]);
  assert.deepEqual(ids(current[0].times), ['e', 'd', 'c', 'a']); assert.deepEqual(ids(past[0].times), ids(current[0].times)); assert.deepEqual(ids(current[1].times), ['b']);
  assert.deepEqual(current[0].times.map(eraName), ['e', '20 Mei 2026', '31 Juli 2026', '12 Oktober 2026']); assert.equal(eraName(current[1]), 'Terkini');
});
test('pasangan yang tidak sah tidak menghilangkan foto', () => {
  for (const x of [[S('a'), S('c', { past_of: 'hilang' })], [S('a'), S('c', { past_of: 'a' }, 'lain')], [S('c', { past_of: 'c' })], [S('a', { past_of: 'c' }), S('c', { past_of: 'a' })]]) assert.equal(timeline(x).past.length, 0);
  const { current, past } = timeline([S('a'), S('b', { past_of: 'a' }), S('c', { past_of: 'b' })]); assert.deepEqual([ids(current), ids(past)], [['a', 'c'], ['b']]);
});
test('Masa Konstruksi menjadi foto lama Sekolah Rakyat', () => {
  const { current, past } = timeline(JSON.parse(fs.readFileSync(new URL('../assets/data/seed.json', import.meta.url))).scenes);
  assert.deepEqual(past.map(s => [s.slug, s.now.slug]), [['udara-konstruksi', 'udara-74m']]); assert.equal(current.length, 42);
});
test('tanggal foto dari EXIF dan XMP', () => {
  assert.equal(takenDate('xx\0' + '2026:07:31 09:04:52\0'), '2026-07-31'); assert.equal(takenDate('xmp:CreateDate="2026-05-20T09:00:00"'), '2026-05-20'); assert.equal(takenDate('0000:00:00 00:00:00'), null);
  assert.equal(takenText(S('a', { taken: '2026-05-20' })), '20 Mei 2026'); assert.equal(takenText(S('a')), '');
});
