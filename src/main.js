import './lib/fresh.js';
import { $, html, render, icon } from './lib/dom.js';
import { catalog, state } from './services/api.js';

const routes = [
  [/^\/jelajah$/, () => import('./pages/home.js'), 'jelajah'], [/^\/bangunan\/([a-z0-9-]+)$/, () => import('./pages/building.js'), 'jelajah'],
  [/^\/tur\/([a-z0-9-]+)(?:\/([a-z0-9-]+))?$/, () => import('./pages/tour.js'), null], [/^\/(?:peta)?$/, () => import('./pages/map.js'), 'peta'], [/^\/dunia(?:\/([a-z0-9-]+))?(?:\/([a-z0-9-]+))?$/, () => import('./pages/world.js'), null], [/^\/dunia3d\/([a-z0-9-]+)$/, () => import('./pages/world3d.js'), null], [/^\/dckpkp$/, () => import('./pages/dckpkp.js'), 'dckpkp']
];
const main = $('#isi');
let cleanup, seq = 0, first = true;

function header(active) {
  const link = (h, k, t) => html`<a href="${h}" ${active === k ? html`aria-current="page"` : ''}>${t}</a>`;
  render($('#header'), html`<div class="wrap bar"><a class="brand" href="#/"><img src="assets/logo/jesika-gelap.webp" width="121" height="65" alt="JESIKA, Jelajah Gresik Asyik"></a>
    <nav aria-label="Utama">${link('#/', 'peta', 'Peta')}${link('#/jelajah', 'jelajah', 'Jelajah')}${link('#/dckpkp', 'dckpkp', 'DCKPKP')}</nav></div>`);
}
function footer(c) {
  const d = c.settings.dckpkp || {}, k = d.contact || {};
  render($('#footer'), html`<div class="wrap foot"><div><strong>JESIKA (Jelajah Gresik Asyik)</strong><p>${c.settings.site?.tagline}</p></div>
    <div><p>Panorama: dokumentasi drone. Profil dinas: <a href="${k.website || 'https://dckpkp.gresikkab.go.id/'}" target="_blank" rel="noopener">situs resmi DCKPKP Kabupaten Gresik</a>. Peta: OpenStreetMap dan Esri.</p>
    <p>Rating dan ulasan adalah pendapat pengunjung, bukan penilaian teknis atau kelayakan bangunan.</p><p><a href="admin/">Masuk pengelola</a></p></div></div>`);
}

async function go() {
  const my = ++seq, [path, qs] = location.hash.slice(1).split('?'), r = routes.find(([re]) => re.test(path || '/'));
  cleanup?.(); cleanup = null;
  document.querySelectorAll('dialog').forEach(d => d.close());
  document.body.classList.toggle('touring', /^\/(tur|dunia|dunia3d)(\/|$)/.test(path));
  header(r?.[2]);
  if (!r) return render(main, html`<div class="wrap page"><h1>Halaman tidak ditemukan</h1><p>Alamat ini tidak ada. Kembali dan pilih bangunan dari daftar.</p><a class="btn primary" href="#/">Ke halaman depan</a></div>`);
  if (!first) render(main, html`<div class="wrap page"><div class="skel h1"></div><div class="skel block"></div></div>`);
  try {
    const [c, page] = await Promise.all([catalog(), r[1]()]);
    if (my !== seq) return;
    if (first) footer(c);
    document.body.classList.toggle('offline', state.offline);
    const end = await page.default(main, c, (path || '/').match(r[0]).slice(1), new URLSearchParams(qs));
    if (my !== seq) return end?.();
    cleanup = end;
    if (!first) { scrollTo(0, 0); main.focus({ preventScroll: true }); }
    first = false;
  } catch (e) {
    console.error(e);
    if (my === seq) render(main, html`<div class="wrap page"><h1>Halaman gagal dimuat</h1><p>${e.message}</p><button class="btn primary">${icon('fa-rotate-right')} Muat ulang</button></div>`).querySelector('button').onclick = () => location.reload();
  }
}
addEventListener('hashchange', go);
go();
