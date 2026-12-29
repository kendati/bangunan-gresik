// Merampingkan GLB Microsoft Rocketbox (MIT) untuk tokoh dunia. Nama dan susunan tulang tidak diubah.
// Pakai: node tools/bake_orang.mjs masuk.glb keluar.glb [--gerak=a,b] [--wajah=EyeBlinkLeft,...] [--tekstur=folder] [--segitiga=3000]
//   --gerak     hanya menyimpan gerak yang disebut          --wajah    bentuk wajah yang disimpan (selebihnya dibuang)
//   --tekstur   mengganti gambar dengan <folder>/<nama>.webp   --segitiga versi ringan dengan paling banyak sekian segitiga
import fs from 'node:fs';
import { MeshoptDecoder } from '../vendor/three.min.js';
const [src, out, ...rest] = process.argv.slice(2), opt = Object.fromEntries(rest.map(a => a.replace(/^--/, '').split('='))), keep = opt.gerak?.split(','), face = opt.wajah?.split(',') || [], most = +opt.segitiga || 0;
const b = fs.readFileSync(src), n = b.readUInt32LE(12), j = JSON.parse(b.subarray(20, 20 + n)); let bin = b.subarray(28 + n);
const SIZE = { 5120: 1, 5121: 1, 5122: 2, 5123: 2, 5125: 4, 5126: 4 }, NUM = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 }, pad = k => (4 - k % 4) % 4;
j.meshes?.forEach(m => {
  const names = m.extras?.targetNames || [], pick = face.map(f => names.findIndex(t => t.endsWith('_' + f))); if (names.length && pick.some(i => i < 0)) throw Error('bentuk wajah tidak ada');
  const on = names.length && pick.length; m.primitives.forEach(p => { if (on) p.targets = pick.map(i => p.targets[i]); else delete p.targets; }); delete m.weights; delete m.extras; if (on) m.extras = { targetNames: face };
});
j.nodes.forEach(x => { delete x.weights; delete x.extras; });
if (keep) j.animations = j.animations.filter(a => keep.includes(a.name));
j.animations?.forEach(a => { a.channels = a.channels.filter(c => c.target.path !== 'weights'); });

if (keep || most) { // buka mampatannya; berkas kecil lebih hemat tanpa mampatan karena wadahnya dipakai bersama
  await MeshoptDecoder.ready; const open = {}, cut = [], views = []; let at = 0;
  const put = t => { t = Buffer.concat([t, Buffer.alloc(pad(t.length))]); views.push({ buffer: 0, byteOffset: at, byteLength: t.length }); cut.push(t); at += t.length; return views.length - 1; };
  const raw = i => open[i] ??= (() => { const v = j.bufferViews[i], e = v.extensions?.EXT_meshopt_compression; if (!e) return bin.subarray(v.byteOffset || 0, (v.byteOffset || 0) + v.byteLength); const t = new Uint8Array(e.count * e.byteStride); MeshoptDecoder.decodeGltfBuffer(t, e.count, e.byteStride, bin.subarray(e.byteOffset || 0, (e.byteOffset || 0) + e.byteLength), e.mode, e.filter); return Buffer.from(t.buffer); })();
  const tight = (a, step = 1) => { const w = SIZE[a.componentType] * NUM[a.type], s = raw(a.bufferView), v = j.bufferViews[a.bufferView], st = v.byteStride || v.extensions?.EXT_meshopt_compression?.byteStride || w, full = Math.ceil(w / step) * step, t = Buffer.alloc(a.count * full); for (let i = 0; i < a.count; i++) s.copy(t, i * full, (a.byteOffset || 0) + i * st, (a.byteOffset || 0) + i * st + w); return [t, w, full]; };
  const done = new Set(), total = most && j.meshes.flatMap(m => m.primitives).reduce((k, p) => k + j.accessors[p.indices].count / 3, 0);
  if (most) for (const m of j.meshes) for (const p of m.primitives) {
    const A = j.accessors[p.attributes.POSITION], I = j.accessors[p.indices], it = tight(I)[0], idx = Array.from({ length: I.count }, (_, i) => I.componentType === 5125 ? it.readUInt32LE(i * 4) : it.readUInt16LE(i * 2)), pt = tight(A)[0], pos = Array.from({ length: A.count * 3 }, (_, i) => A.componentType === 5126 ? pt.readFloatLE(i * 4) : A.componentType === 5122 ? pt.readInt16LE(i * 2) / 32767 : pt.readUInt16LE(i * 2) / 65535);
    const less = simplify(pos, idx, Math.floor(idx.length / 3 * most / total)), used = [...new Set(less)], to = new Map(used.map((v, i) => [v, i]));
    for (const k in p.attributes) { const a = j.accessors[p.attributes[k]], [t, w, full] = tight(a, 4), o = Buffer.alloc(used.length * full); used.forEach((v, i) => t.copy(o, i * full, v * full, v * full + full)); a.bufferView = put(o); if (full !== w) views[a.bufferView].byteStride = full; delete a.byteOffset; a.count = used.length; done.add(a); }
    const o = Buffer.alloc(less.length * 2); less.forEach((v, i) => o.writeUInt16LE(to.get(v), i * 2)); I.componentType = 5123; I.count = less.length; I.bufferView = put(o); delete I.byteOffset; done.add(I);
  }
  j.accessors.forEach(a => { if (done.has(a) || a.bufferView === undefined || a.sparse) return; const [t, w, full] = tight(a, 4), one = NUM[a.type] === 1; a.bufferView = put(one ? tight(a)[0] : t); if (!one && full !== w) views[a.bufferView].byteStride = full; delete a.byteOffset; });
  j.images?.forEach(i => { i.bufferView = put(raw(i.bufferView)); });
  j.bufferViews = views; bin = Buffer.concat(cut); for (const k of ['extensionsUsed', 'extensionsRequired']) { j[k] = j[k]?.filter(e => e !== 'EXT_meshopt_compression'); if (!j[k]?.length) delete j[k]; }
}

