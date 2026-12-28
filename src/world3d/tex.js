import * as T from '../../vendor/three3d.min.js';
/** Acak yang selalu sama untuk biji yang sama, supaya tiap tempat tampak tetap di setiap kunjungan. */
export const random = (s = 1) => () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
export const canvas = (w, h = w, fill) => { const c = Object.assign(document.createElement('canvas'), { width: w, height: h }), x = c.getContext('2d', { willReadFrequently: true }); if (fill) { x.fillStyle = fill; x.fillRect(0, 0, w, h); } return [c, x]; };
export function texture(img, { srgb = false, repeat = false, aniso = 8 } = {}) { const t = new T.Texture(img); if (srgb) t.colorSpace = T.SRGBColorSpace; if (repeat) t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = aniso; t.needsUpdate = true; return t; }
/** Peta normal dari gambar ketinggian (terang berarti tinggi). */
export function bumps(src, k = 2, step = 1) {
  const w = src.width / step | 0, h = src.height / step | 0, [c, x] = canvas(w, h); x.drawImage(src, 0, 0, w, h); const d = x.getImageData(0, 0, w, h), a = new Float32Array(w * h), o = d.data;
  for (let i = 0; i < a.length; i++) a[i] = (o[i * 4] * .3 + o[i * 4 + 1] * .59 + o[i * 4 + 2] * .11) / 255;
  for (let y = 0; y < h; y++) for (let i = 0; i < w; i++) { const p = y * w + i, dx = (a[y * w + (i + w - 1) % w] - a[y * w + (i + 1) % w]) * k, dy = (a[((y + 1) % h) * w + i] - a[((y + h - 1) % h) * w + i]) * k, l = 1 / Math.hypot(dx, dy, 1), q = p * 4; o[q] = (dx * l + 1) * 127.5; o[q + 1] = (dy * l + 1) * 127.5; o[q + 2] = (l + 1) * 127.5; o[q + 3] = 255; }
  x.putImageData(d, 0, 0); return c;
}
const pic = async n => { const i = new Image(); i.crossOrigin = 'anonymous'; i.src = new URL(`../../assets/dunia3d/tekstur/${n}.webp`, import.meta.url).href; await i.decode(); return i; };
/** Tekstur permukaan yang dipotong dari foto 360 Gresik. */
export async function ground() {
  const names = ['aspal', 'paving', 'tanah', 'rumput'], imgs = await Promise.all(names.map(pic)), o = {};
  names.forEach((n, i) => { o[n] = { map: texture(imgs[i], { srgb: true, repeat: true, aniso: 16 }), normalMap: texture(bumps(imgs[i], n === 'aspal' ? 2.4 : 3), { repeat: true, aniso: 16 }) }; });
  return o;
}
const FONT = '"Plus Jakarta Sans", Arial, sans-serif';
/** Tulisan yang diciutkan supaya muat. */
export function write(x, text, cx, cy, w, h, color, weight = 800, font = FONT) { x.fillStyle = color; x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = `${weight} ${h}px ${font}`; const m = x.measureText(text).width, k = Math.min(1, w / m); x.save(); x.translate(cx, cy); x.scale(k, Math.max(k, Math.min(1, k * 1.25))); x.fillText(text, 0, 0); x.restore(); }

