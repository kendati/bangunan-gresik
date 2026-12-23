import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { toXZ, toLL, tileAt, tileCorner, groundLine, bearing, inside, CELL } from '../src/world/geo.js';
const read = f => JSON.parse(fs.readFileSync(new URL('../assets/' + f, import.meta.url)));
const near = (a, b, e = 1e-6) => assert.ok(Math.abs(a - b) < e, `${a} bukan ${b}`);
test('koordinat bolak-balik dan jarak dalam meter', () => {
  const [x, z] = toXZ(-7.15789, 112.65589), [lat, lon] = toLL(x, z); near(lat, -7.15789); near(lon, 112.65589);
  const [a, b] = toXZ(-7.15689, 112.65589); near(Math.hypot(a - x, b - z), 110.574, .01); assert.ok(b < z, 'utara berarti z mengecil');
});
test('ubin peta memuat titiknya', () => {
  const [x, y] = tileAt(-7.1684, 112.5962, 17), [n, w] = tileCorner(x, y, 17), [s, e] = tileCorner(x + 1, y + 1, 17);
  assert.ok(n > -7.1684 && s < -7.1684 && w < 112.5962 && e > 112.5962);
});
test('jarak kaki dinding dari garis tanah foto', () => {
  const D = groundLine([[-180, -45], [0, -45], [90, -10]], 5);
  near(D(0), 5); near(D(-90), 5); near(D(180), D(-180)); near(D(90), 5 / Math.tan(Math.PI / 18), 1e-6); assert.ok(D(45) > 5 && D(45) < D(90)); assert.ok(D(135) > 5 && D(135) < D(90));
  assert.equal(groundLine([[0, 5]], 100)(0), 90); // garis di atas cakrawala tetap terbatas
});
test('arah dan bagian dalam poligon', () => {
  near(bearing(0, 0, 0, -10)[0], 0); near(bearing(0, 0, 10, 0)[0], 90); near(bearing(0, 0, 3, 4)[1], 5);
  const L = [0, 0, 10, 0, 10, 4, 4, 4, 4, 10, 0, 10]; assert.ok(inside(L, 2, 8)); assert.ok(!inside(L, 8, 8));
});
test('data dunia sesuai dengan foto dan petak yang ada', () => {
  const foto = read('dunia/foto.json'), seed = read('data/seed.json'), { cells } = read('dunia/index.json');
  for (const [k, line] of Object.entries(foto)) { const s = seed.scenes.find(x => x.panorama_url === k); assert.ok(s?.latitude && s.heading != null && s.altitude_m > 0, k); assert.ok(line.every(p => p.length === 2 && p[1] < 0), k); }
  for (const c of cells) assert.ok(fs.existsSync(new URL(`../assets/dunia/${c}.json`, import.meta.url)), c);
  for (const b of seed.buildings) assert.ok(cells.includes(`${Math.floor(b.longitude / CELL)}_${Math.floor(b.latitude / CELL)}`), b.slug);
});
