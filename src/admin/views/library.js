import { $, html, render, icon, on, busy, confirmBox, toast, bytes, date } from '../../lib/dom.js';
import { db, run } from '../../services/api.js';
import { remove } from '../data.js';
import { KIND, accept, upload, preview } from '../media.js';
const N = 24;
export default async function (el, { title }) {
  let kind = '', page = 0, rows = [];
  render(el, html`<div class="vhead"><h1>${title}</h1><div class="row"><label class="field">Jenis unggahan<select id="uk">${Object.entries(KIND).map(([k, x]) => html`<option value="${k}">${x[0]}</option>`)}</select></label><button class="btn primary" data-up>Unggah berkas</button></div></div><p class="note">Maksimal 50 MB per berkas. Foto dan panorama dikecilkan otomatis sebelum diunggah.</p><div class="chips"><button class="chip" data-k="">Semua</button>${Object.entries(KIND).map(([k, x]) => html`<button class="chip" data-k="${k}">${x[0]}</button>`)}</div><div class="media-grid big" id="mg"></div><div class="row" id="mp"></div>`);
  async function list() {
    el.querySelectorAll('[data-k]').forEach(b => b.setAttribute('aria-pressed', b.dataset.k === kind));
    let q = db.from('media_assets').select('*', { count: 'exact' }); if (kind) q = q.eq('kind', kind);
    const r = await run(q.order('created_at', { ascending: false }).range(page * N, page * N + N - 1)); rows = r.rows;
    const use = rows.length ? Object.fromEntries((await run(db.from('media_usage').select('*').in('media_id', rows.map(m => m.id)))).map(u => [u.media_id, +u.used])) : {};
    rows.forEach(m => { m.used = use[m.id] || 0; });
    render($('#mg', el), rows.length ? rows.map(m => html`<figure>${preview(m)}<figcaption><strong>${m.title}</strong><span>${KIND[m.kind][0]}, ${bytes(m.size_bytes)}, ${date(m.created_at)}</span><span>${m.used ? `Dipakai di ${m.used} tempat` : 'Tidak dipakai'}</span></figcaption><div class="row"><a class="btn small" href="${m.url}" target="_blank" rel="noopener">Buka</a><button class="btn small" data-c="${m.url}">Salin URL</button><button class="icon-btn" data-d="${m.id}" aria-label="Hapus ${m.title}">${icon('fa-trash')}</button></div></figure>`) : html`<p class="empty">Belum ada berkas. Pilih jenis unggahan lalu tekan Unggah berkas. Panorama bawaan tersimpan bersama situs, jadi tidak tampil di sini.</p>`);
    render($('#mp', el), r.count > N ? html`<button class="btn small" data-p="-1" ${page ? '' : 'disabled'}>Sebelumnya</button><button class="btn small" data-p="1" ${(page + 1) * N < r.count ? '' : 'disabled'}>Berikutnya</button>` : '');
  }
  on(el, 'click', '[data-k]', (e, t) => { kind = t.dataset.k; page = 0; busy(t, list); }); on(el, 'click', '[data-p]', (e, t) => { page += +t.dataset.p; busy(t, list); });
  $('[data-up]', el).onclick = e => { const t = e.currentTarget, k = $('#uk', el).value, i = Object.assign(document.createElement('input'), { type: 'file', multiple: true, accept: accept(k) }); i.onchange = () => busy(t, async () => { for (const f of i.files) await upload(f, k); toast(`${i.files.length} berkas terunggah.`); await list(); }); i.click(); };
  on(el, 'click', '[data-c]', async (e, t) => { await navigator.clipboard.writeText(t.dataset.c); toast('URL disalin.'); });
  on(el, 'click', '[data-d]', async (e, t) => { const m = rows.find(x => x.id === t.dataset.d); if (await confirmBox(`Hapus ${m.title}?`, m.used ? `Berkas ini masih dipakai di ${m.used} tempat. Bila dihapus, gambar di sana akan rusak.` : 'Berkas hilang permanen.')) busy(t, async () => { const { error } = await db.storage.from('media').remove([m.path]); if (error) throw new Error('Berkas gagal dihapus.'); await remove('media_assets', m.id); toast('Berkas dihapus.'); await list(); }); });
  await list();
}
