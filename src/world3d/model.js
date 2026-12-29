import * as T from '../../vendor/three3d.min.js';
import { canvas, write, texture, random } from './tex.js';
const V = T.Vector3, { floor, sin, cos, PI, min, max, abs, sqrt } = Math, clamp = (v, a, b) => min(b, max(a, v)), mix = (a, b, t) => a + (b - a) * t, smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
/** Geser satu irisan ke samping. */
const off = (q, x) => [q[0], q[1], q[2], q[3], q[4] || 2, x];
/** Kumpulan potongan bentuk, digabung per bahan. Bahan: cat (warna per kendaraan), isi (warna per titik), kaca, lampu. */
export class Kit {
  constructor() { this.p = {}; }
  add(k, g, color = '#fff', x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, s) {
    if (g.index) g = g.toNonIndexed(); if (!g.attributes.uv) g.setAttribute('uv', new T.BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
    if (s) g.scale(...(Array.isArray(s) ? s : [s, s, s])); if (rx || ry || rz) g.applyMatrix4(new T.Matrix4().makeRotationFromEuler(new T.Euler(rx, ry, rz, 'YXZ'))); g.translate(x, y, z);
    const c = new T.Color(color), n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) a.set([c.r, c.g, c.b], i * 3); g.setAttribute('color', new T.BufferAttribute(a, 3));
    for (const q of Object.keys(g.attributes)) if (!['position', 'normal', 'uv', 'color'].includes(q)) g.deleteAttribute(q); (this.p[k] ||= []).push(g); return this;
  }
  box(k, w, h, d, c, x, y, z, rx, ry, rz) { return this.add(k, new T.BoxGeometry(w, h, d), c, x, y, z, rx, ry, rz); }
  cyl(k, a, b, h, c, x, y, z, rx, ry, rz, n = 14) { return this.add(k, new T.CylinderGeometry(a, b, h, n), c, x, y, z, rx, ry, rz); }
  /** Batang di antara dua titik. */
  rod(k, a, b, r, c, r2 = r, n = 8) { const A = new V(...a), B = new V(...b), d = B.clone().sub(A), g = new T.CylinderGeometry(r2, r, d.length(), n); g.applyMatrix4(new T.Matrix4().makeRotationFromQuaternion(new T.Quaternion().setFromUnitVectors(new V(0, 1, 0), d.clone().normalize()))); return this.add(k, g, c, ...A.add(B).multiplyScalar(.5).toArray()); }
  /** Badan mulus dari irisan [z, y, lebar, tinggi, kotak]. */
  loft(k, st, c, n = 16, cap = true) {
    const P = [], I = []; st.forEach(([z, y, w, h, e = 2, x = 0]) => { for (let i = 0; i <= n; i++) { const a = i / n * PI * 2, s = sin(a), o = cos(a); P.push(x + Math.sign(s) * abs(s) ** (2 / e) * w, y + Math.sign(o) * abs(o) ** (2 / e) * h, z); } });
    for (let j = 0; j < st.length - 1; j++) for (let i = 0; i < n; i++) { const a = j * (n + 1) + i, b = a + n + 1; I.push(a, b, a + 1, b, b + 1, a + 1); }
    if (cap) for (const [j, f] of [[0, 1], [st.length - 1, 0]]) { const m = P.length / 3; P.push(st[j][5] || 0, st[j][1], st[j][0]); for (let i = 0; i < n; i++) { const a = j * (n + 1) + i; f ? I.push(m, a, a + 1) : I.push(m, a + 1, a); } }
    let g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setIndex(I); g = T.toCreasedNormals(g, .9); return this.add(k, g, c);
  }
  done() { const o = {}; for (const k in this.p) o[k] = T.mergeGeometries(this.p[k]); return o; }
}

