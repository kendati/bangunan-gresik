/* global L */
import { $, html, render, icon, url, on, busy, confirmBox, toast, slugify, norm } from '../../lib/dom.js';
import { all, save, remove, patch, STATUS } from '../data.js';
import { formDialog } from '../form.js';
import { needMap } from '../../lib/libs.js';
import { layers, pin } from '../../components/map.js';

export async function coordPicker(box, form, d) {
  await needMap();
  const la = form.elements.latitude, ln = form.elements.longitude, has = la.value && ln.value, m = L.map(box).setView(has ? [la.value, ln.value] : [-7.16, 112.6], has ? 17 : 11), { osm, sat } = layers();
  sat.addTo(m); L.control.layers({ Satelit: sat, Peta: osm }).addTo(m);
  let mk;
  const set = (ll, fill = true) => { if (!mk) { mk = L.marker(ll, { draggable: true, icon: pin('fa-location-dot') }).addTo(m); mk.on('dragend', () => set(mk.getLatLng())); } mk.setLatLng(ll); if (fill) { la.value = ll.lat.toFixed(7); ln.value = ll.lng.toFixed(7); la.dispatchEvent(new Event('input', { bubbles: true })); } };
  if (has) set(L.latLng(+la.value, +ln.value), false);
  m.on('click', e => set(e.latlng));
  const typed = () => { if (la.value && ln.value && Math.abs(la.value) <= 90 && Math.abs(ln.value) <= 180) { const ll = L.latLng(+la.value, +ln.value); set(ll, false); m.panTo(ll); } };
  la.onchange = ln.onchange = typed; d.addEventListener('close', () => m.remove()); setTimeout(() => m.invalidateSize(), 50);
}
const fields = cats => [{ k: 'name', label: 'Nama bangunan', req: 1, max: 160 }, { k: 'slug', label: 'Alamat halaman (slug)', req: 1, max: 80, hint: 'Huruf kecil, angka, dan tanda hubung.' }, { k: 'category_id', label: 'Kategori', type: 'select', opts: [['', 'Tanpa kategori'], ...cats.filter(c => c.kind === 'building').map(c => [c.id, c.name])] },
  { k: 'status', label: 'Status', type: 'select', opts: [['draft', 'Draf'], ['published', 'Terbit'], ['archived', 'Arsip']] }, { k: 'description', label: 'Deskripsi', type: 'textarea', text: 1 }, { k: 'address', label: 'Alamat' },
  { k: 'latitude', label: 'Latitude', type: 'number', min: -90, max: 90 }, { k: 'longitude', label: 'Longitude', type: 'number', min: -180, max: 180 }, { k: 'pick', type: 'html', html: html`<p class="note">Klik peta atau geser penanda untuk mengisi koordinat.</p><div class="pick-map"></div>` },
  { k: 'coord_source', label: 'Sumber koordinat', hint: 'Misalnya: GPS drone, GPS lapangan.' }, { k: 'coord_verified', label: 'Koordinat sudah diverifikasi', type: 'check' }, { k: 'cover_url', label: 'Foto sampul', type: 'media', kind: 'photo' },
  { k: 'year_built', label: 'Tahun pembangunan', type: 'number', step: 1, min: 1000, max: 2100, hint: 'Kosongkan bila belum ada sumbernya.' }, { k: 'facts', label: 'Informasi teknis', type: 'table', cols: ['label', 'value'], hint: 'Satu per baris: Luas bangunan | 1.200 m²' }, { k: 'gallery', label: 'Galeri', type: 'table', cols: ['url', 'caption'], hint: 'Satu per baris: URL foto | keterangan' },
  { k: 'galup', type: 'html', html: html`<button type="button" class="btn small" data-gal>Unggah ke galeri</button>` }, { k: 'sort_order', label: 'Urutan tampil', type: 'number', step: 1, nul: false }, { k: 'featured', label: 'Tampilkan di bagian unggulan', type: 'check' }, { k: 'is_sample', label: 'Tandai sebagai DEMO', type: 'check' }];

