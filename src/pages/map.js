import { $, html, render, icon, norm, on } from '../lib/dom.js';
import { buildingMap } from '../components/map.js';

export default async function mapPage(el, c, _, qs) {
  const cats = c.categories.filter(k => k.kind === 'building' && c.buildings.some(b => b.category_id === k.id));
  let q = '', cat = '';
  render(el, html`<div class="map-page"><aside><h1>Jelajah Gresik Asyik</h1><p>Tekan penanda di peta, lalu buka panorama 360° tempat itu.</p><a class="btn primary world-link" href="#/dunia">${icon('fa-person-walking')} Jalan di dunia Gresik</a><label class="search"><span class="sr">Cari lokasi</span>${icon('fa-magnifying-glass')}<input type="search" id="q" placeholder="Cari lokasi"></label>
    <label class="field">Kategori<select id="cat"><option value="">Semua kategori</option>${cats.map(k => html`<option value="${k.id}">${k.name}</option>`)}</select></label><button class="btn" id="loc">${icon('fa-location-crosshairs')} Lokasi saya</button><ul id="places" class="places"></ul></aside><div id="map" class="map"></div></div>`);
  document.title = 'JESIKA (Jelajah Gresik Asyik): peta panorama 360° Kabupaten Gresik';
  const map = await buildingMap($('#map', el), c.buildings);
  map.map.scrollWheelZoom.enable();
  const list = fit => {
    const w = norm(q), r = c.buildings.filter(b => (!cat || b.category_id === cat) && norm(b.name + ' ' + b.address + ' ' + b.category?.name).includes(w));
    render($('#places', el), r.length ? r.map(b => html`<li><button data-go="${b.slug}"><strong>${b.name}</strong><span>${b.latitude == null ? 'Koordinat belum tersedia' : b.coord_verified ? b.address : 'Koordinat perkiraan'}</span></button></li>`) : html`<li class="empty">Tidak ada lokasi yang cocok. Coba kata lain.</li>`);
    if (fit) map.show(r);
  };
  $('#q', el).oninput = e => { q = e.target.value; list(1); };
  $('#cat', el).onchange = e => { cat = e.target.value; list(1); };
  $('#loc', el).onclick = () => map.locate();
  on($('#places', el), 'click', '[data-go]', (e, t) => map.open(t.dataset.go));
  list();
  if (qs.get('b')) map.open(qs.get('b'));
  return () => map.destroy();
}