/** Badan mobil. s: ukuran dan garis profil. Sumbu -z ke depan, titik nol di tanah, tengah mobil. */
function shell(kit, s, fine = 1) {
  const { L, W, wheel: wr, axF, axR, lo = .24, belt, nose, hood, cowl, roofF, roofR, top, tail, tuck = .16, back = .1, rearGlass = .5 } = s, hw = W / 2, zf = -L / 2, zr = L / 2;
  // tinggi sisi atas badan di posisi z: kap, kaca depan, atap, kaca belakang
  const up = z => z < cowl ? mix(nose, hood, smooth(zf, zf + (cowl - zf) * .55, z)) : z < roofF ? mix(hood, top - .03, sin((z - cowl) / (roofF - cowl) * PI / 2) ** .92) : z < roofR ? top - .03 + .03 * sin((z - roofF) / (roofR - roofF) * PI) : mix(top - .03, tail, smooth(roofR, zr, z) ** 1.3);
  const beltAt = z => belt + (z - cowl) * .025, cab = z => smooth(cowl - .05, cowl + .2, z), plan = z => { const a = clamp((z - zf) / .75, 0, 1), b = clamp((zr - z) / .6, 0, 1); return hw * (1 - .2 * (1 - a) ** 2.4) * (1 - .1 * (1 - b) ** 2.6); };
  const arch = z => { let y = lo; for (const a of [axF, axR]) { const d = abs(z - a), R = wr + .075; if (d < R) y = max(y, wr + sqrt(R * R - d * d) - .02); } return y + (z < zf + .25 ? .05 * (1 - (z - zf) / .25) : 0); };
  const zs = [], N = Math.round(64 * fine); for (let i = 0; i <= N; i++) zs.push(mix(zf, zr, i / N)); [cowl, roofF, roofR].forEach(z => zs.push(z, z + .07)); for (const p of s.pillars || []) zs.push(p, p + .08); zs.sort((a, b) => a - b);
  const RN = 17, P = [], tag = [], lean = (y, z) => { const k = smooth(zr - .55, zr, z), f = smooth(zf + .45, zf, z); return -k * (max(0, y - belt) * back / max(.1, top - belt) + max(0, lo + .25 - y) * .25) + f * (max(0, y - .62) * .3 + max(0, .34 - y) * .3); };
  const ringAt = z => { const b = beltAt(z), t = max(up(z), z < cowl ? 0 : b * .6), w = plan(z), yb = arch(z), c = cab(z) * (z > roofR && tail < belt + .1 ? 1 - smooth(roofR, zr, z) : 1), o = [], side = min(b, t - .05), y1 = yb;
    o.push([0, lo - .02], [w * .8, min(lo - .02 + (yb - lo), yb)], [w * .955, y1]); for (const [f, k] of [[.12, .985], [.28, 1], [.45, 1.005], [.62, 1.002], [.78, .992], [.9, .985], [1, .965]]) o.push([w * k, mix(y1, side, f)]);
    const wt = mix(w * .9, w * .965 - tuck, c); o.push([mix(w * .95, w * .957, c), side + .02]); for (const f of [.3, .62, .86]) o.push([mix(w * .95, wt, f), mix(side + .02, t - .02, f * (1 - .03 * c))]); o.push([wt * .955, t - .012], [wt * .9, t - .004], [wt * .45, t + .016], [0, t + .022]); return o.map(([x, y]) => [x, y]); };
  const quads = { cat: [], kaca: [], isi: [], lampu: [] }, paint = [], push = (k, a, b, c, d, col) => { quads[k].push(a, b, c, a, c, d); if (k === 'isi' || k === 'lampu') paint.push([k, col]); };
  const cols = { isi: [], lampu: [] }, put = (q, zone) => { const m = [0, 1, 2].map(i => (q[0][i] + q[1][i] + q[2][i] + q[3][i]) / 4), [k, c] = zone(abs(m[0]), m[1], m[2]); quads[k].push(q[0], q[1], q[2], q[0], q[2], q[3]); if (cols[k]) for (let i = 0; i < 6; i++) cols[k].push(new T.Color(c)); };
  const dark = '#17181a', H = s.lampH || [.6, .8], RL = s.lampR || [.78, 1.12];
  // i: nomor irisan keliling, u: letak menyamping 0 sampai 1. Batas kaca dan lampu mengikuti garis kisi supaya tepinya lurus.
  const F = [.06, .2, .365, .535, .7, .84, .95], zone = (part, i, u) => (x, y, z) => {
    const b = beltAt(z), t = up(z), w = plan(z); if (part === 'side') y = i < 10 ? mix(lo, b, F[i - 3]) : y;
    if (part === 'end') { // muka belakang
      if (y > b + .06 && y < top - .15 && u < .87 && rearGlass) return ['kaca']; if (y > top - .14 && y < top - .09 && u < .2) return ['lampu', '#c8102a'];
      if (y > RL[0] && y < RL[1] && u > (y > (RL[0] + RL[1]) / 2 ? .66 : .77)) return ['lampu', y < RL[0] + .09 ? '#ff7a1c' : '#c8102a']; if (y < lo + .13) return ['isi', dark]; if (y < .5 && y > .43 && u > .77) return ['lampu', '#7a0c16']; return ['cat'];
    }
    if (part === 'nose') { if (y > H[0] && y < H[1] && u > .55) return ['lampu', '#fff0d2']; if (y > H[0] - .02 && y < H[1] - .02) return ['isi', dark]; if (y < H[0] - .1 && y > lo + .08 && u < .66) return ['isi', '#101113']; return ['cat']; }
    if (y < lo + .1) return ['isi', dark];
    if (z > cowl + .01 && z < roofF - .01 && i > 14) return ['kaca'];
    if (part === 'side') {
      if (z > zr - .32 && y > RL[0] && y < RL[1]) return ['lampu', '#c8102a']; if (z < zf + .42 && y > H[0] + .02 && y < H[1] + .04) return ['lampu', '#fff0d2'];
      const p = (s.pillars || []).some(q => z > q - .002 && z < q + .082); if ((i === 11 || i === 12) && z > cowl + .26 && z < min(roofR + .12, zr - .2)) return s.van && z > s.van ? ['cat'] : p ? ['isi', dark] : ['kaca'];
    }
    return ['cat'];
  };
  let prev = null; const rings = zs.map(z => ringAt(z).map(([x, y]) => [x, y, z + lean(y, z)]));
  const flip = p => [-p[0], p[1], p[2]];
  rings.forEach(r => { if (prev) for (let i = 0; i < RN; i++) { const q = [prev[i], prev[i + 1], r[i + 1], r[i]], f = zone(i > 2 && i < 14 ? 'side' : 'atas', i, 0); put(q, f); put([flip(r[i]), flip(r[i + 1]), flip(prev[i + 1]), flip(prev[i])], f); } prev = r; });
  // tutup depan dan belakang berupa kisi melengkung
  for (const [r, part, sg] of [[rings[0], 'nose', -1], [rings.at(-1), 'end', 1]]) {
    const X = 9, g = r.slice(1, 18), yy = g.map(p => p[1]), rows = []; const steps = Math.round(20 * fine) + 4, y0 = yy[0], y1 = yy.at(-1);
    for (let j = 0; j <= steps; j++) { const y = mix(y0, y1, j / steps); let i = g.findIndex(p => p[1] >= y); i = max(1, i); const a = g[i - 1], b = g[i], t = clamp((y - a[1]) / max(1e-6, b[1] - a[1]), 0, 1), w = mix(a[0], b[0], t), z = mix(a[2], b[2], t); rows.push(Array.from({ length: X + 1 }, (_, k) => { const u = k / X; return [w * u, y, z + sg * (.085 * (1 - u ** 3) + .045 * smooth(.2, .32, y) * smooth(.62, .5, y))]; })); }
    for (let j = 0; j < steps; j++) for (let k = 0; k < X; k++) { const a = rows[j][k], b = rows[j][k + 1], c = rows[j + 1][k + 1], d = rows[j + 1][k], q = sg > 0 ? [a, b, c, d] : [d, c, b, a]; const f = zone(part, 0, (k + .5) / X); put(q, f); put(sg > 0 ? [flip(d), flip(c), flip(b), flip(a)] : [flip(a), flip(b), flip(c), flip(d)], f); }
  }
  // Normal dihitung bersama lintas bahan supaya pertemuan cat dan kaca tetap mulus.
  const all = [], order = Object.keys(quads); order.forEach(k => quads[k].forEach(p => all.push(...p))); let g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(all, 3)); g = T.toCreasedNormals(g, .62); let at = 0; const pos = g.attributes.position.array, nor = g.attributes.normal.array;
  order.forEach(k => { const n = quads[k].length; if (!n) return; const q = new T.BufferGeometry(); q.setAttribute('position', new T.BufferAttribute(pos.slice(at * 3, (at + n) * 3), 3)); q.setAttribute('normal', new T.BufferAttribute(nor.slice(at * 3, (at + n) * 3), 3)); kit.add(k, q); if (cols[k]) { const c = kit.p[k].at(-1).attributes.color; cols[k].forEach((v, i) => c.setXYZ(i, v.r, v.g, v.b)); } at += n; });
  return { plan, beltAt, up };
}
function wheel(kit, x, y, z, r, w, side, rim = '#b9bdc2') {
  const n = 22, tyre = new T.TorusGeometry(r - w * .3, w * .3, 8, n).scale(1, 1, 1.75).rotateY(PI / 2); kit.add('isi', tyre, '#141416', x, y, z); kit.cyl('isi', r * .66, r * .66, w * .7, '#26282b', x, y, z, 0, 0, PI / 2, 18);
  if (!side) return; const f = x + side * w * .37; kit.cyl('isi', r * .64, r * .6, .015, '#3a3d41', f, y, z, 0, 0, PI / 2, 18); for (let i = 0; i < 5; i++) { const a = i / 5 * PI * 2; kit.box('isi', .03, r * .56, r * .17, rim, f + side * .008, y + cos(a) * r * .33, z + sin(a) * r * .33, a); } kit.cyl('isi', r * .15, r * .15, .05, rim, f, y, z, 0, 0, PI / 2, 10);
}
const under = (kit, L, W) => kit.box('isi', W * .8, .16, L * .86, '#0c0c0d', 0, .3, 0);
export function car(s, fine = 1) {
  const k = new Kit(), { L, W, wheel: r, axF, axR, belt, top, roofF, roofR, cowl } = s, z = L / 2, b = shell(k, s, fine); under(k, L, W);
  for (const a of [axF, axR]) { for (const e of [-1, 1]) wheel(k, e * (W / 2 - .125), r, a, r, .2, e); k.cyl('isi', r + .06, r + .06, W * .92, '#0a0a0b', 0, r + .02, a, 0, 0, PI / 2, 18); }
  k.box('plat', .43, .14, .012, '#fff', 0, s.plate || .83, z + .1); k.box('plat', .43, .14, .012, '#fff', 0, .47, -z - .13, 0, PI);
  for (const e of [-1, 1]) { k.loft('cat', [[cowl + .3, belt + .12, .02, .02], [cowl + .32, belt + .12, .1, .075, 3], [cowl + .42, belt + .12, .1, .08, 3], [cowl + .46, belt + .12, .08, .06, 3]].map(q => off(q, e * (W / 2 + .1))), '#fff', 10); k.box('isi', .1, .03, .06, '#111', e * (W / 2 + .01), belt + .06, cowl + .4); if (fine === 1) { for (const d of s.doors || []) { k.box('isi', .012, belt - .34, .012, '#0d0d0e', e * (b.plan(d) - .001), (belt + .3) / 2 + .02, d); k.box('cat', .03, .035, .17, '#fff', e * (b.plan(d) + .012), belt - .12, d - .16); } } if (s.rail) k.rod('isi', [e * (W / 2 - .3), top + .035, roofF + .2], [e * (W / 2 - .3), top + .035, roofR - .05], .018, '#2a2c2e'); }
  k.box('isi', W * .5, .05, .03, '#c9ccd0', 0, (s.plate || .83) + .13, z + .092); k.box('isi', W * .62, .1, .05, '#1a1b1d', 0, .36, z + .13); k.box('cat', W * .6, .03, .22, '#fff', 0, top - .01, roofR + .12);
  if (s.spare) { k.cyl('isi', .35, .35, .2, '#151517', 0, .92, z + .2, PI / 2); k.cyl('isi', .22, .24, .03, '#b9bdc2', 0, .92, z + .31, PI / 2); }
  if (s.taxi) k.box('lampu', .5, .13, .16, '#ffb64a', 0, top + .1, -.2);
  return k.done();
}
const ART = {}; // nomor petak gambar truk
/** Truk boks, bak pasir, bus, dan angkot memakai bentuk yang lebih kotak. */
export function truck(kind = 'boks') {
  const k = new Kit(), L = 6, W = 2.05, cab = -L / 2; k.box('isi', .9, .22, L - .5, '#1b1c1e', 0, .72, .1);
  const cb = [[cab, 1.05, .92, .55, 5], [cab + .05, 1.15, .98, .7, 6], [cab + .35, 1.38, 1.0, .92, 7], [cab + .75, 1.5, 1.0, 1.02, 8], [cab + 1.5, 1.52, 1.0, 1.04, 9]]; k.loft('cat', cb, '#fff', 24);
  k.box('kaca', 1.7, .66, .02, '#fff', 0, 1.88, cab + .24, -.36); for (const e of [-1, 1]) { k.box('kaca', .02, .55, .78, '#fff', e * 1.0, 1.86, cab + .98); k.box('lampu', .34, .2, .05, '#fff0d2', e * .72, .95, cab - .02); k.box('isi', .1, .38, .2, '#111', e * 1.16, 1.75, cab + .3); }
  k.box('isi', 1.9, .26, .14, '#d8d8d8', 0, .62, cab - .04); k.box('isi', 1.0, .22, .03, '#1a1a1a', 0, 1.05, cab - .03);
  const bz = .78, bl = 4.35, bh = kind === 'boks' ? 2.15 : 1.0, y = .92; if (kind === 'boks') { k.box('boks', W, bh, bl, '#fff', 0, y + bh / 2, bz); for (const e of [-1, 0, 1]) k.box('isi', .05, bh, .05, '#9fa4a8', e * (W / 2 - .02), y + bh / 2, bz + bl / 2 + .01); for (const q of [0, 1]) for (const e of [-1, 1]) k.box('isi', W / 2, .05, .05, '#9fa4a8', e * W / 4, y + q * bh, bz + bl / 2 + .01); for (const e of [-.18, .18, -.8, .8]) k.rod('isi', [e, y + .05, bz + bl / 2 + .05], [e, y + bh - .05, bz + bl / 2 + .05], .018, '#c9cdd0'); art(k, 1.66, 1.45, 0, y + bh * .52, bz + bl / 2 + .035); }
  else { k.box('cat', W, .08, bl, '#fff', 0, y, bz); for (const e of [-1, 1]) { k.box('cat', .07, bh, bl, '#fff', e * W / 2, y + bh / 2, bz); for (let i = 0; i < 6; i++) k.box('cat', .1, bh, .08, '#ddd', e * (W / 2 + .03), y + bh / 2, bz - bl / 2 + .2 + i * .79); } k.box('cat', W, bh, .07, '#fff', 0, y + bh / 2, bz + bl / 2); k.box('cat', W, bh + .5, .07, '#fff', 0, y + bh / 2 + .25, bz - bl / 2); k.add('isi', new T.SphereGeometry(1, 14, 8, 0, 7, 0, PI / 2), '#8a7356', 0, y + bh - .25, bz, 0, 0, 0, [W / 2 - .08, .62, bl / 2 - .1]); art(k, 1.7, .72, 0, y + bh * .55, bz + bl / 2 + .045); }
  for (const e of [-1, 1]) { wheel(k, e * .86, .42, cab + .95, .42, .26, e, '#d9dadb'); wheel(k, e * .82, .42, 1.75, .42, .26, e, '#d9dadb'); wheel(k, e * .62, .42, 1.75, .42, .26, 0); k.box('lampu', .3, .13, .04, '#c8102a', e * .8, .74, L / 2 + .02); k.box('lampu', .1, .13, .045, '#ff7a1c', e * .56, .74, L / 2 + .02); k.box('isi', .5, .5, .02, '#0d0d0e', e * .75, .45, L / 2 - .5); }
  k.box('isi', W, .12, .12, '#c4392b', 0, .52, L / 2); k.box('plat', .5, .17, .015, '#fff', 0, .74, L / 2 + .05); return k.done();
}
function art(k, w, h, x, y, z) { const g = new T.PlaneGeometry(w, h); k.add('gambar', g, '#fff', x, y, z); }
/** Pikap bak terbuka. */
export function pickup() {
  const k = new Kit(), L = 4.25, W = 1.64, f = -L / 2; k.box('isi', .8, .18, L - .3, '#1b1c1e', 0, .5, .1);
  k.loft('cat', [[f, .72, .74, .3, 5], [f + .06, .78, .79, .42, 6], [f + .4, .98, .81, .62, 7], [f + .85, 1.12, .8, .74, 8], [f + 1.55, 1.13, .8, .75, 9]], '#fff', 24);
  k.box('kaca', 1.4, .56, .02, '#fff', 0, 1.42, f + .42, -.62); for (const e of [-1, 1]) { k.box('kaca', .02, .42, .7, '#fff', e * .8, 1.44, f + 1.1); k.box('lampu', .28, .14, .05, '#fff0d2', e * .56, .74, f - .01); k.box('isi', .1, .2, .14, '#111', e * .92, 1.22, f + .6); k.box('lampu', .16, .2, .04, '#c8102a', e * .7, .78, L / 2 + .02); k.box('lampu', .16, .08, .042, '#ff7a1c', e * .7, .64, L / 2 + .02); wheel(k, e * .7, .31, f + .75, .31, .2, e); wheel(k, e * .7, .31, L / 2 - .75, .31, .2, e); }
  const bz = .78, bl = 2.62, y = .72; k.box('cat', W, .06, bl, '#fff', 0, y, bz); for (const e of [-1, 1]) { k.box('cat', .05, .42, bl, '#fff', e * W / 2, y + .2, bz); for (let i = 0; i < 4; i++) k.box('cat', .08, .42, .06, '#ddd', e * (W / 2 + .01), y + .2, bz - bl / 2 + .3 + i * .68); } k.box('cat', W, .42, .05, '#fff', 0, y + .2, bz + bl / 2); k.box('cat', W, .46, .05, '#fff', 0, y + .22, bz - bl / 2); k.box('isi', 1.3, .2, .1, '#1a1b1d', 0, .46, f - .02); k.box('isi', 1.3, .1, .06, '#1a1b1d', 0, .48, L / 2); k.box('plat', .43, .14, .012, '#fff', 0, .62, L / 2 + .04); return k.done();
}
export function bus(ukuran) { // true: angkot, 'minibus': bus tiga perempat
  const small = ukuran === true, tanggung = ukuran === 'minibus', L = small ? 3.9 : tanggung ? 5.9 : 9.5, W = small ? 1.6 : tanggung ? 1.95 : 2.45, H = small ? 1.85 : tanggung ? 2.3 : 3.05, k = new Kit(), z = L / 2, y0 = small ? .32 : .42, m = (H + y0) / 2, h = (H - y0) / 2, w = W / 2, e = small ? .5 : .25;
  k.loft('cat', [[-z, m - .28, w * .86, h * .6, 6], [-z + .12, m - .2, w * .95, h * .74, 7], [-z + e, m - .05, w, h * .93, 9], [-z + e + .35, m, w, h, 10], [z - .3, m, w, h, 10], [z - .04, m, w * .97, h * .97, 9], [z, m, w * .93, h * .93, 8]], '#fff', 32);
  const gy = small ? 1.42 : tanggung ? 1.68 : 2.1, gh = small ? .52 : tanggung ? .66 : .95; k.box('kaca', W * .84, gh, .02, '#fff', 0, gy, z + .012); k.box('kaca', W * .84, gh * 1.15, .02, '#fff', 0, gy - .05, -z + e * .45, -.34 * (small ? 1.2 : .35));
  for (const s of [-1, 1]) { const n = small ? 3 : tanggung ? 4 : 7, a = -z + e + .3, d = (L - e - .6) / n; for (let i = 0; i < n; i++) k.box('kaca', .02, gh, d - .1, '#fff', s * (w + .003), gy, a + d * (i + .5)); for (const a2 of small ? [-1.2, 1.15] : tanggung ? [-1.85, 1.6] : [-2.9, 2.6]) { const r = small ? .29 : tanggung ? .36 : .48; k.cyl('isi', r + .07, r + .07, .03, '#0b0b0c', s * (w - .002), r + .03, a2, 0, 0, PI / 2, 20); wheel(k, s * (w - .1), r, a2, r, .22, s); } k.box('lampu', W * .11, small ? .24 : .4, .04, '#c8102a', s * w * .8, small ? .8 : 1.1, z + .005); k.box('lampu', W * .11, .1, .042, '#ff7a1c', s * w * .8, small ? .62 : .82, z + .005); k.box('lampu', W * .15, .14, .05, '#fff0d2', s * w * .68, small ? .75 : .85, -z + .02); }
  k.box('isi', W * .96, .2, .14, '#1a1b1d', 0, y0 + .1, z); k.box('isi', W * .9, .2, .14, '#1a1b1d', 0, y0 + .1, -z + .06); k.box('plat', .43, .14, .012, '#fff', 0, small ? .78 : 1.0, z + .03); if (!small) k.box('isi', W * .5, .26, 2.4, '#d5d8da', 0, H + .1, 1); return k.done();
}

