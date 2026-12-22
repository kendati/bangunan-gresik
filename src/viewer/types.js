import { icon, html, render } from '../lib/dom.js';
export const HOTSPOT = {
  info: ['Informasi', 'fa-info'], scene: ['Pindah lokasi', 'fa-location-arrow'], external_panorama: ['Panorama eksternal', 'fa-street-view'], kuula: ['Panorama Kuula', 'fa-vr-cardboard'],
  model: ['Model 3D', 'fa-cube'], image: ['Foto', 'fa-image'], video: ['Video', 'fa-play'], audio: ['Audio', 'fa-volume-high'], link: ['Tautan', 'fa-link'],
  memory: ['Cerita pilihan', 'fa-heart'], documentation: ['Dokumentasi', 'fa-file-lines']
};
/** Isi penanda, dipakai sama oleh panorama lokal dan Kuula. */
export function drawSpot(el, s, onClick) {
  render(el, html`<button type="button" class="hs-btn" aria-label="${(HOTSPOT[s.type]?.[0] || 'Penanda') + ': ' + s.title}">${icon(s.icon || HOTSPOT[s.type]?.[1] || 'fa-circle')}</button><span class="hs-label" aria-hidden="true">${s.title}</span>`);
  el.firstChild.addEventListener('click', e => { e.stopPropagation(); onClick(); });
}