export default async function (el, { title, qs, again }) {
  const [rows, cats, scenes] = await Promise.all([all('buildings'), all('categories'), all('scenes')]);
  let q = '', st = '';
  const list = () => {
    const r = rows.filter(b => (!st || b.status === st) && norm(b.name + b.address).includes(norm(q)));
    render($('tbody', el), r.length ? r.map(b => html`<tr><td><img src="${url(b.cover_url || 'assets/logo/logo.svg')}" width="80" height="50" alt=""></td><td><strong>${b.name}</strong>${b.is_sample && html` <span class="tag warn">DEMO</span>`}<br><small>${cats.find(c => c.id === b.category_id)?.name || 'Tanpa kategori'}</small></td><td><span class="tag ${STATUS[b.status][1]}">${STATUS[b.status][0]}</span></td><td><a href="#/scene?b=${b.id}">${scenes.filter(s => s.building_id === b.id).length} scene</a></td>
      <td class="acts"><button class="btn small" data-e="${b.id}">Edit</button>${b.status !== 'archived' ? html`<button class="btn small" data-ar="${b.id}">Arsipkan</button>` : ''}<button class="icon-btn" data-d="${b.id}" aria-label="Hapus ${b.name}">${icon('fa-trash')}</button></td></tr>`) : html`<tr><td colspan="5" class="empty">Tidak ada bangunan yang cocok.</td></tr>`);
  };
  const edit = b => formDialog({ title: b ? 'Edit bangunan' : 'Tambah bangunan', wide: true, fields: fields(cats), value: b || { status: 'draft', sort_order: rows.length },
    ready(f, d) { coordPicker($('.pick-map', f), f, d).catch(e => toast(e.message, true)); const n = f.elements.name, s = f.elements.slug; let own = !!b; s.oninput = () => { own = true; }; n.addEventListener('input', () => { if (!own) s.value = slugify(n.value); });
      $('[data-gal]', f).onclick = e => { const t = e.currentTarget, i = Object.assign(document.createElement('input'), { type: 'file', multiple: true, accept: 'image/*' }); i.onchange = () => busy(t, async () => { const { upload } = await import('../media.js'); for (const x of i.files) { const u = await upload(x, 'photo'); f.elements.gallery.value += (f.elements.gallery.value ? '\n' : '') + u + ' | '; } toast('Foto ditambahkan. Isi keterangannya.'); }); i.click(); }; },
    async onSave(v) { v.slug = slugify(v.slug); await save('buildings', v, b?.id); again(); } });
  render(el, html`<div class="vhead"><h1>${title}</h1><button class="btn primary" data-new>Tambah bangunan</button></div><div class="row filters"><label class="search"><span class="sr">Cari</span>${icon('fa-magnifying-glass')}<input type="search" placeholder="Cari bangunan"></label><label class="field">Status<select><option value="">Semua</option><option value="published">Terbit</option><option value="draft">Draf</option><option value="archived">Arsip</option></select></label></div>
    <div class="scroll"><table><thead><tr><th>Sampul</th><th>Bangunan</th><th>Status</th><th>Isi</th><th><span class="sr">Tindakan</span></th></tr></thead><tbody></tbody></table></div>`);
  list();
  $('input[type=search]', el).oninput = e => { q = e.target.value; list(); }; $('.filters select', el).onchange = e => { st = e.target.value; list(); };
  const by = t => rows.find(b => b.id === t);
  $('[data-new]', el).onclick = () => edit(); on(el, 'click', '[data-e]', (e, t) => edit(by(t.dataset.e)));
  on(el, 'click', '[data-ar]', (e, t) => busy(t, async () => { await patch('buildings', t.dataset.ar, { status: 'archived' }); toast('Diarsipkan. Halaman ini tidak lagi terlihat publik.'); again(); }));
  on(el, 'click', '[data-d]', async (e, t) => { const b = by(t.dataset.d); if (await confirmBox(`Hapus ${b.name}?`, 'Semua scene, hotspot, kenangan, dan ulasannya ikut terhapus dan tidak bisa dikembalikan. Pilih Arsipkan bila hanya ingin menyembunyikannya.')) busy(t, async () => { await remove('buildings', b.id); toast('Bangunan dihapus.'); again(); }); });
  if (qs.get('new')) { history.replaceState(null, '', '#/bangunan'); setTimeout(() => edit()); }
}
