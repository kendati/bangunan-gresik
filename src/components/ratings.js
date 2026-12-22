import { $, html, render, stars, date, modal, busy, toast, on, icon } from '../lib/dom.js';
import { ratings, sendRating } from '../services/api.js';

export const honeypot = html`<label class="hp" aria-hidden="true">Website<input name="website" tabindex="-1" autocomplete="off"></label>`;
export async function ratingSection(el, b) {
  const t = b.stats, n = t.rating_count;
  let star = null, page = 0;
  render(el, html`<div class="head"><h2 id="h-rate">Ulasan pengunjung</h2><button class="btn primary" data-rate>Beri ulasan</button></div>
    <div class="rate-sum">${n ? html`<div class="big-n"><strong>${(+t.rating_avg).toLocaleString('id-ID', { minimumFractionDigits: 1, maximumFractionDigits: 1 })}</strong>${stars(t.rating_avg)}<span>${n} penilaian</span></div>
      <div class="dist">${[5, 4, 3, 2, 1].map(i => html`<button data-star="${i}" aria-pressed="false" aria-label="Tampilkan ulasan ${i} bintang, ${t.rating_dist[i - 1]} penilaian"><span>${i}</span><meter min="0" max="${n}" value="${t.rating_dist[i - 1]}"></meter><span>${t.rating_dist[i - 1]}</span></button>`)}</div>` : html`<p>Belum ada ulasan yang terbit. Jadilah yang pertama menilai kunjungan Anda.</p>`}</div>
    <p class="note">Rating menggambarkan pengalaman pengunjung, bukan penilaian teknis atau kelayakan bangunan.</p><div id="rlist"></div><div id="rpage" class="row"></div>`);
  async function list() {
    if (!n) return;
    const { rows, count } = await ratings(b.id, { star, page });
    render($('#rlist', el), rows.length ? rows.map(r => html`<article class="review">${stars(r.rating)}<h3>${r.review_title || 'Tanpa judul'}</h3>${r.review_content && html`<p>${r.review_content}</p>`}<footer>${r.nickname}, ${date(r.created_at)}</footer></article>`) : html`<p class="empty">Belum ada ulasan ${star} bintang.</p>`);
    const last = Math.ceil(count / 5) - 1;
    render($('#rpage', el), last > 0 ? html`<button class="btn small" data-p="-1" ${page ? '' : 'disabled'}>Lebih baru</button><span>Halaman ${page + 1} dari ${last + 1}</span><button class="btn small" data-p="1" ${page < last ? '' : 'disabled'}>Lebih lama</button>` : '');
  }
  const safe = () => list().catch(e => render($('#rlist', el), html`<p class="empty">${e.message}</p>`));
  on(el, 'click', '[data-star]', (e, x) => { star = star === +x.dataset.star ? null : +x.dataset.star; page = 0; el.querySelectorAll('[data-star]').forEach(y => y.setAttribute('aria-pressed', +y.dataset.star === star)); safe(); });
  on(el, 'click', '[data-p]', (e, x) => { page += +x.dataset.p; safe(); });
  on(el, 'click', '[data-rate]', () => {
    const d = modal(html`<h2>Ulas ${b.name}</h2><form><fieldset class="star-in"><legend>Penilaian</legend>${[5, 4, 3, 2, 1].map(i => html`<input type="radio" name="rating" id="st${i}" value="${i}" required><label for="st${i}"><span class="sr">${i} bintang</span>${icon('fa-star')}</label>`)}</fieldset>
      <label class="field">Nama tampilan<input name="nickname" required minlength="2" maxlength="40" autocomplete="nickname"></label><label class="field">Judul (opsional)<input name="title" maxlength="100"></label><label class="field">Ulasan (opsional)<textarea name="content" rows="4" maxlength="1500"></textarea></label>${honeypot}
      <p class="note">Ulasan diperiksa pengelola sebelum tampil. Nama tampilan terlihat oleh umum; jangan tulis nomor telepon atau alamat.</p><div class="row end"><button type="button" class="btn" data-close>Batal</button><button class="btn primary">Kirim ulasan</button></div></form>`);
    $('form', d).onsubmit = e => { e.preventDefault(); busy($('.primary', d), async () => { await sendRating({ ...Object.fromEntries(new FormData(e.target)), building: b.id }); d.close(); toast('Terima kasih. Ulasan menunggu pemeriksaan pengelola.'); }); };
  });
  await safe();
}
