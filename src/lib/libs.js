// Pustaka peta dan panorama dimuat saat dibutuhkan, bukan di halaman depan.
const once = {};
const root = new URL('../../vendor/', import.meta.url);
const load = (name, js, css) => once[name] ||= new Promise((res, rej) => {
  const l = Object.assign(document.createElement('link'), { rel: 'stylesheet', href: new URL(css, root).href }), s = Object.assign(document.createElement('script'), { src: new URL(js, root).href, onload: res, onerror: () => { delete once[name]; rej(new Error('Komponen gagal dimuat. Periksa koneksi lalu muat ulang.')); } });
  document.head.append(l, s);
});
export const needMap = () => load('leaflet', 'leaflet/leaflet.js', 'leaflet/leaflet.css');
export const needPano = () => load('pannellum', 'pannellum/pannellum.js', 'pannellum/pannellum.css');