/** Atlas muka bangunan 4x4: warna, kedalaman, kekasaran, dan lampu. Baris 0 rumah lantai bawah, 1 lantai atas, 2 toko, 3 gedung besar. Dindingnya putih supaya bisa diberi warna cat. */
export function facade(size = 2048) {
  const S = size / 4, r = random(7), [C, c] = canvas(size, size, '#e9e6e0'), [H, h] = canvas(size, size, '#808080'), [R, q] = canvas(size, size, '#dcdcdc'), [E, e] = canvas(size, size, '#000');
  const at = (i, j, f) => { [c, h, q, e].forEach(x => { x.save(); x.beginPath(); x.rect(i * S, j * S, S, S); x.clip(); x.translate(i * S, j * S); x.scale(S / 100, S / 100); }); f(); [c, h, q, e].forEach(x => x.restore()); };
  const box = (x, y, w, t, col, up, rough, glow) => { if (col) { c.fillStyle = col; c.fillRect(x, y, w, t); } if (up != null) { h.fillStyle = `rgb(${up},${up},${up})`; h.fillRect(x, y, w, t); } if (rough != null) { q.fillStyle = `rgb(${rough},${rough},${rough})`; q.fillRect(x, y, w, t); } if (glow) { e.fillStyle = glow; e.fillRect(x, y, w, t); } };
  const shade = (x, y, w, t, a = .35) => { const g = c.createLinearGradient(0, y, 0, y + t); g.addColorStop(0, `rgba(20,16,14,${a})`); g.addColorStop(1, 'rgba(20,16,14,0)'); c.fillStyle = g; c.fillRect(x, y, w, t); };
  const dirt = () => { for (let i = 0; i < 26; i++) { const x = r() * 100, l = 10 + r() * 45, g = c.createLinearGradient(0, 0, 0, l); g.addColorStop(0, `rgba(70,60,48,${.05 + r() * .13})`); g.addColorStop(1, 'rgba(70,60,48,0)'); c.fillStyle = g; c.fillRect(x, 0, .6 + r() * 3.4, l); } const g = c.createLinearGradient(0, 100, 0, 78); g.addColorStop(0, 'rgba(74,60,44,.42)'); g.addColorStop(1, 'rgba(74,60,44,0)'); c.fillStyle = g; c.fillRect(0, 78, 100, 22); for (let i = 0; i < 260; i++) { c.fillStyle = `rgba(${r() < .5 ? '255,255,255' : '40,34,28'},${r() * .06})`; c.fillRect(r() * 100, r() * 100, r() * 5, r() * 3); } };
  const pane = (x, y, w, t, n = 2, frame = '#5b3a26', glow) => { box(x - 2, y - 2, w + 4, t + 4, frame, 165, 150); for (let i = 0; i < n; i++) { const p = x + i * w / n + .8, k = w / n - 1.6, g = c.createLinearGradient(p, y, p + k, y + t); g.addColorStop(0, '#5a6c78'); g.addColorStop(.45, '#232c33'); g.addColorStop(1, '#3a4850'); box(p, y + .8, k, t - 1.6, null, 88, 24, glow); c.fillStyle = g; c.fillRect(p, y + .8, k, t - 1.6); if (r() < .7) { c.fillStyle = `rgba(${['226,214,190', '196,170,140', '170,190,196'][r() * 3 | 0]},.5)`; c.fillRect(p, y + .8, k * (.3 + r() * .3), t - 1.6); } } shade(x, y, w, 5, .5); box(x - 4, y + t + 2, w + 8, 2.4, '#d8d2c6', 205); };
  const door = (x, w, col = '#6a4226') => { box(x - 2, 32, w + 4, 68, '#4b2f1e', 165, 150); box(x, 34, w, 66, col, 120, 140); for (const y of [40, 68]) box(x + 3, y, w - 6, 22, null, 96); c.strokeStyle = 'rgba(0,0,0,.35)'; c.lineWidth = .8; for (const y of [40, 68]) c.strokeRect(x + 3, y, w - 6, 22); box(x + w - 4, 63, 1.6, 5, '#d9b867', 190, 60); };
  const plinth = () => { box(0, 88, 100, 12, '#8d857b', 150); c.strokeStyle = 'rgba(0,0,0,.25)'; c.lineWidth = .5; for (let x = 0; x < 100; x += 12.5) c.strokeRect(x, 88, 12.5, 12); };
  const slab = () => { box(0, 0, 100, 5, '#cfc9be', 205); shade(0, 5, 100, 9); };
  const shutter = (y0, y1, col) => { box(4, y0, 92, y1 - y0, col, 110, 120); for (let y = y0; y < y1; y += 2.6) { c.fillStyle = 'rgba(0,0,0,.28)'; c.fillRect(4, y, 92, .7); c.fillStyle = 'rgba(255,255,255,.16)'; c.fillRect(4, y + .9, 92, .6); h.fillStyle = '#505050'; h.fillRect(4, y, 92, .9); } };
  const goods = (y0, y1) => { box(6, y0, 88, y1 - y0, '#2a211b', 30, 200, '#5a3a1c'); for (let s = 0; s < 4; s++) { const y = y0 + 8 + s * (y1 - y0 - 8) / 4; for (let x = 8; x < 90;) { const w = 2 + r() * 5, t = 4 + r() * 8, H1 = r() * 360; c.fillStyle = `hsl(${H1},${45 + r() * 40}%,${32 + r() * 28}%)`; c.fillRect(x, y + 11 - t, w, t); e.fillStyle = `hsl(${H1},50%,16%)`; e.fillRect(x, y + 11 - t, w, t); x += w + .6; } c.fillStyle = '#8a6b48'; c.fillRect(6, y + 11, 88, 1.4); } const g = c.createRadialGradient(50, y0 + 6, 2, 50, y0 + 10, 60); g.addColorStop(0, 'rgba(255,214,140,.5)'); g.addColorStop(1, 'rgba(0,0,0,.25)'); c.fillStyle = g; c.fillRect(6, y0, 88, y1 - y0); };
  at(0, 0, () => { plinth(); pane(12, 38, 34, 34, 2); door(60, 24); dirt(); });
  at(1, 0, () => { plinth(); pane(16, 34, 68, 38, 4); dirt(); });
  at(2, 0, () => { plinth(); pane(34, 36, 32, 34, 2, '#e8e4da', '#6b4a22'); dirt(); });
  at(3, 0, () => { plinth(); box(30, 18, 14, 9, '#4a443c', 60); box(58, 18, 14, 9, '#4a443c', 60); for (let x = 0; x < 100; x += 25) box(x, 12, .6, 76, 'rgba(0,0,0,.12)', 118); dirt(); });
  at(0, 1, () => { slab(); pane(26, 28, 48, 40, 3); box(10, 74, 80, 3, '#5e5a55', 190, 90); for (let x = 12; x < 90; x += 5) box(x, 76, 1.3, 22, '#5e5a55', 180, 90); dirt(); });
  at(1, 1, () => { slab(); pane(14, 30, 26, 38, 2, '#e8e4da'); pane(60, 30, 26, 38, 2, '#e8e4da', '#6b4a22'); dirt(); });
  at(2, 1, () => { slab(); pane(18, 32, 30, 34, 2, '#3d4247'); box(62, 44, 26, 17, '#d9dad6', 215, 120); box(65, 47, 12, 11, '#4a4f52', 170); dirt(); });
  at(3, 1, () => { slab(); for (let y = 30; y < 62; y += 8) for (let x = 30; x < 70; x += 8) box(x, y, 6, 6, '#3c3630', 50); dirt(); });
  at(0, 2, () => { box(0, 0, 100, 16, '#d8d2c8', 150); shutter(18, 96, '#8f979c'); dirt(); });
  at(1, 2, () => { box(0, 0, 100, 16, '#d8d2c8', 150); goods(26, 96); shutter(16, 26, '#7e8a90'); });
  at(2, 2, () => { box(0, 0, 100, 16, '#cfc9be', 150); box(4, 18, 92, 78, '#30363a', 150, 90); for (const x of [6, 37, 68]) { const g = c.createLinearGradient(x, 20, x + 26, 94); g.addColorStop(0, '#e9c98d'); g.addColorStop(.5, '#a98352'); g.addColorStop(1, '#4e4338'); box(x, 20, 27, 74, null, 90, 20, '#7a5526'); c.fillStyle = g; c.fillRect(x, 20, 27, 74); for (let i = 0; i < 5; i++) { c.fillStyle = `hsla(${r() * 360},50%,45%,.55)`; c.fillRect(x + 2 + r() * 18, 60 + r() * 20, 5, 12); } } });
  at(3, 2, () => { box(0, 0, 100, 16, '#d8d2c8', 150); shutter(18, 96, '#4c6f8c'); dirt(); });
  at(0, 3, () => { slab(); box(0, 24, 100, 46, '#2c353b', 86, 26); for (let x = 0; x < 100; x += 16.6) { const g = c.createLinearGradient(0, 24, 0, 70); g.addColorStop(0, '#7d8a90'); g.addColorStop(1, '#2e383e'); c.fillStyle = g; c.fillRect(x + .7, 25, 15.2, 44); if (r() < .3) box(x + .7, 25, 15.2, 44, 'rgba(255,205,130,.35)', null, null, '#6a4820'); box(x, 24, 1, 46, '#c9ccca', 170); } dirt(); });
  at(1, 3, () => { slab(); for (let y = 5; y < 100; y += 24) box(0, y, 100, .8, 'rgba(0,0,0,.22)', 80); box(50, 5, .8, 95, 'rgba(0,0,0,.22)', 80); dirt(); });
  at(2, 3, () => { box(0, 0, 100, 100, '#c3c9ca', 128, 105); for (let x = 0; x < 100; x += 4) { c.fillStyle = 'rgba(0,0,0,.2)'; c.fillRect(x, 0, 1.2, 100); c.fillStyle = 'rgba(255,255,255,.25)'; c.fillRect(x + 2, 0, 1, 100); h.fillStyle = '#565656'; h.fillRect(x, 0, 1.6, 100); } for (let i = 0; i < 12; i++) { c.fillStyle = `rgba(122,68,34,${r() * .22})`; c.fillRect(r() * 100, r() * 30, 1 + r() * 4, 20 + r() * 60); } dirt(); });
  at(3, 3, () => { box(0, 0, 100, 100, '#e4e1da', 190); for (let y = 0; y < 100; y += 50) for (let x = 0; x < 100; x += 33.4) { const g = c.createLinearGradient(x, y, x + 33, y + 50); g.addColorStop(0, '#8b9aa3'); g.addColorStop(1, '#39454d'); const on = r() < .45; box(x + 3, y + 7, 27.4, 34, null, 60, 24, on ? '#a06a2c' : null); c.fillStyle = on ? '#ffd592' : g; c.fillRect(x + 3, y + 7, 27.4, 34); box(x + 16, y + 7, 1, 34, '#d6d6d2', 170); } });
  return { map: texture(C, { srgb: true, repeat: true }), normalMap: texture(bumps(H, 3.2), { repeat: true }), roughnessMap: texture(R, { repeat: true }), emissiveMap: texture(E, { srgb: true, repeat: true }) };
}
/** Genteng (atau seng) yang berulang tiap meter. */
export function roof(tin) {
  const [C, c] = canvas(256, 256, tin ? '#d8dad8' : '#e8e0d8'), [H, h] = canvas(256, 256, '#808080'), r = random(tin ? 5 : 3);
  if (tin) for (let x = 0; x < 256; x += 32) { const g = h.createLinearGradient(x, 0, x + 32, 0); g.addColorStop(0, '#303030'); g.addColorStop(.5, '#d0d0d0'); g.addColorStop(1, '#303030'); h.fillStyle = g; h.fillRect(x, 0, 32, 256); c.fillStyle = 'rgba(60,50,40,.25)'; c.fillRect(x, 0, 5, 256); }
  else for (let y = 0; y < 256; y += 64) for (let x = 0; x < 256; x += 64) { const k = r(), g = h.createLinearGradient(x, 0, x + 64, 0); g.addColorStop(0, '#2a2a2a'); g.addColorStop(.35, '#d8d8d8'); g.addColorStop(.75, '#707070'); g.addColorStop(1, '#2a2a2a'); h.fillStyle = g; h.fillRect(x, y, 64, 64); const v = h.createLinearGradient(0, y, 0, y + 64); v.addColorStop(0, 'rgba(0,0,0,.65)'); v.addColorStop(.25, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(255,255,255,.35)'); h.fillStyle = v; h.fillRect(x, y, 64, 64); c.fillStyle = `rgba(${k < .5 ? '40,20,12' : '255,238,220'},${Math.abs(k - .5) * .4})`; c.fillRect(x, y, 64, 64); const s = c.createLinearGradient(0, y, 0, y + 20); s.addColorStop(0, 'rgba(24,12,8,.6)'); s.addColorStop(1, 'rgba(24,12,8,0)'); c.fillStyle = s; c.fillRect(x, y, 64, 20); c.fillStyle = 'rgba(24,12,8,.3)'; c.fillRect(x, y, 6, 64); }
  for (let i = 0; i < 90; i++) { c.fillStyle = `rgba(48,42,34,${r() * .14})`; c.beginPath(); c.arc(r() * 256, r() * 256, 4 + r() * 22, 0, 7); c.fill(); }
  return { map: texture(C, { srgb: true, repeat: true }), normalMap: texture(bumps(H, 2.6), { repeat: true }) };
}
/** Gerombol daun untuk pohon rindang dan pelepah untuk palem. */
export function leaves(palm) {
  const [C, c] = canvas(512, 512), r = random(palm ? 9 : 4);
  if (palm) { c.lineCap = 'round'; for (let i = 0; i < 74; i++) { const t = i / 74, y = 500 - t * 480, l = 60 + 170 * Math.sin(Math.min(1, t * 1.25 + .12) * Math.PI * .86); for (const s of [-1, 1]) { c.strokeStyle = `hsl(${74 + r() * 22},${36 + r() * 16}%,${22 + r() * 17}%)`; c.lineWidth = 6.5 - t * 3; c.beginPath(); c.moveTo(256, y); c.quadraticCurveTo(256 + s * l * .5, y - 26, 256 + s * l, y - 14 + r() * 30); c.stroke(); } } c.strokeStyle = '#8a8a4a'; c.lineWidth = 7; c.beginPath(); c.moveTo(256, 512); c.lineTo(256, 20); c.stroke(); }
  else for (let i = 0; i < 620; i++) { const a = r() * 6.283, d = Math.sqrt(r()) * 212, x = 256 + Math.cos(a) * d, y = 256 + Math.sin(a) * d * .92; c.save(); c.translate(x, y); c.rotate(a + (r() - .5) * 2.4); const l = 17 + r() * 17, k = i / 620; c.fillStyle = `hsl(${76 + r() * 34},${34 + r() * 22}%,${11 + k * 19 + r() * 9}%)`; c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(l * .5, -l * .42, l, 0); c.quadraticCurveTo(l * .5, l * .42, 0, 0); c.fill(); if (l > 26) { c.strokeStyle = 'rgba(190,200,120,.35)'; c.lineWidth = 1; c.beginPath(); c.moveTo(0, 0); c.lineTo(l, 0); c.stroke(); } c.restore(); }
  // Warna di tepi daun dilebarkan supaya tidak ada garis hitam saat gambarnya mengecil.
  const [B, b] = canvas(512, 512, palm ? '#4c5a26' : '#33421c'); b.drawImage(C, 0, 0); const o = b.getImageData(0, 0, 512, 512), a = c.getImageData(0, 0, 512, 512).data; for (let i = 3; i < a.length; i += 4) o.data[i] = Math.max(1, a[i]); b.putImageData(o, 0, 0);
  const t = new T.DataTexture(new Uint8Array(o.data.buffer.slice(0)), 512, 512); t.colorSpace = T.SRGBColorSpace; t.generateMipmaps = true; t.minFilter = T.LinearMipmapLinearFilter; t.magFilter = T.LinearFilter; t.flipY = true; t.anisotropy = 4; t.needsUpdate = true; return t;
}
