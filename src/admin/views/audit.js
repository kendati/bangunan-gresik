import { $, html, render, on, busy } from '../../lib/dom.js';
import { db, run } from '../../services/api.js';
const N = 50, A = { insert: 'menambah', update: 'mengubah', delete: 'menghapus' }, T = { buildings: 'bangunan', scenes: 'scene', hotspots: 'hotspot', comments: 'kenangan', ratings: 'ulasan', categories: 'kategori', media_assets: 'media', site_settings: 'pengaturan', profiles: 'pengguna' };
export default async function (el, { title }) {
  let page = 0;
  render(el, html`<h1>${title}</h1><p>Setiap perubahan oleh admin atau editor tercatat otomatis oleh database.</p><div class="scroll"><table><thead><tr><th>Waktu</th><th>Akun</th><th>Tindakan</th><th>Data</th></tr></thead><tbody></tbody></table></div><div class="row" id="ap"></div>`);
  async function list() { const { rows, count } = await run(db.from('audit_logs').select('*', { count: 'exact' }).order('id', { ascending: false }).range(page * N, page * N + N - 1));
    render($('tbody', el), rows.length ? rows.map(r => html`<tr><td>${new Date(r.created_at).toLocaleString('id-ID', { dateStyle: 'medium', timeStyle: 'short' })}</td><td>${r.actor_email}</td><td>${A[r.action]} ${T[r.table_name] || r.table_name}</td><td>${r.summary}</td></tr>`) : html`<tr><td colspan="4" class="empty">Belum ada aktivitas. Perubahan pertama akan muncul di sini.</td></tr>`);
    render($('#ap', el), count > N ? html`<button class="btn small" data-p="-1" ${page ? '' : 'disabled'}>Lebih baru</button><button class="btn small" data-p="1" ${(page + 1) * N < count ? '' : 'disabled'}>Lebih lama</button>` : ''); }
  on(el, 'click', '[data-p]', (e, t) => { page += +t.dataset.p; busy(t, list); }); await list();
}
