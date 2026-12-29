import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { PLACES3D, shot3d } from '../src/world3d/list.js';
import { network } from '../src/world3d/traffic.js';
import { landmark } from '../src/world3d/landmarks.js';

const root = new URL('../', import.meta.url), data = s => JSON.parse(readFileSync(new URL(`assets/dunia3d/${s}.json`, root)));

test('tiap destinasi 3D punya data dan gambar kecil, dan daftarnya sama dengan berkasnya', () => {
  const files = readdirSync(new URL('assets/dunia3d/', root)).filter(f => f.endsWith('.json')).map(f => f.slice(0, -5));
  assert.deepEqual([...PLACES3D].sort(), files.sort());
  for (const s of PLACES3D) assert.ok(existsSync(new URL(shot3d(s), root)), s);
  const seed = JSON.parse(readFileSync(new URL('assets/data/seed.json', root))).buildings.map(b => b.slug);
  for (const s of PLACES3D) assert.ok(seed.includes(s), s);
});

test('jalan tiap destinasi bisa dilalui motor dan lalu lintas', () => {
  for (const s of PLACES3D) {
    const d = data(s), net = network(d), at = net.nearest(0, 0, false);
    assert.ok(d.jalan.length > 10 && d.bangunan.length > 100, s); assert.ok(at && at.d < 260, s);
    const o = net.point(at.e, 1, at.s, 0, {}); assert.ok([o.x, o.z, o.yaw].every(Number.isFinite), s);
    assert.ok(d.bangunan.every(b => b[0].length >= 6 && b[0].every(Number.isFinite) && b[1] >= 1), s);
  }
});
test('tiap destinasi punya bangunan khas dan titik mulai', () => {
  const src = readFileSync(new URL('src/world3d/landmarks.js', root), 'utf8'), part = src.slice(src.indexOf('const PLACE')).split(/\n  (?='[a-z-]+'\(s\))/).slice(1);
  assert.deepEqual(part.map(p => p.match(/^'([a-z-]+)'/)[1]).sort(), [...PLACES3D].sort());
  for (const p of part) assert.match(p, /from: \[-?[\d.]+, -?[\d.]+, \d+/, p.slice(0, 30));
  assert.equal(typeof landmark, 'function');
});

test('tinggi tanah: tapak bangunan khas rata, tangga menolak motor, data tanpa ketinggian tetap datar', async () => {
  const { ground, BOLEH, MUKA } = await import('../src/world3d/ground.js'), baca = data;
  // kanvas tiruan: petanya kosong, jadi yang diuji hanya tangga dan ketinggian
  globalThis.document = { createElement: () => ({ getContext: () => new Proxy({}, { get: (o, k) => k === 'getImageData' ? (x, y, w, h) => ({ data: new Uint8ClampedArray(w * h * 4) }) : o[k] ?? (() => {}), set: () => true }) }) };
  const G = ground(baca('giri-kedaton')); assert.equal(G.h(0, 0), 0); assert.ok(G.tangga.length > 0);
  for (const t of G.tangga) { const x = t.ax + t.dx * t.L / 2, z = t.az + t.dz * t.L / 2; assert.equal(G.muka(x, z), MUKA.tangga); assert.ok(G.y(x, z) >= G.h(x, z)); }
  assert.ok(Object.values(BOLEH).every(b => (b[MUKA.tangga] ?? 0) === 0));
  const L = ground({ ...baca('kantor-dckpkp'), asli: 0, tinggi: null }); assert.equal(L.y(300, -200), 0); delete globalThis.document; assert.ok(L.flat);
});
