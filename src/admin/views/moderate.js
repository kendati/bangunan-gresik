import { $, html, render, icon, on, busy, confirmBox, toast, date } from '../../lib/dom.js';
import { db, run } from '../../services/api.js';
import { patch, remove, STATUS } from '../data.js';
const N = 20;
/** Antrean moderasi bersama untuk kenangan dan ulasan. */
export async function moderate(el, { table, title, qs, body, extra = [], after }) {
  let st = qs.get('f') || 'pending', page = 0;
  render(el, html`<h1>${title}</h1><div class="chips" role="group" aria-label="Status">${[['pending', 'Menunggu'], ['approved', 'Disetujui'], ['rejected', 'Ditolak'], ...extra].map(([k, t]) => html`<button class="chip" data-st="${k}">${t}</button>`)}</div><div id="ml"></div><div class="row" id="mp"></div>`);
  async function list() {
    el.querySelectorAll('[data-st]').forEach(b => b.setAttribute('aria-pressed', b.dataset.st === st));
    let q = db.from(table).select('*', { count: 'exact' }); q = st === 'reported' ? q.gt('report_count', 0) : q.eq('moderation_status', st);
    const { rows, count } = await run(q.order('created_at', { ascending: false }).range(page * N, page * N + N - 1));
    if (!rows.length && page) { page--; return list(); }
    render($('#ml', el), rows.length ? rows.map(r => html`<article class="mod" data-id="${r.id}"><div>${body(r)}<p class="meta">${r.nickname}, ${date(r.created_at)} <span class="tag ${STATUS[r.moderation_status][1]}">${STATUS[r.moderation_status][0]}</span>${r.report_count ? html` <span class="tag bad">${r.report_count} laporan</span>` : ''}</p></div><div class="row">${r.moderation_status !== 'approved' ? html`<button class="btn primary small" data-m="approved">Setujui</button>` : ''}${r.moderation_status !== 'rejected' ? html`<button class="btn small" data-m="rejected">${r.moderation_status === 'approved' ? 'Sembunyikan' : 'Tolak'}</button>` : ''}${r.report_count ? html`<button class="btn small" data-clear>Abaikan laporan</button>` : ''}<button class="icon-btn" data-del aria-label="Hapus permanen">${icon('fa-trash')}</button></div></article>`)
      : html`<p class="empty">${st === 'pending' ? 'Tidak ada kiriman yang menunggu. Semua sudah diperiksa.' : 'Tidak ada kiriman dengan status ini.'}</p>`);
    render($('#mp', el), count > N ? html`<button class="btn small" data-p="-1" ${page ? '' : 'disabled'}>Lebih baru</button><span>${page * N + 1} sampai ${page * N + rows.length} dari ${count}</span><button class="btn small" data-p="1" ${(page + 1) * N < count ? '' : 'disabled'}>Lebih lama</button>` : '');
    after?.(rows, el);
    list.rows = rows;
  }
  const id = t => t.closest('.mod').dataset.id;
  on(el, 'click', '[data-st]', (e, t) => { st = t.dataset.st; page = 0; busy(t, list); }); on(el, 'click', '[data-p]', (e, t) => { page += +t.dataset.p; busy(t, list); });
  on(el, 'click', '[data-m]', (e, t) => busy(t, async () => { await patch(table, id(t), { moderation_status: t.dataset.m }); toast(t.dataset.m === 'approved' ? 'Disetujui dan tampil di situs.' : 'Tidak ditampilkan di situs.'); await list(); }));
  on(el, 'click', '[data-clear]', (e, t) => busy(t, async () => { await patch(table, id(t), { report_count: 0 }); await list(); }));
  on(el, 'click', '[data-del]', async (e, t) => { const r = list.rows.find(x => x.id === id(t)); if (await confirmBox('Hapus kiriman ini?', 'Kiriman hilang permanen. Pilih Tolak bila hanya ingin menyembunyikannya.')) busy(t, async () => { await remove(table, r.id); if (r.photo_path) await db.storage.from('comment-photos').remove([r.photo_path]); toast('Kiriman dihapus.'); await list(); }); });
  await list();
}
