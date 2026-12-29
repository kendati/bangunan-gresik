import test from 'node:test';
import assert from 'node:assert/strict';
import { namaAcak, periksaNama, periksaPesan, kasar, ember, periksaGerak, periksaAlat, periksaSuara, penjaga, halus, lajuKirim, RUANG, SUARA } from '../src/world3d/aturan.js';

test('nama acak selalu lolos aturan nama', () => { for (let i = 0; i < 2000; i++) { const n = namaAcak(); assert.equal(periksaNama(n).nama, n, n); } });
test('nama: panjang, huruf, kata kasar, nama resmi, nomor', () => {
  for (const n of ['Budi', 'Siti Aminah', 'Mas Joko', "D'Gresik 77", 'Kasur Empuk', 'Cokelat', 'Rudi-2']) assert.ok(periksaNama(n).nama, n);
  for (const n of ['ab', 'x'.repeat(17), '<b>Budi</b>', '😀😀😀', '12345', 'Admin', '4dm1n', 'Bupati Gresik', 'DCKPKP', 'J4ncok', 'k o n t o l', 'b.a.n.g.s.a.t', 'jaancooook', '08123456789', 'Budi\u202e', null, undefined, {}]) assert.ok(periksaNama(n).salah !== undefined && !periksaNama(n).nama || periksaNama(n).nama === '[object Object]', String(n));
  assert.equal(periksaNama('  Mas   Joko ').nama, 'Mas Joko');
});
test('pesan: panjang, kata kasar, nomor telepon, huruf tersembunyi', () => {
  assert.equal(periksaPesan('Halo, ke alun-alun yuk jam 10').teks, 'Halo, ke alun-alun yuk jam 10'); assert.equal(periksaPesan('<img src=x>').teks, '<img src=x>'); // tetap teks; ditampilkan lewat textContent
  for (const s of ['0812 3456 7890', '+62-812-3456-789', '0 8 1 2 3 4 5 6 7 8', 'dasar b4jingan', 'a'.repeat(0), 'xy'.repeat(80)]) assert.ok(!periksaPesan(s).teks, s); assert.equal(periksaPesan('a\u202eb').teks, 'a b'); assert.ok(!kasar('kasur cokelat masuk')); assert.ok(!kasar('santai dulu'));
});
test('kiriman gerak: hanya bentuk dan angka yang wajar', () => {
  const baik = [1, 10, 0, -5, 1.2, 8, 1, 0xff0000, 0, .2]; assert.ok(periksaGerak(baik, 600)); const ubah = (i, v) => baik.map((q, j) => j === i ? v : q);
  for (const d of [ubah(1, 1e5), ubah(1, NaN), ubah(1, '10'), ubah(5, 400), ubah(6, 99), ubah(6, 1.5), ubah(8, 64), ubah(9, 3), ubah(0, -1), baik.slice(1), [...baik, 1], {}, null, 'x', ubah(3, null), ubah(4, Infinity)]) assert.equal(periksaGerak(d, 600), null);
  assert.ok(periksaAlat([1, 0, 1, 0, 0, .5, 77], 600)); assert.equal(periksaAlat([99, 0, 1, 0, 0, .5, 77], 600), null); assert.equal(periksaAlat([1, 0, 1, 0, 0, .5, 1e6], 600), null);
  assert.ok(periksaSuara({ d: 'A'.repeat(400), m: 'audio/webm;codecs=opus', l: 2 })); for (const d of [{ d: 'A'.repeat(SUARA.besar + 1), m: 'audio/webm', l: 2 }, { d: '<b>'.repeat(99), m: 'audio/webm', l: 2 }, { d: 'A'.repeat(400), m: 'text/html', l: 2 }, null]) assert.equal(periksaSuara(d), null);
});
test('penjaga menolak lompatan mustahil, urutan mundur, dan spam', () => {
  const p = penjaga(600), g = (n, x, t) => p.gerak([n, x, 0, 0, 0, 5, 1, 0, 0, 0], t); assert.ok(g(1, 0, 0)); assert.ok(g(2, 5, 1)); assert.equal(g(2, 5, 1.5), null); assert.equal(g(3, 400, 2), null); assert.ok(g(4, 12, 3)); assert.equal(g(5, -500, 4), null); assert.equal(g(6, -500, 5), null); assert.ok(g(7, -500, 7.5).lompat);
  const q = penjaga(600); let ok = 0; for (let i = 0; i < 100; i++) if (q.gerak([i + 1, i * .01, 0, 0, 0, 1, 1, 0, 0, 0], i * .01)) ok++; assert.ok(ok < 15, ok); const e = ember(2, 2); assert.deepEqual([e(0), e(0), e(0), e(1), e(2)], [true, true, false, false, true]);
});
test('gerak dihaluskan: tidak melompat dan arah memutar lewat jalan pendek', () => {
  const h = halus(); for (let i = 0; i <= 10; i++) h.tambah(i, { x: 0, y: 0, z: -8 * i, a: 0, v: 8, b: 0 }); let p = null, besar = 0; for (let t = 9.6; t < 11; t += 1 / 60) { const s = h.baca(t); if (p) besar = Math.max(besar, Math.abs(s.z - p.z)); p = s; } assert.ok(besar < 8 / 60 * 1.6, besar);
  const k = halus(); k.tambah(0, { x: 0, y: 0, z: 0, a: 3.1, v: 0, b: 0 }); k.tambah(1, { x: 0, y: 0, z: 0, a: -3.1, v: 0, b: 0 }); const m = k.baca(.5 + k.jeda); assert.ok(Math.abs(Math.abs(m.a) - Math.PI) < .06, m.a);
  const d = halus(); d.tambah(0, { x: 0, y: 0, z: 0, a: 0, v: 20, b: 0 }); assert.ok(Math.abs(d.baca(60).z) < 20); assert.equal(d.baca(60).v, 0);
});
test('laju kirim menjaga satu ruang di bawah anggaran', () => { for (let n = 2; n <= RUANG.muat; n++) assert.ok(lajuKirim(n) * n * n <= RUANG.anggaran + 1e-9 && lajuKirim(n) > .9, n); assert.equal(lajuKirim(1), 0); });