const acc = [], view = [], use = (list, i) => { let k = list.indexOf(i); if (k < 0) k = list.push(i) - 1; return k; };
j.meshes?.forEach(m => m.primitives.forEach(p => { for (const o of [p.attributes, ...(p.targets || [])]) for (const k in o) o[k] = use(acc, o[k]); p.indices = use(acc, p.indices); }));
j.skins?.forEach(s => { s.inverseBindMatrices = use(acc, s.inverseBindMatrices); });
j.animations?.forEach(a => { const ss = [], i = c => use(ss, c); a.channels.forEach(c => { c.sampler = i(c.sampler); }); a.samplers = ss.map(k => ({ ...a.samplers[k], input: use(acc, a.samplers[k].input), output: use(acc, a.samplers[k].output) })); });
j.accessors = acc.map(i => { const a = j.accessors[i]; if (a.bufferView !== undefined) a.bufferView = use(view, a.bufferView); if (a.sparse) for (const s of [a.sparse.indices, a.sparse.values]) s.bufferView = use(view, s.bufferView); return a; });
j.images?.forEach(i => { i.bufferView = use(view, i.bufferView); });
const baru = {}; if (opt.tekstur) j.images?.forEach(i => { const f = `${opt.tekstur}/${i.name}.webp`; if (fs.existsSync(f)) baru[i.bufferView] = fs.readFileSync(f); });
let at = 0; const parts = [];
j.bufferViews = view.map((i, k) => { const v = j.bufferViews[i]; if (baru[k]) { const d = baru[k]; parts.push(d, Buffer.alloc(pad(d.length))); const o = { buffer: 0, byteOffset: at, byteLength: d.length }; at += d.length + pad(d.length); return o; } const e = v.extensions?.EXT_meshopt_compression, d = e || v, from = d.byteOffset || 0; parts.push(bin.subarray(from, from + d.byteLength), Buffer.alloc(pad(d.byteLength))); d.byteOffset = at; if (e) e.buffer = 0; else v.buffer = 0; at += d.byteLength + pad(d.byteLength); return v; });
// Penyangga cadangan milik meshopt hanya dicatat ukurannya, isinya tidak pernah dimuat.
let big = 0; j.bufferViews.forEach(v => { if (v.extensions?.EXT_meshopt_compression) { v.buffer = 1; v.byteOffset = big; big += v.byteLength + pad(v.byteLength); } });
j.buffers = [{ byteLength: at }, ...(big ? [{ byteLength: big, extensions: { EXT_meshopt_compression: { fallback: true } } }] : [])];
let t = Buffer.from(JSON.stringify(j)); t = Buffer.concat([t, Buffer.alloc(pad(t.length), 32)]);
const h = Buffer.alloc(20), k = Buffer.alloc(8); h.write('glTF'); h.writeUInt32LE(2, 4); h.writeUInt32LE(28 + t.length + at, 8); h.writeUInt32LE(t.length, 12); h.write('JSON', 16); k.writeUInt32LE(at, 0); k.write('BIN\0', 4);
fs.writeFileSync(out, Buffer.concat([h, t, k, ...parts])); console.log(out, b.length, '->', 28 + t.length + at, 'segitiga', j.meshes?.flatMap(m => m.primitives).reduce((s, p) => s + j.accessors[p.indices].count / 3, 0) || '-');

