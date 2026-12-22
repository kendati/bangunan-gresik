import test from 'node:test';
import assert from 'node:assert/strict';
import { parseKuula, toScreen, fromScreen, toView, zoomFor } from '../src/services/kuula.js';
test('link Kuula dinormalkan', () => {
  assert.equal(parseKuula('https://kuula.co/post/L6xzw').url, 'https://kuula.co/share/L6xzw');
  assert.equal(parseKuula('https://www.kuula.co/share/collection/7abc?logo=1&fs=1').url, 'https://kuula.co/share/collection/7abc');
  assert.equal(parseKuula('<iframe width="100%" src="https://kuula.co/share/L6xzw/collection/7abc?logo=1&amp;sd=1"></iframe>').collection, '7abc');
});
test('link yang salah ditolak', () => {
  for (const s of ['', 'javascript:alert(1)', 'https://kuula.co/profile/kl16748', 'https://kuula.co.jahat.id/share/abc', 'http://kuula.co/share/abc', 'https://kuula.co/share/collection', 'https://kuula.co/share/a"onload=x']) assert.throws(() => parseKuula(s), Error, s);
});
test('penanda Kuula menempel di titik yang diukur dari gambar', () => {
  const W = 1280, H = 708, flag = fromScreen({ heading: 0, pitch: 0, zoom: 0 }, 655, 462, W, H), near = (c, x, y) => { const [a, b] = toScreen(c, flag, W, H); assert.ok(Math.abs(a - x) < 4 && Math.abs(b - y) < 4, `${a},${b}`); };
  near({ heading: 12, pitch: 0, zoom: 0 }, 566, 465); near({ heading: 0, pitch: 20, zoom: 0 }, 655, 313); near({ heading: 0, pitch: 0, zoom: -1 }, 676, 605);
  assert.equal(toScreen({ heading: 180, pitch: 0, zoom: 0 }, flag, W, H), null);
  const c = { heading: 350, pitch: 35, zoom: -.4 }, p = fromScreen(c, 1100, 90, W, H), [x, y] = toScreen(c, p, W, H);
  assert.ok(Math.hypot(x - 1100, y - 90) < .5);
  assert.ok(Math.abs(zoomFor(toView(c, W, H).hfov, W, H) + .4) < 1e-9);
});
