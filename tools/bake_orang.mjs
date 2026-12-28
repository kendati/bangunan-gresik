// Merampingkan GLB Microsoft Rocketbox (MIT) untuk tokoh dunia: membuang bentuk wajah, gerak, dan tekstur yang tidak dipakai.
// Pakai: node tools/bake_orang.mjs masuk.glb keluar.glb [gerak,yang,disimpan] [folder tekstur pengganti <nama>.new.webp]
import fs from 'node:fs';
import { MeshoptDecoder } from '../vendor/three.min.js';
const [src, out, keep, art] = process.argv.slice(2), b = fs.readFileSync(src), n = b.readUInt32LE(12), j = JSON.parse(b.subarray(20, 20 + n)); let bin = b.subarray(28 + n);
j.meshes?.forEach(m => { delete m.weights; delete m.extras; m.primitives.forEach(p => { delete p.targets; }); }); j.nodes.forEach(x => { delete x.weights; delete x.extras; });
if (keep) j.animations = j.animations.filter(a => keep.split(',').includes(a.name));
j.animations?.forEach(a => { a.channels = a.channels.filter(c => c.target.path !== 'weights'); });
if (keep) { // satu gerak berbagi wadah dengan gerak lain: buka mampatannya, lalu ambil potongan yang dipakai saja
  await MeshoptDecoder.ready; const SIZE = { 5120: 1, 5121: 1, 5122: 2, 5123: 2, 5125: 4, 5126: 4 }, N = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 }, open = {}, cut = []; let at = 0; const views = [];
  const raw = i => open[i] ??= (() => { const v = j.bufferViews[i], e = v.extensions?.EXT_meshopt_compression; if (!e) return bin.subarray(v.byteOffset || 0, (v.byteOffset || 0) + v.byteLength); const t = new Uint8Array(e.count * e.byteStride); MeshoptDecoder.decodeGltfBuffer(t, e.count, e.byteStride, bin.subarray(e.byteOffset || 0, (e.byteOffset || 0) + e.byteLength), e.mode, e.filter); return Buffer.from(t.buffer); })();
  j.accessors.forEach(a => { const w = SIZE[a.componentType] * N[a.type], src = raw(a.bufferView), st = j.bufferViews[a.bufferView].byteStride || j.bufferViews[a.bufferView].extensions?.EXT_meshopt_compression?.byteStride || w, t = Buffer.alloc(Math.ceil(a.count * w / 4) * 4); for (let i = 0; i < a.count; i++) src.copy(t, i * w, (a.byteOffset || 0) + i * st, (a.byteOffset || 0) + i * st + w); views.push({ buffer: 0, byteOffset: at, byteLength: t.length }); cut.push(t); at += t.length; a.bufferView = views.length - 1; delete a.byteOffset; });
  j.bufferViews = views; bin = Buffer.concat(cut); delete j.extensionsUsed; delete j.extensionsRequired;
}
const acc = [], view = [], use = (list, i) => { let k = list.indexOf(i); if (k < 0) k = list.push(i) - 1; return k; };
j.meshes?.forEach(m => m.primitives.forEach(p => { for (const k in p.attributes) p.attributes[k] = use(acc, p.attributes[k]); p.indices = use(acc, p.indices); }));
j.skins?.forEach(s => { s.inverseBindMatrices = use(acc, s.inverseBindMatrices); });
j.animations?.forEach(a => { const ss = [], i = c => use(ss, c); a.channels.forEach(c => { c.sampler = i(c.sampler); }); a.samplers = ss.map(k => ({ ...a.samplers[k], input: use(acc, a.samplers[k].input), output: use(acc, a.samplers[k].output) })); });
j.accessors = acc.map(i => { const a = j.accessors[i]; if (a.sparse) throw Error('accessor sparse belum didukung'); if (a.bufferView !== undefined) a.bufferView = use(view, a.bufferView); return a; });
j.images?.forEach(i => { i.bufferView = use(view, i.bufferView); });
const baru = {}; if (art) j.images?.forEach(i => { const f = `${art}/${i.name}.new.webp`; if (fs.existsSync(f)) baru[i.bufferView] = fs.readFileSync(f); });
let at = 0; const parts = [];
j.bufferViews = view.map((i, k) => { const v = j.bufferViews[i]; if (baru[k]) { const d = baru[k], pad = (4 - d.length % 4) % 4; parts.push(d, Buffer.alloc(pad)); const o = { buffer: 0, byteOffset: at, byteLength: d.length }; at += d.length + pad; return o; } const e = v.extensions?.EXT_meshopt_compression, d = e || v, from = d.byteOffset || 0; parts.push(bin.subarray(from, from + d.byteLength), Buffer.alloc((4 - d.byteLength % 4) % 4)); d.byteOffset = at; if (e) e.buffer = 0; else v.buffer = 0; at += d.byteLength + (4 - d.byteLength % 4) % 4; return v; });
// Penyangga cadangan milik meshopt hanya dicatat ukurannya, isinya tidak pernah dimuat.
let big = 0; j.bufferViews.forEach(v => { if (v.extensions?.EXT_meshopt_compression) { v.buffer = 1; v.byteOffset = big; big += v.byteLength + (4 - v.byteLength % 4) % 4; } });
j.buffers = [{ byteLength: at }, ...(big ? [{ byteLength: big, extensions: { EXT_meshopt_compression: { fallback: true } } }] : [])];
let t = Buffer.from(JSON.stringify(j)); t = Buffer.concat([t, Buffer.alloc((4 - t.length % 4) % 4, 32)]);
const h = Buffer.alloc(20), k = Buffer.alloc(8); h.write('glTF'); h.writeUInt32LE(2, 4); h.writeUInt32LE(28 + t.length + at, 8); h.writeUInt32LE(t.length, 12); h.write('JSON', 16); k.writeUInt32LE(at, 0); k.write('BIN\0', 4);
fs.writeFileSync(out, Buffer.concat([h, t, k, ...parts])); console.log(out, b.length, '->', 28 + t.length + at);
