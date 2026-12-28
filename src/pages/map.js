import { $, html, render, icon, norm, on, modal, toast, url } from '../lib/dom.js';
import { pref } from '../lib/store.js';
import { photos, walkable, enterable } from '../world/spots.js';
import { shot3d } from '../world3d/list.js';
import { pick3d } from './world3d.js';
import { buildingMap } from '../components/map.js';

/** Daftar titik yang bisa langsung dijalani, dikelompokkan menurut lokasinya. */
async function walkList(c) {
  const foto = await photos(), places = c.buildings.map(b => [b, enterable(b, foto)]).filter(([, l]) => l.length);
  if (!places.length) return toast('Belum ada titik yang bisa dijalani.', true);
  const at = pref('dunia')?.[3], id = c.sceneById(at)?.now?.id || at, last = id && places.flatMap(([, l]) => l).find(s => s.id === id);
  modal(html`<h2>Pilih titik untuk mulai berjalan</h2><p class="note">Di dalam foto Anda juga bisa terbang, menyalakan kembang api, dan memakai pistol air.</p>${last ? html`<a class="btn primary" href="#/dunia/lanjut">${icon('fa-rotate-left')} Lanjutkan: ${last.title}</a>` : ''}
    ${places.map(([b, l]) => html`<h3>${b.name}</h3><ul>${l.map(s => html`<li><a href="#/dunia/${b.slug}/${s.slug}">${icon(walkable(s, foto) ? 'fa-person-walking' : 'fa-feather')}<span>${s.title}</span><small>${walkable(s, foto) ? 'Jalan' : 'Terbang'}</small></a></li>`)}</ul>`)}`, { cls: 'walk-list' });
}

/** Pilihan dunia: foto 360 asli atau versi 3D. */
function pickWorld(c) {
  const m = modal(html`<h2>Pilih dunia</h2><div class="world-pick"><button data-w="3d"><img src="${url(shot3d('alun-alun-menganti'))}" width="480" height="300" alt=""><strong>Dunia 3D</strong><span>Naik motor sore hari di jalan sekitar tiap destinasi.</span></button><button data-w="real"><img src="${url('assets/dunia3d/pratinjau/real.webp')}" width="480" height="300" alt=""><strong>Dunia Real</strong><span>Berjalan dan terbang di dalam foto 360° asli Gresik.</span></button></div>`, { cls: 'walk-list' });
  on(m, 'click', '[data-w]', (e, t) => { m.close(); t.dataset.w === '3d' ? pick3d(c) : walkList(c); });
}

export default async function mapPage(el, c, _, qs) {
  const cats = c.categories.filter(k => k.kind === 'building' && c.buildings.some(b => b.category_id === k.id));
  let q = '', cat = '';
  render(el, html`<div class="map-page"><aside><h1>Jelajah Gresik Asyik</h1><p>Tekan penanda di peta, lalu buka panorama 360° tempat itu.</p><button class="btn primary world-link" id="walk">${icon('fa-person-walking')} Jalan di dunia Gresik</button><label class="search"><span class="sr">Cari lokasi</span>${icon('fa-magnifying-glass')}<input type="search" id="q" placeholder="Cari lokasi"></label>
    <label class="field">Kategori<select id="cat"><option value="">Semua kategori</option>${cats.map(k => html`<option value="${k.id}">${k.name}</option>`)}</select></label><button class="btn" id="loc">${icon('fa-location-crosshairs')} Lokasi saya</button><ul id="places" class="places"></ul></aside><div id="map" class="map"></div></div>`);
  document.title = 'JESIKA (Jelajah Gresik Asyik): peta panorama 360° Kabupaten Gresik';
  $('#walk', el).onclick = () => pickWorld(c);
  if (qs.get('jalan')) { history.replaceState(null, '', '#/'); pickWorld(c); }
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
