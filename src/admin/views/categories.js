import { $, html, render, icon, on, busy, confirmBox, toast } from '../../lib/dom.js';
import { all, save, remove } from '../data.js';
import { formDialog } from '../form.js';
const I = ['landmark', 'futbol', 'graduation-cap', 'mosque', 'road', 'house-chimney', 'monument', 'hospital', 'building', 'tree', 'bridge-water', 'faucet-drip', 'store', 'bus', 'heart', 'book-open', 'star', 'circle-info', 'user', 'camera'].map(x => ['fa-' + x, x.replace(/-/g, ' ')]);
export default async function (el, { title, again }) {
  const rows = await all('categories');
  const edit = (c, kind) => formDialog({ title: c ? 'Edit kategori' : 'Tambah kategori', value: c || { kind, sort_order: rows.length }, fields: [{ k: 'name', label: 'Nama', req: 1, max: 80 }, { k: 'icon', label: 'Ikon', type: 'select', opts: I }, { k: 'sort_order', label: 'Urutan', type: 'number', step: 1, nul: false }], onSave: async v => { await save('categories', c ? v : { ...v, kind }, c?.id); again(); } });
  render(el, html`<h1>${title}</h1>${[['building', 'Kategori bangunan'], ['comment', 'Kategori kenangan']].map(([k, t]) => html`<div class="vhead"><h2>${t}</h2><button class="btn small" data-n="${k}">Tambah</button></div><ul class="rows">${rows.filter(c => c.kind === k).map(c => html`<li>${icon(c.icon)}<span>${c.name}</span><button class="btn small" data-e="${c.id}">Edit</button><button class="icon-btn" data-d="${c.id}" aria-label="Hapus ${c.name}">${icon('fa-trash')}</button></li>`)}</ul>`)}`);
  on(el, 'click', '[data-n]', (e, t) => edit(null, t.dataset.n)); on(el, 'click', '[data-e]', (e, t) => edit(rows.find(c => c.id === t.dataset.e)));
  on(el, 'click', '[data-d]', async (e, t) => { if (await confirmBox('Hapus kategori ini?', 'Data yang memakainya tetap ada, tetapi menjadi tanpa kategori.')) busy(t, async () => { await remove('categories', t.dataset.d); toast('Kategori dihapus.'); again(); }); });
}