/** Mengurangi segitiga dengan menggabung ujung sisi ke tetangganya, urut dari yang paling tidak mengubah bentuk (galat kuadrik). Titik yang tersisa tidak digeser, jadi bobot tulang dan letak teksturnya tetap benar. */
function simplify(pos, idx, target) {
  const key = new Map(), own = []; for (let i = 0; i < pos.length / 3; i++) { const s = pos.slice(i * 3, i * 3 + 3).map(v => v.toFixed(5)).join(); if (!key.has(s)) key.set(s, i); own[i] = key.get(s); }
  const P = i => pos.slice(own[i] * 3, own[i] * 3 + 3), sub = (a, c) => [a[0] - c[0], a[1] - c[1], a[2] - c[2]], cross = (a, c) => [a[1] * c[2] - a[2] * c[1], a[2] * c[0] - a[0] * c[2], a[0] * c[1] - a[1] * c[0]], dot = (a, c) => a[0] * c[0] + a[1] * c[1] + a[2] * c[2], len = a => Math.sqrt(dot(a, a));
  let tri = []; for (let i = 0; i < idx.length; i += 3) { const f = idx.slice(i, i + 3); if (new Set(f.map(v => own[v])).size === 3) tri.push(f); }
  const Q = new Map(), add = (v, nn, d, w) => { let q = Q.get(v); if (!q) Q.set(v, q = new Float64Array(10)); const [a, c, e] = nn;[a * a, a * c, a * e, a * d, c * c, c * e, c * d, e * e, e * d, d * d].forEach((x, i) => { q[i] += x * w; }); };
  const edges = new Map(), ek = (a, c) => a < c ? a + '_' + c : c + '_' + a;
  tri.forEach(f => { const p = f.map(P), nn = cross(sub(p[1], p[0]), sub(p[2], p[0])), l = len(nn) || 1e-12, u = nn.map(v => v / l); f.forEach(v => add(own[v], u, -dot(u, p[0]), l)); f.forEach((v, i) => { const w = f[(i + 1) % 3], e = ek(own[v], own[w]); edges.set(e, (edges.get(e) || []).concat([[v, w, u]])); }); });
  edges.forEach(l => { if (l.length !== 1) return; const [v, w, u] = l[0], d = sub(P(w), P(v)), m = cross(d, u), k = len(m) || 1e-12, o = m.map(x => x / k);[v, w].forEach(q => add(own[q], o, -dot(o, P(v)), dot(d, d) * 8)); });
  const cost = (q, p) => { const [x, y, z] = p; return q[0] * x * x + 2 * q[1] * x * y + 2 * q[2] * x * z + 2 * q[3] * x + q[4] * y * y + 2 * q[5] * y * z + 2 * q[6] * y + q[7] * z * z + 2 * q[8] * z + q[9]; };
  for (let pass = 0; pass < 80 && tri.length > target; pass++) {
    const near = new Map(); tri.forEach((f, i) => f.forEach(v => { const o = own[v]; if (!near.has(o)) near.set(o, []); near.get(o).push(i); }));
    const list = [], seen = new Set(); tri.forEach(f => f.forEach((v, i) => { const a = own[v], c = own[f[(i + 1) % 3]]; for (const [u, w] of [[a, c], [c, a]]) { const s = u + '>' + w; if (seen.has(s)) continue; seen.add(s); const pw = P(w); list.push([cost(Q.get(u), pw) + cost(Q.get(w), pw) + 1e-9 * dot(sub(P(u), pw), sub(P(u), pw)), u, w]); } }));
    list.sort((a, c) => a[0] - c[0]); const lock = new Set(), move = new Map(), gone = new Set(); let left = tri.length; const cap = Math.max(20, list.length * .06);
    let tried = 0; for (const [, u, w] of list) {
      if (left <= target || move.size > cap || ++tried > list.length * .5) break; if (lock.has(u) || lock.has(w)) continue;
      const fs1 = near.get(u), both = fs1.filter(i => tri[i].some(v => own[v] === w)), map = new Map(); both.forEach(i => { const f = tri[i]; map.set(f.find(v => own[v] === u), f.find(v => own[v] === w)); });
      if (fs1.some(i => !map.has(tri[i].find(v => own[v] === u)))) continue; // jahitan tekstur tidak boleh sobek
      const nu = new Set(fs1.flatMap(i => tri[i].map(v => own[v]))), nw = new Set(near.get(w).flatMap(i => tri[i].map(v => own[v]))); let common = 0; nu.forEach(v => { if (v !== u && v !== w && nw.has(v)) common++; }); if (common > 2) continue;
      if (fs1.some(i => { if (both.includes(i)) return false; const p = tri[i].map(P), q = tri[i].map(v => own[v] === u ? P(w) : P(v)), a = cross(sub(p[1], p[0]), sub(p[2], p[0])), c = cross(sub(q[1], q[0]), sub(q[2], q[0])); return dot(a, c) < .35 * len(a) * len(c) || len(c) < 1e-10; })) continue; // sisi tidak boleh terbalik
      map.forEach((to, from) => move.set(from, to)); both.forEach(i => gone.add(i)); left -= both.length; nu.forEach(v => lock.add(v)); nw.forEach(v => lock.add(v)); const a = Q.get(w), c = Q.get(u); for (let i = 0; i < 10; i++) a[i] += c[i];
    }
    if (!move.size) break; tri = tri.filter((_, i) => !gone.has(i)).map(f => f.map(v => move.get(v) ?? v)).filter(f => new Set(f.map(v => own[v])).size === 3);
  }
  return tri.flat();
}
