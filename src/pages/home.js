import { $, html, render, icon, norm, on } from '../lib/dom.js';
import { card, thumb, wireBookmarks, count360 } from '../components/cards.js';
import { buildingMap } from '../components/map.js';
import { bookmarks, history } from '../lib/store.js';

const SIZE = 12;
export default async function home(el, c) {
  const s = c.settings.site || {}, d = c.settings.dckpkp || {}, feat = c.buildings.filter(b => b.featured), hero = feat[0] || c.buildings[0];
  const start = s.hero_scene && c.bySlug(s.hero_scene.split('/')[0]) ? s.hero_scene : hero?.slug;
  const cats = c.categories.filter(k => k.kind === 'building' && c.buildings.some(b => b.category_id === k.id));
  const n = { scenes: c.scenes.filter(x => x.provider !== 'model_3d' && !x.is_sample).length, reviews: c.buildings.reduce((a, b) => a + b.stats.rating_count, 0), b: c.buildings.filter(b => !b.is_sample).length };
  const recent = history().map(p => { const [b, sc] = p.split('/'), B = c.bySlug(b); return B && { B, S: B.scenes.find(x => x.slug === sc) }; }).filter(x => x?.S).slice(0, 4);
  let q = '', cat = '', saved = false, shown = SIZE, map;

  const old = $('#hero', el), img = old && $('img', old);
  render(el, html`<section class="hero" id="hero"><img src="assets/images/hero.webp" srcset="assets/images/hero-sm.webp 1000w, assets/images/hero.webp 2000w" sizes="100vw" width="2000" height="1125" fetchpriority="high" alt="Bangunan berkubah Gresik Universal Science dilihat dari taman">
    <div class="hero-text wrap"><h1>${s.title || 'JESIKA'}</h1><p class="lead">${s.subtitle}</p><p class="lead">${s.tagline}</p><p>${s.description}</p>
      <div class="row"><a class="btn primary big" href="#/tur/${start}">Mulai menjelajah</a><a class="btn glass big" href="#/peta">Lihat peta</a></div></div></section>

    ${feat.length ? html`<section class="wrap featured" aria-labelledby="h-feat"><h2 id="h-feat">Mulai dari sini</h2><div class="feat-grid">${feat.slice(0, 4).map((b, i) => html`<a class="feat f${i}" href="#/bangunan/${b.slug}">${thumb(b.cover_url)}<div><h3>${b.name}</h3><p>${count360(b)} panorama</p></div></a>`)}</div></section>` : ''}
    ${recent.length ? html`<section class="wrap recent" aria-labelledby="h-rec"><h2 id="h-rec">Lanjutkan kunjungan</h2><div class="recent-row">${recent.map(({ B, S }) => html`<a href="#/tur/${B.slug}/${S.slug}">${thumb(S.thumbnail_url)}<span><strong>${S.title}</strong>${B.name}</span></a>`)}</div></section>` : ''}

    <section class="wrap catalog" id="daftar" aria-labelledby="h-list"><div class="head"><div><h2 id="h-list">Semua lokasi</h2><p>${n.b} lokasi, ${n.scenes} panorama${n.reviews ? html`, ${n.reviews} ulasan warga` : ''}.</p></div>
      <label class="search"><span class="sr">Cari bangunan</span>${icon('fa-magnifying-glass')}<input type="search" id="q" placeholder="Cari nama, kategori, atau alamat"></label></div>
      <div class="chips" role="group" aria-label="Kategori"><button class="chip" data-cat="" aria-pressed="true">Semua</button>${cats.map(k => html`<button class="chip" data-cat="${k.id}" aria-pressed="false">${k.name}</button>`)}<button class="chip" data-saved aria-pressed="false">Tersimpan</button></div>
      <div id="list" class="grid" aria-live="polite"></div><div id="more" class="center"></div></section>

    <section class="band"><div class="wrap map-band"><div><h2>Temukan di peta</h2><p>Titik diambil dari GPS drone saat pemotretan. Pilih penanda untuk membuka virtual tour.</p><div class="row"><button class="btn" id="loc">${icon('fa-location-crosshairs')} Lokasi saya</button><a class="btn" href="#/peta">Buka peta penuh</a></div></div><div id="map" class="map" aria-label="Peta lokasi"></div></div></section>

    <section class="wrap agency"><img src="${d.logo}" width="640" height="437" loading="lazy" alt="Logo DCKPKP Kabupaten Gresik"><div><h2>Siapa yang merawat ruang-ruang ini?</h2><p>${d.profile}</p><a class="btn" href="#/dckpkp">Kenali DCKPKP Gresik</a></div></section>`);
  if (img?.complete) $('#hero', el).replaceChild(img, $('#hero img', el));

  function list() {
    const words = norm(q).split(/\s+/).filter(Boolean), bm = bookmarks();
    const r = c.buildings.filter(b => (!cat || b.category_id === cat) && (!saved || bm.includes(b.slug)) && words.every(w => norm([b.name, b.category?.name, b.address, b.description, ...b.scenes.map(x => x.title)].join(' ')).includes(w)));
    render($('#list', el), r.length ? r.slice(0, shown).map(card) : html`<div class="empty"><h3>${saved && !bm.length ? 'Belum ada yang disimpan' : 'Tidak ada lokasi yang cocok'}</h3><p>${saved && !bm.length ? 'Tekan ikon penanda buku pada kartu untuk menyimpannya di perangkat ini.' : 'Coba kata lain atau hapus filter.'}</p><button class="btn" data-clear>Tampilkan semua</button></div>`);
    render($('#more', el), r.length > shown ? html`<button class="btn" data-more>Tampilkan lebih banyak</button>` : '');
    map?.show(r);
  }
  const press = () => el.querySelectorAll('.chip').forEach(b => b.setAttribute('aria-pressed', 'saved' in b.dataset ? saved : b.dataset.cat === cat));
  $('#q', el).oninput = e => { q = e.target.value; shown = SIZE; list(); };
  const box = $('.catalog', el);
  on(box, 'click', '.chip', (e, t) => { if ('saved' in t.dataset) saved = !saved; else cat = t.dataset.cat; shown = SIZE; press(); list(); });
  on(box, 'click', '[data-more]', () => { shown += SIZE; list(); });
  on(box, 'click', '[data-clear]', () => { q = $('#q', el).value = ''; cat = ''; saved = false; press(); list(); });
  wireBookmarks(box, () => saved && list());
  list();
  $('#loc', el).onclick = () => map?.locate();
  let gone = false;
  const io = new IntersectionObserver(async ([e]) => { if (!e.isIntersecting) return; io.disconnect(); const m = await buildingMap($('#map', el), c.buildings); if (gone) m.destroy(); else map = m; }, { rootMargin: '300px' });
  io.observe($('#map', el));
  document.title = 'JESIKA (Jelajah Gresik Asyik): panorama 360° Kabupaten Gresik';
  return () => { gone = true; io.disconnect(); map?.destroy(); };
}
