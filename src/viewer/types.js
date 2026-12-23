import { icon, html, render, url } from '../lib/dom.js';
export const HOTSPOT = {
  info: ['Informasi', 'fa-info'], scene: ['Pindah lokasi', 'fa-location-arrow'], external_panorama: ['Panorama eksternal', 'fa-street-view'], kuula: ['Panorama Kuula', 'fa-vr-cardboard'],
  model: ['Model 3D', 'fa-cube'], image: ['Foto', 'fa-image'], video: ['Video', 'fa-play'], audio: ['Audio', 'fa-volume-high'], link: ['Tautan', 'fa-link'],
  memory: ['Cerita pilihan', 'fa-heart'], documentation: ['Dokumentasi', 'fa-file-lines'], text: ['Teks di panorama', 'fa-font'], sticker: ['Gambar tempel', 'fa-note-sticky']
};
export const MODE = [['layar', 'Menghadap kamera'], ['lantai', 'Rebah di lantai'], ['dinding', 'Menempel di dinding']];
export const ANIM = [['', 'Tanpa animasi'], ['denyut', 'Berdenyut'], ['melayang', 'Naik turun'], ['kedip', 'Berkedip']];
export const LABEL = [['', 'Saat disorot'], ['selalu', 'Selalu tampil'], ['tidak', 'Tanpa label']];

const hex = c => /^#[0-9a-f]{6}$/i.test(c || '') ? c : '', num = (v, a, b, d) => Number.isFinite(v) ? Math.min(b, Math.max(a, v)) : d;
/** Warna ikon yang terbaca di atas warna latarnya. */
export const inkOn = c => { const [r, g, b] = [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16)); return r * .299 + g * .587 + b * .114 > 150 ? '#0a1a38' : '#ffffff'; };
/** Variabel CSS dari kolom `style` hotspot. Nilai di luar aturan diabaikan. */
export function styleVars(st = {}) {
  const c = hex(st.color), l = hex(st.lcolor), b = hex(st.lbg);
  return Object.entries({ '--s': num(st.size, 20, 600, 100) / 100, '--rot': num(st.rotate, -180, 180, 0) + 'deg', '--op': num(st.opacity, 0, 100, 100) / 100, '--bg': c, '--fg': c && inkOn(c), '--lc': l, '--lb': b, '--ls': num(st.lsize, 50, 400, 100) / 100 }).filter(([, v]) => v !== '').map(([k, v]) => `${k}:${v}`).join(';');
}
/** Isi penanda, dipakai sama oleh panorama lokal dan Kuula. */
export function drawSpot(el, s, onClick) {
  const st = s.style || {}, free = s.type === 'text' || s.type === 'sticker', name = (HOTSPOT[s.type]?.[0] || 'Penanda') + ': ' + s.title, own = st.image && url(st.image);
  const body = s.type === 'text' ? html`<span class="hs-text">${s.title}</span>` : s.type === 'sticker' ? html`<img src="${url(s.media_url)}" alt="${s.title}" draggable="false">` : own ? html`<img src="${own}" alt="" draggable="false">` : icon(s.icon || HOTSPOT[s.type]?.[1] || 'fa-circle');
  const cls = `hs-in ${st.anim ? 'a-' + st.anim : ''} ${st.zoom ? 'hs-zoom' : ''}`;
  if (free && !s.onClick) { el.classList.add('hs-still'); render(el, html`<div class="${cls}" style="${styleVars(st)}"><div class="hs-free">${body}</div></div>`); return; }
  render(el, html`<div class="${cls}" style="${styleVars(st)}"><button type="button" class="${free ? 'hs-free' : 'hs-btn'} ${own ? 'hs-own' : ''}" aria-label="${name}">${body}</button></div>${free || st.label === 'tidak' ? '' : html`<span class="hs-label ${st.label === 'selalu' ? 'on' : ''}" style="${styleVars(st)}" aria-hidden="true">${s.title}</span>`}`);
  el.querySelector('button').addEventListener('click', e => { e.stopPropagation(); onClick(); });
}
