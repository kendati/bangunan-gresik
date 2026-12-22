/* global L */
import { $, html, render, on, toast, confirmBox } from '../../lib/dom.js';
import { all, patch } from '../data.js';
import { needMap } from '../../lib/libs.js';
import { layers, pin } from '../../components/map.js';
export default async function (el, { title }) {
  const [rows] = await Promise.all([all('buildings'), needMap()]);
  let sel = null, map; const marks = {};
  render(el, html`<h1>${title}</h1><p>Geser penanda untuk memperbaiki posisi, atau pilih bangunan lalu klik titiknya di peta. Setiap perubahan minta konfirmasi.</p><div class="map-page adm"><aside><ul class="places"></ul></aside><div class="map" id="cm"></div></div>`);
  const list = () => render($('.places', el), rows.map(b => html`<li><button data-b="${b.id}" aria-pressed="${sel === b.id}"><strong>${b.name}</strong><span>${b.latitude == null ? 'Belum ada koordinat' : `${b.latitude.toFixed(6)}, ${b.longitude.toFixed(6)}`}${b.coord_verified ? '' : ' (belum diverifikasi)'}</span></button></li>`));
  const move = async (b, ll) => { if (await confirmBox(`Pindahkan ${b.name}?`, `Koordinat baru: ${ll.lat.toFixed(6)}, ${ll.lng.toFixed(6)}. Ditandai terverifikasi oleh Anda.`, 'Simpan posisi')) { try { const v = { latitude: +ll.lat.toFixed(7), longitude: +ll.lng.toFixed(7), coord_source: 'Ditentukan admin di peta', coord_verified: true }; await patch('buildings', b.id, v); Object.assign(b, v); toast('Koordinat disimpan.'); } catch (e) { toast(e.message, true); } } draw(b); list(); };
  const draw = b => { marks[b.id]?.remove(); if (b.latitude == null) return; const m = marks[b.id] = L.marker([b.latitude, b.longitude], { draggable: true, title: b.name, icon: pin('fa-location-dot', b.coord_verified ? '' : 'unsure') }).addTo(map).bindTooltip(b.name); m.on('dragend', () => move(b, m.getLatLng())); };
  on(el, 'click', '[data-b]', (e, t) => { sel = t.dataset.b; list(); const b = rows.find(x => x.id === sel); if (b.latitude != null) { map.setView([b.latitude, b.longitude], 17); marks[sel].openTooltip(); } else toast('Klik peta untuk menentukan posisinya.'); });
  list();
  el.addEventListener('shown', () => { map = L.map($('#cm', el)).setView([-7.16, 112.58], 11); const { osm, sat } = layers(); osm.addTo(map); L.control.layers({ Peta: osm, Satelit: sat }).addTo(map); rows.forEach(draw); map.on('click', e => { if (sel) move(rows.find(b => b.id === sel), e.latlng); else toast('Pilih bangunan di daftar dulu.'); }); }, { once: true });
  return () => map?.remove();
}
