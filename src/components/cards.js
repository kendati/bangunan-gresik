import { html, url, icon, on, toast } from '../lib/dom.js';
import { bookmarks, toggleBookmark } from '../lib/store.js';

export const count360 = b => b.scenes.filter(s => s.provider !== 'model_3d').length;
export const sample = b => b.is_sample && html`<span class="tag warn">DEMO</span>`;
export const thumb = (src, cls = '', eager) => html`<img class="${cls}" src="${url(src)}" width="960" height="600" alt="" ${eager ? '' : html`loading="lazy"`} decoding="async">`;
export const bookmarkBtn = b => { const s = bookmarks().includes(b.slug); return html`<button class="icon-btn bm" data-bm="${b.slug}" aria-pressed="${s}" aria-label="Simpan ${b.name}">${s ? icon('fa-bookmark') : html`<i class="fa-regular fa-bookmark" aria-hidden="true"></i>`}</button>`; };
export const card = b => html`<article class="card"><a href="#/bangunan/${b.slug}">${thumb(b.cover_url)}<div class="card-body"><h3>${b.name}</h3><p>${b.category?.name || 'Tanpa kategori'} ${sample(b)}</p>
  <p class="meta">${count360(b)} panorama${b.stats.rating_count ? html`, ${icon('fa-star')} ${(+b.stats.rating_avg).toLocaleString('id-ID')} (${b.stats.rating_count})` : ''}</p></div></a>${bookmarkBtn(b)}</article>`;
export function wireBookmarks(root, after) {
  on(root, 'click', '[data-bm]', (e, t) => {
    const s = toggleBookmark(t.dataset.bm);
    t.setAttribute('aria-pressed', s); t.firstElementChild.className = `fa-${s ? 'solid' : 'regular'} fa-bookmark`;
    toast(s ? 'Tersimpan di perangkat ini.' : 'Dihapus dari simpanan.'); after?.();
  });
}
