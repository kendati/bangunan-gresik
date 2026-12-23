/* global L */
import { html, icon, toast, url } from '../lib/dom.js';
import { needMap } from '../lib/libs.js';

export const layers = () => ({
  osm: L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>' }),
  sat: L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}', { maxZoom: 19, attribution: 'Citra &copy; Esri' })
});
export const pin = (ic, cls = '') => L.divIcon({ className: 'pin ' + cls, html: String(html`<span>${icon(ic || 'fa-landmark')}</span>`), iconSize: [38, 38], iconAnchor: [19, 38], popupAnchor: [0, -36] });

export async function buildingMap(el, buildings) {
  await needMap();
  const map = L.map(el, { scrollWheelZoom: false }).setView([-7.16, 112.58], 10), { osm, sat } = layers(), group = L.featureGroup().addTo(map), marks = new Map();
  let me;
  osm.addTo(map);
  L.control.layers({ Peta: osm, Satelit: sat }, null, { collapsed: false }).addTo(map);
  map.on('focus click', () => map.scrollWheelZoom.enable()); map.on('blur', () => map.scrollWheelZoom.disable());
  const api = {
    map,
    show(list) {
      group.clearLayers(); marks.clear();
      list.filter(b => b.latitude != null).forEach(b => {
        const m = L.marker([b.latitude, b.longitude], { icon: pin(b.category?.icon, b.coord_verified ? '' : 'unsure'), title: b.name, alt: b.name }).addTo(group);
        m.bindPopup(String(html`<div class="map-pop"><img src="${url(b.cover_url)}" width="240" height="120" alt=""><strong>${b.name}</strong><span>${b.category?.name}</span>${!b.coord_verified && html`<span class="tag warn">Koordinat perkiraan, belum diverifikasi</span>`}
          <div class="row">${b.scenes.length ? html`<a class="btn primary small" href="#/tur/${b.slug}">Buka virtual tour</a>` : ''}<a class="btn small" href="#/bangunan/${b.slug}">Detail</a></div></div>`), { minWidth: 240 });
        // Penanda yang bertumpuk diurai dulu dengan mendekat, baru bisa dipilih.
        m.on('click', () => {
          const at = x => map.latLngToContainerPoint(x.getLatLng()), near = [...marks.values()].filter(x => at(x).distanceTo(at(m)) < 34);
          if (near.length > 1 && map.getZoom() < 17) { m.closePopup(); map.fitBounds(L.featureGroup(near).getBounds(), { padding: [60, 60], maxZoom: Math.max(17, map.getZoom() + 1) }); }
        });
        marks.set(b.slug, m);
      });
      if (marks.size) map.fitBounds(group.getBounds(), { padding: [45, 45], maxZoom: 15 });
    },
    open(slug) { const m = marks.get(slug); if (m) { map.setView(m.getLatLng(), Math.max(map.getZoom(), 15)); m.openPopup(); } else toast('Lokasi ini belum punya koordinat.'); },
    locate() {
      if (!navigator.geolocation) return toast('Browser ini tidak mendukung lokasi.', true);
      navigator.geolocation.getCurrentPosition(p => {
        const ll = [p.coords.latitude, p.coords.longitude];
        me?.remove(); me = L.circleMarker(ll, { radius: 9, color: '#fff', weight: 3, fillColor: '#1d6fd6', fillOpacity: 1 }).addTo(map).bindTooltip('Posisi Anda', { permanent: true, direction: 'top', offset: [0, -8] });
        map.setView(ll, 14);
      }, () => toast('Lokasi tidak bisa dibaca. Izinkan akses lokasi di browser.', true), { enableHighAccuracy: true, timeout: 10000 });
    },
    destroy: () => map.remove()
  };
  api.show(buildings);
  return api;
}
