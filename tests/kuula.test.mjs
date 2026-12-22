import test from 'node:test';
import assert from 'node:assert/strict';
import { parseKuula } from '../src/services/kuula.js';
test('link Kuula dinormalkan', () => {
  assert.equal(parseKuula('https://kuula.co/post/L6xzw').url, 'https://kuula.co/share/L6xzw');
  assert.equal(parseKuula('https://www.kuula.co/share/collection/7abc?logo=1&fs=1').url, 'https://kuula.co/share/collection/7abc');
  assert.equal(parseKuula('<iframe width="100%" src="https://kuula.co/share/L6xzw/collection/7abc?logo=1&amp;sd=1"></iframe>').collection, '7abc');
});
test('link yang salah ditolak', () => {
  for (const s of ['', 'javascript:alert(1)', 'https://kuula.co/profile/kl16748', 'https://kuula.co.jahat.id/share/abc', 'http://kuula.co/share/abc', 'https://kuula.co/share/collection', 'https://kuula.co/share/a"onload=x']) assert.throws(() => parseKuula(s), Error, s);
});
