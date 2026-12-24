import { $, html, render, icon, url, stars, modal, on, toast } from '../lib/dom.js';
import { bookmarkBtn, wireBookmarks, thumb, sample, count360 } from '../components/cards.js';
import { ratingSection } from '../components/ratings.js';
import { photos, walkable, flyable } from '../world/spots.js';
import { state } from '../services/api.js';
import { eraName } from '../lib/timeline.js';

export async function share(title, link) {
  const u = new URL(link, location.href).href;
  if (navigator.share && matchMedia('(pointer: coarse)').matches) return navigator.share({ title, url: u }).catch(() => {});
  try { await navigator.clipboard.writeText(u); toast('Link disalin.'); } catch { modal(html`<h2>Salin link</h2><label class="field">Alamat<input readonly value="${u}"></label>`); }
}
export default async function building(el, c, [slug]) {
  const b = c.bySlug(slug);
  if (!b) { render(el, html`<div class="wrap page"><h1>Lokasi tidak ditemukan</h1><p>Lokasi ini mungkin sudah diarsipkan atau alamatnya berubah.</p><a class="btn primary" href="#/jelajah">Lihat semua lokasi</a></div>`); return; }
  const near = c.buildings.filter(x => x !== b && x.latitude != null && b.latitude != null).map(x => [x, Math.hypot(x.latitude - b.latitude, x.longitude - b.longitude)]).sort((x, y) => x[1] - y[1]).slice(0, 3).map(x => x[0]);
  const na = html`<span class="na">Data belum tersedia</span>`, model = b.scenes.find(s => s.provider === 'model_3d'), pano = b.scenes.filter(s => s.provider !== 'model_3d');
  document.title = `${b.name} | JESIKA`;
  render(el, html`<article class="detail"><div class="cover">${thumb(b.cover_url, '', true)}<div class="wrap"><nav class="crumbs" aria-label="Remah roti"><a href="#/jelajah">Jelajah</a><span>/</span><span>${b.name}</span></nav><h1>${b.name} ${sample(b)}</h1>
      <p>${b.category?.name}${b.stats.rating_count ? html` ${stars(b.stats.rating_avg)}` : ''}</p>
      <div class="row">${pano.length ? html`<a class="btn primary big" href="#/tur/${b.slug}">Mulai virtual tour</a>` : ''}<a class="btn glass big" id="walk" hidden href="#/dunia/${b.slug}">${icon('fa-person-walking')} Jalan di sini</a>${model ? html`<a class="btn glass big" href="#/tur/${b.slug}/${model.slug}">Buka model 3D</a>` : ''}${bookmarkBtn(b)}<button class="icon-btn" data-share aria-label="Bagikan">${icon('fa-share-nodes')}</button></div></div></div>
    <div class="wrap cols"><div><p class="lead">${b.description || 'Deskripsi belum tersedia.'}</p>${b.is_sample ? html`<p class="alert">Halaman contoh. Panoramanya gambar sampel, bukan foto lokasi sebenarnya.</p>` : ''}
      <h2>Panorama</h2>${b.scenes.length ? html`<div class="scenes">${b.scenes.map(s => html`<a href="#/tur/${b.slug}/${s.slug}">${s.thumbnail_url ? thumb(s.thumbnail_url) : html`<div class="noimg">${icon(s.provider === 'model_3d' ? 'fa-cube' : 'fa-street-view')}</div>`}<strong>${s.title}</strong><span>${s.description}</span>${s.times.length > 1 ? html`<span class="eras">${icon('fa-clock-rotate-left')} Ada foto lama: ${s.times.slice(0, -1).map(eraName).join(', ')}</span>` : ''}</a>`)}</div>` : html`<p class="empty">Belum ada panorama untuk lokasi ini.</p>`}
      ${b.gallery.length ? html`<h2>Galeri</h2><div class="gallery">${b.gallery.map((g, i) => html`<button data-g="${i}">${thumb(g.url)}<span class="sr">${g.caption || 'Perbesar foto'}</span></button>`)}</div>` : ''}</div>
      <aside><dl class="facts"><dt>Alamat</dt><dd>${b.address || na}</dd><dt>Koordinat</dt><dd>${b.latitude == null ? na : html`<a href="#/peta?b=${b.slug}">${b.latitude.toFixed(6)}, ${b.longitude.toFixed(6)}</a><small>${b.coord_verified ? b.coord_source || 'Terverifikasi' : 'Perkiraan, belum diverifikasi'}</small>`}</dd>
        <dt>Tahun pembangunan</dt><dd>${b.year_built || na}</dd>${b.facts.length ? b.facts.map(f => html`<dt>${f.label}</dt><dd>${f.value}</dd>`) : html`<dt>Informasi teknis</dt><dd>${na}</dd>`}<dt>Isi tur</dt><dd>${count360(b)} panorama${model ? ', 1 model 3D' : ''}</dd><dt>Kenangan warga</dt><dd>${b.stats.comment_count}</dd></dl></aside></div>
    <section class="wrap ratings" aria-labelledby="h-rate"></section>
    ${near.length ? html`<section class="wrap near"><h2>Lokasi terdekat</h2><div class="recent-row">${near.map(x => html`<a href="#/bangunan/${x.slug}">${thumb(x.cover_url)}<span><strong>${x.name}</strong>${x.category?.name}</span></a>`)}</div></section>` : ''}</article>`);
  wireBookmarks(el.firstElementChild);
  photos().then(f => { const w = $('#walk', el); if (w && b.scenes.some(s => walkable(s, f) || flyable(s))) w.hidden = false; });
  $('[data-share]', el).onclick = () => share(b.name, `#/bangunan/${b.slug}`);
  on(el.firstElementChild, 'click', '[data-g]', (e, t) => { const g = b.gallery[t.dataset.g]; modal(html`<img class="full" src="${url(g.url)}" alt="${g.caption}"><p>${g.caption}</p>`, { cls: 'wide' }); });
  if (state.offline) render($('.ratings', el), html`<p class="alert">Ulasan tidak dapat dimuat karena server sedang tidak terjangkau.</p>`); else await ratingSection($('.ratings', el), b);
}
