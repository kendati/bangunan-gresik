import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { POSISI, walkable, flyable, settle, lineOf } from '../src/world/spots.js';
import { toXZ, toLL, groundLine, bearing, seen, ease, roam } from '../src/world/geo.js';
const read = f => JSON.parse(fs.readFileSync(new URL('../assets/' + f, import.meta.url)));
const near = (a, b, e = 1e-6) => assert.ok(Math.abs(a - b) < e, `${a} bukan ${b}`);
test('koordinat bolak-balik dan jarak dalam meter', () => {
  const [x, z] = toXZ(-7.15789, 112.65589), [lat, lon] = toLL(x, z); near(lat, -7.15789); near(lon, 112.65589);
  const [a, b] = toXZ(-7.15689, 112.65589); near(Math.hypot(a - x, b - z), 110.574, .01); assert.ok(b < z, 'utara berarti z mengecil');
});
test('jarak kaki dinding dari garis tanah foto', () => {
  const D = groundLine([[-180, -45], [0, -45], [90, -10]], 5);
  near(D(0), 5); near(D(-90), 5); near(D(180), D(-180)); near(D(90), 5 / Math.tan(Math.PI / 18), 1e-6); assert.ok(D(45) > 5 && D(45) < D(90)); assert.ok(D(135) > 5 && D(135) < D(90));
  assert.equal(groundLine([[0, 5]], 100)(0), 90); // garis di atas cakrawala tetap terbatas
});
test('arah dan jarak antar titik', () => { near(bearing(0, 0, 0, -10)[0], 0); near(bearing(0, 0, 10, 0)[0], 90); near(bearing(0, 0, 3, 4)[1], 5); });
test('garis tanah cocok dengan foto yang ada', () => {
  const foto = read('dunia/foto.json'), seed = read('data/seed.json');
  for (const [k, line] of Object.entries(foto)) { const s = seed.scenes.find(x => x.panorama_url === k); assert.ok((s?.latitude || POSISI[k]) && s.heading != null && s.altitude_m > 0, k); assert.ok(line.every(p => p.length === 2 && p[1] < 0), k); }
});
test('foto baru dan Kuula langsung bisa dimasuki', () => {
  const b = { latitude: -7.1, longitude: 112.6 }, s = { provider: 'local_pannellum', panorama_url: 'https://x/baru.webp' }, t = settle(s, b);
  assert.ok(walkable(s, {}) && !flyable(s)); assert.deepEqual([t.latitude, t.longitude, t.heading, t.altitude_m], [-7.1, 112.6, 0, 1.6]); near(groundLine(lineOf(t, {}), t.altitude_m)(77), 5);
  const u = { ...s, altitude_m: 60 }; assert.ok(flyable(u) && !walkable(u, {}) && walkable(u, { [u.panorama_url]: [[0, -20]] }));
  const k = { provider: 'kuula', kuula_url: 'https://kuula.co/share/x', title: 'Udara 40 m' }, d = { ...k, title: 'Di Dalam Pendopo' };
  assert.ok(flyable(k) && !walkable(k, {}) && walkable(d, {})); assert.equal(settle(k, b).altitude_m, 40); assert.equal(settle(d, b).altitude_m, 3);
});
test('jangkauan melewati dinding foto tanpa menembusnya', () => {
  near(ease(5, 10), 5); let old = 0; for (let r = 0; r < 500; r += 5) { const v = ease(r, 10); assert.ok(v >= old && v < 9.31); old = v; }
  const a = roam(100, 50, () => 20); a.follow(100, 45); assert.deepEqual(a.off.map(Math.abs), [0, 0]); a.follow(100, -20);
  const [b, r] = a.at(100, -20); near(b, 0); near(r, ease(70, 20)); assert.ok(a.ratio(100, -20) < .95, 'tujuh puluh meter masih boleh');
});
test('rudal mengenai balon sasaran dan selalu meledak di udara', async () => {
  const T = await import('../vendor/three.min.js'), { strike } = await import('../src/world/strike.js'), heard = [], eye = { x: 0, y: 80, z: 0 }, cam = new T.PerspectiveCamera(), scene = new T.Scene();
  const w = strike(scene, { play() {} }, k => heard.push(k)), run = n => { for (let i = 0; i < n * 60; i++) w.step(1 / 60, eye, cam); }; w.field({ x: 0, z: 0, H: 90 }); run(.1);
  const t = w.lock(eye, (() => { const b = scene.children.find(o => o.children.length === 9 && o.visible).position, d = [b.x, b.y - 80, b.z], l = Math.hypot(...d); return { x: d[0] / l, y: d[1] / l, z: d[2] / l }; })()); assert.ok(t);
  w.fire(eye, 45, { x: 0, y: 0, z: -1 }, { x: 0, y: 0, z: -1 }, t); run(9); assert.equal(w.hits, 1); assert.equal(heard.length, 1);
  w.field(null); const n = scene.children.length; w.fire(eye, 45, { x: 0, y: 0, z: -1 }, { x: 0, y: -1, z: 0 }, null); const m = scene.children[n]; let low = 80; for (let i = 0; i < 180; i++) { w.step(1 / 60, eye, cam); low = Math.min(low, m.position.y); }
  assert.ok(low > 15, `terendah ${low}`); assert.equal(heard.length, 2);
});
test('pandangan Kuula mengikuti posisi pengunjung', () => {
  const o = seen([0, 0, 0], 30, 10, 20, 3); near(o.yaw, 30); near(o.pitch, 10); near(o.scale, 1);
  assert.ok(seen([0, 0, -10], 0, 0, 20, 3).scale > 1.9, 'maju sepuluh meter ke utara membuat depan membesar'); assert.ok(seen([0, 0, -10], 180, 0, 20, 3).scale < .7);
  assert.ok(seen([10, 0, 0], 0, 0, 20, 3).yaw > 25, 'bergeser ke timur menggeser yang tampak di utara'); const f = seen([0, 0, 0], 0, -45, 20, 3); near(f.pitch, -45); near(f.scale, 1);
});
test('model tokoh: ringan, bertulang, punya gerak yang dipakai, dan membawa lisensinya', () => {
  const glb = f => { const b = fs.readFileSync(new URL(`../assets/dunia/orang/${f}`, import.meta.url)); assert.equal(b.readUInt32LE(8), b.length); return [JSON.parse(b.subarray(20, 20 + b.readUInt32LE(12))), b.length]; };
  const [man, a] = glb('petugas.glb'), [move, b] = glb('gerak.glb'), code = fs.readFileSync(new URL('../src/world/avatar.js', import.meta.url), 'utf8'), names = man.nodes.map(n => n.name);
  assert.ok(a + b < 1.2e6, 'model lebih dari 1,2 MB'); assert.deepEqual(move.animations.map(x => x.name).sort(), ['idle_breathe', 'idle_look_around', 'walk', 'wave']);
  for (const [, n] of code.matchAll(/\b((?:[LR]_)?(?:Thigh|Calf|Foot|Toe0|UpperArm|Forearm|Hand|Clavicle|Finger1|Pelvis|Spine\d?|Neck|Head)): \[/g)) assert.ok(names.includes('Bip01 ' + n.replace('_', ' ')), n);
  assert.match(fs.readFileSync(new URL('../assets/dunia/orang/LICENSE-ROCKETBOX.md', import.meta.url), 'utf8'), /MIT License[\s\S]*Microsoft/);
});
test('model ringan memakai kerangka yang sama, dan langkah lari tidak meluncur', async () => {
  const glb = f => { const b = fs.readFileSync(new URL(`../assets/dunia/orang/${f}`, import.meta.url)); return [JSON.parse(b.subarray(20, 20 + b.readUInt32LE(12))), b.length]; }, tri = j => j.meshes.flatMap(m => m.primitives).reduce((s, p) => s + j.accessors[p.indices].count / 3, 0);
  const [man] = glb('petugas.glb'), [low, size] = glb('petugas-ringan.glb'); assert.deepEqual(low.nodes.map(n => n.name), man.nodes.map(n => n.name)); assert.deepEqual(low.skins[0].joints, man.skins[0].joints); assert.ok(tri(low) <= 3000 && tri(low) > 2000); assert.ok(size < 3e5);
  const { stride } = await import('../src/world/avatar.js');
  for (const [v, laju, tapak] of [[4, 1.45, .33], [9, 1.95, .22]]) {
    const dt = tapak / laju / 40; for (let i = 0; i < 38; i++) { const p = i / 40 * tapak, [a, h] = stride(p, v, laju, tapak), [b] = stride(p + dt * laju, v, laju, tapak); near(a - b, v * dt, 1e-9); assert.equal(h, 0); }
    near(stride(tapak - 1e-9, v, laju, tapak)[0], stride(tapak + 1e-9, v, laju, tapak)[0], 1e-3); near(stride(1 - 1e-9, v, laju, tapak)[0], stride(0, v, laju, tapak)[0], 1e-3); assert.ok(stride(tapak + (1 - tapak) * .4, v, laju, tapak)[1] > .15);
  }
});