/** Orang. pose: 'jalan', 'motor', 'matic'. Titik kaki dan tangan diberi atribut ayun supaya bisa digerakkan di kartu grafis. */
export function person(o = {}) {
  const { pose = 'jalan', shirt = '#fff', pants = '#25324a', skin = '#b27a50', hair = '#17120f', helmet, veil, skirt, sport, bag, name } = o, k = new Kit(), S = shirt === '#fff' ? 'cat' : 'isi', swing = [], mark = (f, s) => { const c = {}; for (const m in k.p) c[m] = k.p[m].length; f(); for (const m in k.p) for (let i = c[m] || 0; i < k.p[m].length; i++) k.p[m][i].swing = s; };
  const limb = (m, pts, rs, c) => { for (let i = 0; i < pts.length - 1; i++) { k.rod(m, pts[i], pts[i + 1], rs[i], c, rs[i + 1], 10); k.add(m, new T.SphereGeometry(rs[i + 1] * 1.02, 10, 7), c, ...pts[i + 1]); } k.add(m, new T.SphereGeometry(rs[0] * 1.02, 10, 7), c, ...pts[0]); };
  const torso = (st, c) => { k.loft(S, st, c, 18); };
  if (pose === 'jalan') {
    if (skirt) k.loft('isi', [[0, 0, .2, .17], [.3, 0, .185, .155], [.7, 0, .17, .13], [.95, 0, .16, .115]], pants, 16), k.p.isi.at(-1).rotateX(-PI / 2); else for (const e of [-1, 1]) mark(() => { limb('isi', [[e * .095, .9, 0], [e * .1, .49, -.015], [e * .1, .1, .02]], [.092, .068, .05], pants); k.loft('isi', [[-.17, .05, .035, .035], [-.1, .05, .048, .045, 3], [.06, .06, .045, .055, 3], [.09, .06, .03, .04]].map(q => off(q, e * .1)), '#1c1a19', 10); }, e);
    torso([[-.98, .9, 0, 0]].concat([]), shirt); k.p[S].pop();
    k.loft(S, [[.86, 0, .165, .115, 2.6], [1.0, 0, .155, .11, 2.6], [1.2, 0, .185, .125, 2.6], [1.36, 0, .2, .12, 2.6], [1.43, 0, .15, .095, 2.4], [1.47, 0, .07, .065]], shirt, 18); k.p[S].at(-1).rotateX(-PI / 2);
    for (const e of [-1, 1]) mark(() => { limb(S, [[e * .205, 1.38, 0], [e * .245, 1.11, .015]], [.062, .05], shirt); limb(veil ? S : 'isi', [[e * .245, 1.11, .015], [e * .25, .86, -.04]], [.045, .033], veil ? shirt : skin); k.add('isi', new T.SphereGeometry(.045, 8, 6), skin, e * .25, .82, -.045, 0, 0, 0, [.7, 1.2, 1]); }, -e * 1.0);
    head(0, 1.6, 0);
  } else { // duduk di motor, condong ke depan bila motor balap
    const h = sport ? [0, .84, .32] : [0, .82, .28], t = sport ? [0, 1.24, -.1] : [0, 1.32, .16], l = new V(...t).sub(new V(...h)), n = 6;
    const st = [[0, .165, .13], [.18, .16, .125], [.42, .19, .135], [.62, .205, .13], [.78, .19, .115], [.9, .1, .085], [.98, .06, .06]], g = new Kit(); g.loft('x', st.map(([a, w, d]) => [-a * l.length() * 1.05, 0, w, d, 2.7]), '#fff', 18); const b = g.p.x[0]; const m = new T.Matrix4().makeRotationX(-Math.atan2(l.y, -l.z) * -1); b.applyMatrix4(m); k.add(S, b, shirt, ...h);
    for (const e of [-1, 1]) { const f = sport ? [[e * .1, .82, .3], [e * .235, .74, -.13], [e * .215, .43, .27]] : [[e * .1, .8, .25], [e * .19, .77, -.2], [e * .15, .36, -.24]]; limb('isi', f, [.098, .076, .052], pants); k.loft('isi', [[-.13, 0, .035, .035], [-.05, 0, .05, .045, 3], [.1, .02, .047, .055, 3], [.13, .03, .035, .045]].map(q => [q[0] + f[2][2], q[1] + f[2][1] - .06, q[2], q[3], q[4] || 2, f[2][0]]), '#151416', 10); const sh = [e * .2, t[1] - .04, t[2] + .02], hd = sport ? [e * .3, .93, -.47] : [e * .32, 1.0, -.33], el = [e * (sport ? .33 : .31), sport ? 1.0 : 1.08, sport ? -.17 : -.02]; limb(S, [sh, el, hd], [.07, .055, .042], shirt); k.add('isi', new T.SphereGeometry(.052, 8, 6), sport ? '#17181a' : skin, ...hd); }
    head(0, t[1] + (sport ? .2 : .24), t[2] - (sport ? .1 : .02), sport ? .12 : 0); if (sport) k.loft(S, [[.0, 1.3, .03, .02], [.06, 1.3, .07, .06], [.12, 1.28, .07, .055], [.18, 1.24, .03, .03]], shirt, 12); if (name) { const g = new T.PlaneGeometry(.27, .095); k.add('nama', g, '#fff', 0, 1.075, .262, -.66); }
  }
  function head(x, y, z, tilt = 0) {
    k.cyl('isi', .05, .058, .12, skin, x, y - .13, z + .015); k.add('isi', new T.SphereGeometry(.105, 16, 12), skin, x, y, z, 0, 0, 0, [.88, 1.16, 1]);
    if (helmet) { k.add('helm', new T.SphereGeometry(.15, 20, 14), helmet, x, y + .02, z + .012, 0, 0, 0, [.92, 1, 1.08]); k.add('helm', new T.CylinderGeometry(.128, .108, .09, 18), helmet, x, y - .1, z + .01); k.add('kaca', new T.SphereGeometry(.153, 16, 8, PI * 1.14, PI * .72, PI * .34, PI * .24), '#fff', x, y + .02, z + .004); }
    else if (veil) { k.add('isi', new T.SphereGeometry(.135, 16, 12), veil, x, y + .012, z + .022, 0, 0, 0, [.92, 1.12, 1]); k.loft('isi', [[1.2, 0, .2, .15], [1.36, 0, .17, .14], [1.5, 0, .1, .105]].map(q => [q[0] - 1.6 + y, q[1], ...q.slice(2)]), veil, 14); k.p.isi.at(-1).rotateX(-PI / 2); k.add('isi', new T.SphereGeometry(.088, 12, 10), skin, x, y, z - .05, 0, 0, 0, [.85, 1.1, 1]); }
    else k.add('isi', new T.SphereGeometry(.115, 14, 10, 0, 7, 0, PI * .56), hair, x, y + .025, z + .014, .25, 0, 0, [.94, 1.1, 1.02]);
  }
  if (bag && pose === 'jalan') { k.loft('isi', [[.12, 1.18, .14, .19, 4], [.24, 1.18, .13, .17, 4], [.27, 1.18, .1, .13, 4]], bag, 14); if (name) k.add('nama', new T.PlaneGeometry(.25, .088), '#fff', 0, 1.22, .273); }
  for (const m in k.p) k.p[m].forEach(g => { const n = g.attributes.position.count, a = new Float32Array(n), s = g.swing || 0; if (s) { const py = abs(s) === 1 && g.attributes.position.array.some((v, i) => i % 3 === 1 && v < .7) ? .9 : 1.38; for (let i = 0; i < n; i++) a[i] = s * max(0, py - g.attributes.position.getY(i)) * (py > 1 ? .6 : 1); } g.setAttribute('swing', new T.BufferAttribute(a, 1)); });
  return k.done();
}
/** Motor. sport: motor balap pemain; selain itu matic. */
export function moto(sport) {
  const k = new Kit(), tyre = (z, r, w) => { k.add('isi', new T.TorusGeometry(r - w / 2, w / 2, 10, 28).rotateY(PI / 2), '#111113', 0, r, z, 0, 0, 0, [1.15, 1, 1]); k.add('isi', new T.TorusGeometry(r - w, .02, 6, 28).rotateY(PI / 2), '#c8a24a', 0, r, z); for (let i = 0; i < 6; i++) { const a = i / 6 * PI * 2; k.rod('isi', [0, r, z], [0, r + cos(a) * (r - w), z + sin(a) * (r - w)], .014, sport ? '#b8923e' : '#9a9da1'); } k.cyl('isi', .05, .05, .13, '#55585c', 0, r, z, 0, 0, PI / 2); };
  if (sport) {
    tyre(-.71, .31, .12); tyre(.7, .315, .19); for (const e of [-1, 1]) { k.rod('isi', [e * .1, .31, -.71], [e * .105, .92, -.47], .027, '#c9a040'); k.cyl('isi', .15, .15, .008, '#8d9094', e * .078, .31, -.71, 0, 0, PI / 2, 22); k.rod('isi', [e * .1, .32, .7], [e * .12, .46, .1], .036, '#303236'); }
    k.loft('cat', [[-.9, .68, .02, .02], [-.84, .69, .12, .1, 2.4], [-.68, .74, .19, .17, 2.4], [-.45, .72, .22, .26, 2.4], [-.2, .6, .215, .3, 2.6], [.08, .52, .18, .26, 2.6], [.24, .5, .1, .16, 2.4]], '#fff', 22); // fairing
    for (const e of [-1, 1]) k.add('stiker', new T.PlaneGeometry(.42, .2), '#fff', e * .228, .72, -.36, 0, e * (PI / 2 + .04) + (e > 0 ? -.08 : .08), 0); // stiker sudah mulai mengelupas
    k.loft('cat', [[-.36, .9, .06, .03], [-.28, .93, .15, .1, 2.3], [-.08, .95, .165, .12, 2.3], [.12, .88, .12, .09, 2.3], [.2, .84, .09, .05]], '#fff', 18); // tangki
    k.loft('kaca', [[-.78, .86, .03, .02], [-.66, .93, .12, .07, 2.2], [-.5, 1.0, .13, .09, 2.2], [-.42, 1.0, .11, .08, 2.2]], '#fff', 16); k.box('lampu', .1, .045, .03, '#fff0d2', -.085, .69, -.865, 0, .35, .15); k.box('lampu', .1, .045, .03, '#fff0d2', .085, .69, -.865, 0, -.35, -.15);
    k.loft('isi', [[.12, .8, .09, .03, 3], [.3, .8, .125, .035, 3], [.48, .84, .1, .03, 3]], '#131315', 14); k.loft('cat', [[.22, .74, .08, .06], [.42, .8, .125, .075, 2.4], [.64, .9, .1, .065, 2.4], [.86, .985, .05, .03, 2.4], [.9, .99, .03, .015]], '#fff', 16);
    k.box('lampu', .17, .045, .03, '#ff1a24', 0, .945, .85, .3); k.box('isi', .14, .03, .3, '#151517', 0, .72, .84, -.7); k.box('plat', .26, .12, .012, '#fff', 0, .635, .955, -.25); k.box('lampu', .035, .03, .03, '#ff7a1c', -.17, .72, .88); k.box('lampu', .035, .03, .03, '#ff7a1c', .17, .72, .88);
    k.box('isi', .26, .3, .42, '#27292c', 0, .44, .02); k.box('isi', .2, .12, .36, '#1a1b1d', 0, .24, .1); for (const e of [-1, 1]) { k.rod('isi', [e * .11, .3, .15], [e * .17, .5, .78], .045, '#8f9397', .055, 12); k.cyl('isi', .035, .035, .02, '#111', e * .1715, .506, .79, PI / 2 - .3); k.rod('isi', [e * .1, .95, -.43], [e * .32, .92, -.45], .016, '#17181a'); k.rod('isi', [e * .26, .925, -.45], [e * .36, .92, -.44], .024, '#0e0e0f'); k.rod('isi', [e * .15, .95, -.6], [e * .33, 1.06, -.55], .01, '#111'); k.loft('cat', [[-.6, 1.07, .04, .03], [-.56, 1.075, .075, .045, 3], [-.52, 1.075, .07, .042, 3]].map(q => off(q, e * .37)), '#fff', 10); }
    k.loft('cat', [[-.98, .5, .02, .01], [-.9, .6, .065, .03], [-.72, .665, .075, .03], [-.55, .62, .06, .025], [-.47, .56, .03, .01]], '#fff', 12);
  } else {
    tyre(-.62, .26, .1); tyre(.6, .26, .12); k.rod('isi', [0, .27, -.62], [0, .95, -.42], .035, '#2b2d30'); k.loft('cat', [[-.62, .62, .05, .05], [-.52, .72, .15, .2, 2.6], [-.42, .76, .17, .26, 2.8], [-.34, .7, .15, .28, 2.8], [-.29, .62, .1, .26, 2.6]], '#fff', 18); k.loft('cat', [[-.56, .97, .06, .03], [-.48, 1.0, .15, .07, 2.6], [-.38, 1.0, .13, .05, 2.6]], '#fff', 14); k.loft('cat', [[-.42, .34, .12, .05, 4], [0, .33, .14, .05, 4], [.12, .4, .14, .12, 3]], '#fff', 14);
    k.loft('cat', [[.02, .55, .11, .1, 2.6], [.2, .62, .15, .13, 2.6], [.5, .69, .14, .1, 2.6], [.76, .77, .08, .05, 2.6]], '#fff', 16); k.loft('isi', [[-.02, .73, .1, .03, 3], [.2, .755, .14, .04, 3], [.5, .8, .12, .035, 3], [.66, .83, .08, .025, 3]], '#161618', 14); k.box('isi', .2, .2, .5, '#222427', 0, .33, .38); k.rod('isi', [.15, .32, .3], [.17, .38, .8], .05, '#2c2e31', .055, 12);
    k.box('lampu', .2, .06, .04, '#e01424', 0, .74, .775); k.box('lampu', .16, .08, .03, '#fff0d2', 0, .995, -.555); k.box('plat', .26, .12, .012, '#fff', 0, .56, .83, -.2); k.box('isi', .16, .2, .02, '#151517', 0, .6, .81, -.3); for (const e of [-1, 1]) { k.rod('isi', [e * .05, 1.02, -.42], [e * .36, 1.0, -.32], .02, '#17181a'); k.rod('isi', [e * .2, 1.02, -.42], [e * .27, 1.2, -.42], .009, '#111'); k.cyl('isi', .055, .055, .015, '#1a1b1d', e * .28, 1.24, -.42, PI / 2); }
  } return k.done();
}
/** Gambar untuk plat nomor, iklan bak truk, dan nama di punggung. */
export function decals() {
  const r = random(11), [P, p] = canvas(1024, 512), L = 'ABCDEFGHJKLNPRSTUVWXYZ', pick = s => s[r() * s.length | 0];
  for (let i = 0; i < 32; i++) { const x = i % 4 * 256, y = (i >> 2) * 64; p.fillStyle = i > 25 ? '#e9b92c' : '#f2f2ee'; p.fillRect(x, y, 256, 64); p.strokeStyle = '#222'; p.lineWidth = 3; p.strokeRect(x + 4, y + 4, 248, 56); write(p, `W ${1000 + r() * 8999 | 0} ${pick(L)}${pick(L)}`, x + 128, y + 30, 226, 42, '#141414', 800); }
  for (let i = 0; i < 1500; i++) { p.fillStyle = `rgba(${96 + r() * 40},${82 + r() * 30},${62 + r() * 20},${.04 + r() * .16})`; const v = r(); p.fillRect(r() * 1024, (floor(r() * 8) + 1 - v * v * .9) * 64, 2 + r() * 14, 1 + r() * 5); } // plat kusam oleh debu jalan
  const [Q, s0] = canvas(512, 256); s0.clearRect(0, 0, 512, 256); s0.fillStyle = '#f4f3ee'; s0.beginPath(); s0.moveTo(0, 150); s0.lineTo(512, 60); s0.lineTo(512, 96); s0.lineTo(0, 205); s0.fill(); s0.fillStyle = '#1b2f55'; s0.beginPath(); s0.moveTo(0, 214); s0.lineTo(512, 104); s0.lineTo(512, 118); s0.lineTo(0, 236); s0.fill(); s0.save(); s0.translate(170, 92); s0.rotate(-.18); write(s0, 'JESIKA', 0, 0, 300, 74, '#f4f3ee', 900); s0.restore(); s0.save(); s0.translate(420, 176); s0.rotate(-.18); write(s0, '36', 0, 0, 120, 92, '#f7c21a', 900); s0.restore(); s0.globalCompositeOperation = 'destination-out'; for (let i = 0; i < 260; i++) { s0.fillStyle = `rgba(0,0,0,${r() * .7})`; s0.fillRect(r() * 512, r() * 256, 1 + r() * 22, 1 + r() * 1.6); } s0.globalCompositeOperation = 'source-over';
  const ads = [['#c8252c', '#ffd23f', 'NASI KRAWU', 'gurih sampai Gresik'], ['#f4f0e6', '#b3202a', 'Pulang malu,', 'nggak pulang kangen'], ['#0c5a3c', '#f6e7b0', 'OTAK-OTAK BANDENG', 'oleh-oleh Gresik'], ['#1a3f86', '#ffffff', 'PUDAK GRESIK', 'manis legit'], ['#f2a51f', '#3a1a08', 'KOPI GIRAS', 'melek sampai pagi'], ['#fbfaf5', '#27477c', 'Jaga jarak,', 'bukan jaga hati'], ['#7b1f5e', '#ffe39a', 'JUBUNG & AYAS', 'jajan pasar Gresik'], ['#25323d', '#ffb629', 'HATI-HATI', 'truk ini punya cicilan']];
  const [A, a] = canvas(1024, 1024); ads.forEach(([b, f, t, s], i) => { const x = i % 2 * 512, y = (i >> 1) * 256; a.fillStyle = b; a.fillRect(x, y, 512, 256); const g = a.createRadialGradient(x + 420, y + 190, 10, x + 420, y + 190, 190); g.addColorStop(0, f + '66'); g.addColorStop(1, f + '00'); a.fillStyle = g; a.fillRect(x, y, 512, 256); write(a, t, x + 256, y + 104, 450, 74, f); write(a, s, x + 256, y + 182, 400, 34, f, 600); a.fillStyle = 'rgba(60,48,36,.12)'; for (let k = 0; k < 30; k++) a.fillRect(x + r() * 512, y + r() * 256, r() * 60, 2); });
  const [N, n] = canvas(512, 180); write(n, 'DCKPKP', 256, 92, 490, 150, '#fff');
  const [K, z] = canvas(128, 256, '#000'), im = z.getImageData(0, 0, 128, 256); for (let y = 0; y < 256; y++) for (let x = 0; x < 128; x++) { const a = Math.max(0, abs(x - 63.5) / 63.5 - .62) / .38, b = Math.max(0, abs(y - 127.5) / 127.5 - .8) / .2, d = Math.min(1, Math.hypot(a, b)); im.data[(y * 128 + x) * 4 + 3] = 205 * (1 - d * d * (3 - 2 * d)); } z.putImageData(im, 0, 0);
  return { stiker: texture(Q, { srgb: true }), kolong: texture(K), plat: texture(P, { srgb: true }), gambar: texture(A, { srgb: true }), nama: texture(N, { srgb: true }) };
}
export const SPEC = {
  mpv: { L: 4.35, W: 1.72, wheel: .32, axF: -1.36, axR: 1.28, belt: .98, nose: .72, hood: 1.0, cowl: -1.12, roofF: -.3, roofR: 1.72, top: 1.7, tail: 1.6, pillars: [.32, 1.12], doors: [.36, 1.14, -.62], lampH: [.68, .82], lampR: [.86, 1.2], rail: 1 },
  suv: { L: 4.6, W: 1.84, wheel: .38, axF: -1.42, axR: 1.38, lo: .32, belt: 1.12, nose: .9, hood: 1.16, cowl: -1.08, roofF: -.32, roofR: 1.8, top: 1.84, tail: 1.74, pillars: [.34, 1.2], doors: [.38, 1.16, -.6], lampH: [.82, .98], lampR: [.98, 1.26], rail: 1, spare: 1, plate: .56 },
  hatch: { L: 3.75, W: 1.67, wheel: .3, axF: -1.2, axR: 1.18, belt: .94, nose: .68, hood: .96, cowl: -.98, roofF: -.2, roofR: 1.22, top: 1.52, tail: 1.3, back: .24, pillars: [.36, 1.14], doors: [.4, -.52], lampH: [.62, .77], lampR: [.8, 1.04], plate: .7 },
  sedan: { L: 4.5, W: 1.76, wheel: .32, axF: -1.4, axR: 1.32, belt: .92, nose: .66, hood: .94, cowl: -.98, roofF: -.12, roofR: .92, top: 1.46, tail: 1.02, back: .02, rearGlass: 0, pillars: [.42], doors: [.46, -.52], lampH: [.62, .76], lampR: [.74, .94], plate: .66 },
  taksi: { L: 4.35, W: 1.72, wheel: .32, axF: -1.36, axR: 1.28, belt: .98, nose: .72, hood: 1.0, cowl: -1.12, roofF: -.3, roofR: 1.72, top: 1.7, tail: 1.6, pillars: [.32, 1.12], doors: [.36, 1.14, -.62], lampH: [.68, .82], lampR: [.86, 1.2], taxi: 1 }
};
