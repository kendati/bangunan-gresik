import * as T from '../../vendor/three3d.min.js';
const { floor, min, max, hypot } = Math;

/** Jenis permukaan. Nomornya dipakai oleh peta permukaan dan aturan gerak. */
export const MUKA = { tanah: 0, rumput: 1, semak: 2, kebun: 3, sawah: 4, air: 5, setapak: 6, jalantanah: 7, gang: 8, aspal: 9, plaza: 10, tangga: 11, terbuka: 12 };
/** Kecepatan tertinggi (m/detik) tiap jenis kendaraan di tiap permukaan; 0 berarti tidak boleh masuk. */
export const BOLEH = {
  motor: [7, 6, 3.2, 3.6, 2.6, 0, 5, 8.5, 9.5, 99, 9, 0, 9],
  mobil: [6, 5, 0, 0, 0, 0, 0, 6.5, 5.5, 99, 6, 0, 8]
};

/** Bentuk tanah: ketinggian diambil dari kisi 20 m (d.tinggi). Tanpa data ketinggian, tanahnya datar seperti semula.
 *  Semua permukaan dipotong menurut segitiga kisi yang sama, jadi jalan, rumput, dan roda selalu bertemu di bidang yang sama. */
export function ground(d) {
  const g = d.tinggi, flat = !g, S = g?.s || 20, n = g?.n || 2, R = (n - 1) / 2 * S, H = g?.h, at = (i, j) => H[min(n - 1, max(0, j)) * n + min(n - 1, max(0, i))] / 10;
  const base = flat ? () => 0 : (x, z) => { const u = min(n - 1.0001, max(0, (x + R) / S)), v = min(n - 1.0001, max(0, (z + R) / S)), i = floor(u), j = floor(v), a = u - i, b = v - j, h01 = at(i, j + 1), h10 = at(i + 1, j); if (a + b <= 1) { const h = at(i, j); return h + (h10 - h) * a + (h01 - h) * b; } const h = at(i + 1, j + 1); return h + (h01 - h) * (1 - a) + (h10 - h) * (1 - b); };
  // ---- anak tangga: tiap ruas punya deretan injakan di antara kedua ujungnya
  const tangga = (d.garis || []).filter(l => l[0] === 'tangga').flatMap(([, w, pegangan, ramp, f]) => { const o = []; for (let i = 0; i + 3 < f.length; i += 2) { const ax = f[i] / 10, az = f[i + 1] / 10, bx = f[i + 2] / 10, bz = f[i + 3] / 10, L = hypot(bx - ax, bz - az); if (L < .3) continue; const h0 = base(ax, az), h1 = base(bx, bz), naik = Math.abs(h1 - h0), k = ramp ? 1 : max(1, Math.round(max(naik / .17, naik > .3 ? L / .6 : L / 1.2))); { const y = [], nx = (az - bz) / L * w / 20, nz = (bx - ax) / L * w / 20, at = (u, e) => base(ax + (bx - ax) * u + nx * e, az + (bz - az) * u + nz * e); for (let j = 0; j < k; j++) y.push(max(at(j / k, 1), at(j / k, -1), at((j + 1) / k, 1), at((j + 1) / k, -1)) + .04); o.push({ ax, az, dx: (bx - ax) / L, dz: (bz - az) / L, L, w: w / 10, h0, h1, k, y, pegangan, ramp }); } } return o; });
  const pijak = (x, z, y) => { for (const t of tangga) { const rx = x - t.ax, rz = z - t.az, s = rx * t.dx + rz * t.dz, q = -rx * t.dz + rz * t.dx; if (s < 0 || s > t.L || Math.abs(q) > t.w / 2) continue; return max(y, t.ramp ? t.h0 + (t.h1 - t.h0) * s / t.L + .04 : t.y[min(t.k - 1, floor(s / t.L * t.k))]); } return y; };
  const smooth = (x, z) => { const e = S * .75; return [(base(x + e, z) - base(x - e, z)) / (2 * e), (base(x, z + e) - base(x, z - e)) / (2 * e)]; };

  /** Jatuhkan geometri ke bentuk tanah: segitiganya dipotong di garis kisi, lalu y ditambah ketinggian. */
  function drape(geo) {
    if (flat) return geo; const names = Object.keys(geo.attributes), sz = names.map(k => geo.attributes[k].itemSize), off = []; let W = 0; sz.forEach(s => { off.push(W); W += s; }); const iP = names.indexOf('position'), P = off[iP], iN = names.indexOf('normal');
    const rd = i => { const o = new Array(W); names.forEach((k, a) => { const q = geo.attributes[k]; for (let j = 0; j < sz[a]; j++) o[off[a] + j] = q.array[i * sz[a] + j]; }); return o; }, ix = geo.index ? geo.index.array : null, cnt = ix ? ix.length : geo.attributes.position.count, out = [], idx = [], seen = new Map();
    const F = [v => (v[P] + R) / S, v => (v[P + 2] + R) / S, v => (v[P] + v[P + 2] + 2 * R) / S];
    const cut = (poly, f, k) => { const A = [], B = []; for (let i = 0; i < poly.length; i++) { const p = poly[i], q = poly[(i + 1) % poly.length], a = f(p) - k, b = f(q) - k; if (a <= 1e-7) A.push(p); if (a >= -1e-7) B.push(p); if (a < -1e-7 && b > 1e-7 || a > 1e-7 && b < -1e-7) { const t = a / (a - b), m = p.map((v, j) => v + (q[j] - v) * t); A.push(m); B.push(m); } } return [A, B]; };
    const put = v => { const key = v.map(q => Math.round(q * 2000)).join(); let i = seen.get(key); if (i === undefined) { seen.set(key, i = out.length); out.push(v); } return i; };
    for (let i = 0; i < cnt; i += 3) {
      let L = [[0, 1, 2].map(j => rd(ix ? ix[i + j] : i + j))];
      for (const f of F) { const v = L.flat().map(f), a = Math.ceil(min(...v) + 1e-6), b = floor(max(...v) - 1e-6); if (a > b) continue; const N = []; for (let p of L) { for (let k = a; k <= b && p.length > 2; k++) { const [A, B] = cut(p, f, k); if (A.length > 2) N.push(A); p = B; } if (p.length > 2) N.push(p); } L = N; }
      for (const p of L) { const id = p.map(put); for (let j = 1; j + 1 < id.length; j++) if (id[0] !== id[j] && id[j] !== id[j + 1] && id[0] !== id[j + 1]) idx.push(id[0], id[j], id[j + 1]); }
    }
    const o = new T.BufferGeometry(); names.forEach((k, a) => { const f = new Float32Array(out.length * sz[a]); out.forEach((v, i) => { for (let j = 0; j < sz[a]; j++) f[i * sz[a] + j] = v[off[a] + j]; }); o.setAttribute(k, new T.BufferAttribute(f, sz[a])); });
    out.forEach((v, i) => { const x = v[P], z = v[P + 2]; o.attributes.position.array[i * 3 + 1] += base(x, z); if (iN >= 0 && v[off[iN] + 1] > .9) { const [a, b] = smooth(x, z), l = hypot(a, 1, b); o.attributes.normal.array.set([-a / l, 1 / l, -b / l], i * 3); } }); o.setIndex(idx); geo.dispose(); return o;
  }
  /** Bidang tanah dasar sampai cakrawala. */
  const plane = (far, u) => { const g1 = []; for (let i = 0; i < n; i++) g1.push(-R + i * S); if (flat) { g1.length = 0; g1.push(0); } const X = [-far, -far * .5, -far * .3, ...g1, far * .3, far * .5, far].filter((v, i, a) => i === 0 || v > a[i - 1]), m = X.length, P = [], U = [], N = [], I = []; for (const z of X) for (const x of X) { P.push(x, 0, z); U.push(x / u, -z / u); N.push(0, 1, 0); } for (let j = 0; j + 1 < m; j++) for (let i = 0; i + 1 < m; i++) { const a = j * m + i, b = a + 1, c = a + m, e = c + 1; I.push(a, c, b, b, c, e); } const o = new T.BufferGeometry(); o.setAttribute('position', new T.Float32BufferAttribute(P, 3)); o.setAttribute('uv', new T.Float32BufferAttribute(U, 2)); o.setAttribute('normal', new T.Float32BufferAttribute(N, 3)); o.setIndex(I);
    if (!flat) for (let i = 0; i < P.length; i += 3) { P[i + 1] = base(P[i], P[i + 2]); const [a, b] = smooth(P[i], P[i + 2]), l = hypot(a, 1, b); N[i] = -a / l; N[i + 1] = 1 / l; N[i + 2] = -b / l; } o.setAttribute('position', new T.Float32BufferAttribute(P, 3)); o.setAttribute('normal', new T.Float32BufferAttribute(N, 3)); return o; };

  // ---- peta permukaan 1 m untuk aturan gerak dan tempat tumbuh tanaman
  const r = d.r, map = new Uint8Array(4 * r * r); let lahan = false;
  if (d.asli) { const c = document.createElement('canvas'); c.width = c.height = 2 * r; const x = c.getContext('2d', { willReadFrequently: true }); x.translate(r, r); // Tiap jenis dilukis sendiri lalu dibaca tegas (lebih dari separuh kotak), supaya tepi jalan yang tersaring tidak terbaca sebagai air.
    const isi = (l, k) => { if (!l?.length) return; x.clearRect(-r, -r, 2 * r, 2 * r); for (const p of l) { x.beginPath(); for (const f of p) { for (let i = 0; i < f.length; i += 2) x[i ? 'lineTo' : 'moveTo'](f[i] / 10, f[i + 1] / 10); x.closePath(); } x.fill('evenodd'); } const D = new Uint32Array(x.getImageData(0, 0, 2 * r, 2 * r).data.buffer); for (let i = 0; i < map.length; i++) if (D[i] >>> 24 > 127) map[i] = k; }, M = MUKA; isi(d.taman, M.rumput); isi(d.lapangan, M.rumput); isi(d.hutan, M.kebun); isi(d.kebun, M.kebun); isi(d.semak, M.semak); isi(d.sawah, M.sawah); isi(d.terbuka, M.terbuka); isi(d.air, M.air); isi(d.jalur.setapak, M.setapak); isi(d.jalur.kebun, M.jalantanah); isi(d.jalur.gang, M.gang); isi(d.jalur.ubinkaki, M.plaza); isi(d.plaza, M.plaza); isi(d.gang, M.aspal); isi(d.aspal, M.aspal);
    lahan = true; }
  const muka = (x, z) => { if (!lahan) return MUKA.aspal; for (const t of tangga) { const rx = x - t.ax, rz = z - t.az, s = rx * t.dx + rz * t.dz; if (!t.ramp && s > 0 && s < t.L && Math.abs(-rx * t.dz + rz * t.dx) < t.w / 2) return MUKA.tangga; } const i = floor(x + r), j = floor(z + r); return i < 0 || j < 0 || i >= 2 * r || j >= 2 * r ? 0 : map[j * 2 * r + i]; };
  return { flat, h: base, y: tangga.length ? (x, z) => pijak(x, z, base(x, z)) : base, slope: flat ? () => [0, 0] : smooth, drape, plane, muka, tangga, asli: !!d.asli };
}
