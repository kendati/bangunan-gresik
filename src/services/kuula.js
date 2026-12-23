const RE = /^https:\/\/kuula\.co\/share\/(?:collection\/([A-Za-z0-9]+)|([A-Za-z0-9]+)(?:\/collection\/([A-Za-z0-9]+))?)$/;
/** Normalkan link Kuula (share, post, atau kode iframe) menjadi URL embed. Melempar galat yang bisa ditampilkan. */
export function parseKuula(input) {
  const s = String(input || '').trim(), src = s.match(/<iframe[^>]+src=["']([^"']+)/i)?.[1] || s;
  let u;
  try { u = new URL(src.replace(/&amp;/g, '&')); } catch { throw new Error('Tempel link lengkap yang diawali https://kuula.co/'); }
  if (u.protocol !== 'https:' || !/^(www\.)?kuula\.co$/.test(u.hostname)) throw new Error('Link harus dari kuula.co.');
  if (/^\/profile\//.test(u.pathname)) throw new Error('Ini link profil, bukan panorama. Buka panoramanya di Kuula, pilih Share, lalu salin link-nya.');
  const p = u.pathname.replace(/\/+$/, '').replace(/^\/post\//, '/share/'), m = ('https://kuula.co' + p).match(RE);
  if (!m || m[2] === 'collection') throw new Error('Format tidak dikenali. Contoh: https://kuula.co/share/collection/ID atau https://kuula.co/share/ID');
  return { url: 'https://kuula.co' + p, collection: m[1] || m[3] || null, post: m[2] || null };
}
export const kuulaEmbed = u => parseKuula(u).url + '?logo=0&info=0&fs=0&vr=0&thumbs=0&inst=0&zoom=1';

// Sudut pandang Kuula (diukur dari gambar, galat < 0,4 px): proyeksi datar, sudut vertikal = 80 + 40 × zoom derajat, pitch positif = ke bawah.
const rad = d => d * Math.PI / 180, deg = r => r * 180 / Math.PI, wrap = a => ((a % 360) + 540) % 360 - 180;
const focal = (c, h) => h / 2 / Math.tan(rad(80 + 40 * c.zoom) / 2);
/** Titik panorama (pitch ke atas positif) ke piksel; null bila di belakang kamera. */
export function toScreen(c, p, w, h) {
  const a = rad(p.yaw - c.heading), e = rad(p.pitch), t = rad(-c.pitch), y = Math.sin(e), z = Math.cos(e) * Math.cos(a), f = focal(c, h);
  const depth = y * Math.sin(t) + z * Math.cos(t);
  return depth < .05 ? null : [w / 2 + f * Math.cos(e) * Math.sin(a) / depth, h / 2 - f * (y * Math.cos(t) - z * Math.sin(t)) / depth];
}
export function fromScreen(c, x, y, w, h) {
  const f = focal(c, h), dx = (x - w / 2) / f, dy = (h / 2 - y) / f, t = rad(-c.pitch), z = Math.cos(t) - dy * Math.sin(t);
  return { pitch: +deg(Math.atan2(dy * Math.cos(t) + Math.sin(t), Math.hypot(dx, z))).toFixed(2), yaw: +wrap(c.heading + deg(Math.atan2(dx, z))).toFixed(2) };
}
export const toView = (c, w, h) => ({ pitch: -c.pitch, yaw: wrap(c.heading), hfov: deg(2 * Math.atan(w / 2 / focal(c, h))) });
export const zoomFor = (hfov, w, h) => Math.max(-1, Math.min(1, (deg(2 * Math.atan(Math.tan(rad(hfov) / 2) * h / w)) - 80) / 40));
/** Arah yang dihadap punggung HP, dari sudut DeviceOrientationEvent. Tidak bergantung pada layar tegak atau mendatar. */
export function deviceView({ alpha, beta, gamma }) {
  const a = rad(alpha), b = rad(beta), g = rad(gamma), x = -Math.cos(a) * Math.sin(g) - Math.sin(a) * Math.sin(b) * Math.cos(g), y = -Math.sin(a) * Math.sin(g) + Math.cos(a) * Math.sin(b) * Math.cos(g);
  return { yaw: deg(Math.atan2(x, y)), pitch: deg(Math.asin(Math.max(-1, Math.min(1, -Math.cos(b) * Math.cos(g))))) };
}
