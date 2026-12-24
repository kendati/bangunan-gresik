import { $, html, render, icon, url, on, busy, confirmBox, toast, slugify, modal } from '../../lib/dom.js';
import { all, save, remove, patch, STATUS, PROVIDER } from '../data.js';
import { formDialog } from '../form.js';
import { uploadPanorama } from '../media.js';
import { fieldsHtml, read, wire } from '../form.js';
import { db, run } from '../../services/api.js';
import { parseKuula } from '../../services/kuula.js';
import { openScene } from '../../viewer/index.js';
import { needPano } from '../../lib/libs.js';

const is = p => f => f.provider.value === p;
const fields = (bs, olds) => [{ k: 'building_id', label: 'Bangunan', type: 'select', req: 1, opts: bs.map(b => [b.id, b.name]) }, { k: 'provider', label: 'Sumber', type: 'select', opts: Object.entries(PROVIDER) }, { k: 'title', label: 'Judul', req: 1, max: 160 }, { k: 'slug', label: 'Alamat scene (slug)', req: 1, max: 80 }, { k: 'description', label: 'Deskripsi', type: 'textarea', text: 1, rows: 3 }, { k: 'status', label: 'Status', type: 'select', opts: [['draft', 'Draf'], ['published', 'Terbit'], ['archived', 'Arsip']] },
  { k: 'drone', type: 'html', show: is('local_pannellum'), html: html`<button type="button" class="btn primary" data-pano>Unggah panorama 360°</button><p class="note" data-say>Foto rasio 2:1, boleh langsung dari drone. Ukurannya dikecilkan otomatis, dan GPS dari foto DJI ikut terbaca.</p>` }, { k: 'panorama_url', label: 'Panorama HD', type: 'media', kind: 'panorama', req: 1, show: is('local_pannellum') }, { k: 'panorama_sd_url', label: 'Panorama ringan (opsional)', show: is('local_pannellum') },
  { k: 'kuula_url', label: 'Link Kuula', req: 1, show: is('kuula'), hint: 'Dari menu Share di Kuula. Contoh: https://kuula.co/share/collection/ID. Link profil tidak bisa dipakai.' }, { k: 'kprev', type: 'html', show: is('kuula'), html: html`<button type="button" class="btn small" data-kprev>Pratinjau Kuula</button>` },
  { k: 'model_url', label: 'Model GLB/GLTF', type: 'media', kind: 'model', req: 1, show: is('model_3d'), hint: 'GLB maksimal 50 MB. Untuk GLTF, isi URL https.' }, { k: 'thumbnail_url', label: 'Thumbnail', type: 'media', kind: 'photo' },
  { k: 'initial_pitch', label: 'Pitch awal', type: 'number', min: -90, max: 90, nul: false, def: 0, show: is('local_pannellum') }, { k: 'initial_yaw', label: 'Yaw awal', type: 'number', min: -180, max: 180, nul: false, def: 0, show: is('local_pannellum') }, { k: 'initial_hfov', label: 'Zoom awal (30 dekat, 120 lebar)', type: 'number', min: 30, max: 120, def: 100, show: is('local_pannellum') },
  { k: 'taken', label: 'Tanggal foto diambil', type: 'date', hint: 'Tampil di garis waktu. Terisi sendiri bila tersimpan di foto.' }, { k: 'past_of', label: 'Foto lama dari titik', type: 'select', opts: [['', 'Bukan, ini foto terkini'], ...olds], hint: 'Pilih titik foto terkininya. Foto ini lalu muncul di garis waktu titik itu, bukan sebagai titik sendiri.' },
  { k: 'audio', label: 'Musik latar khusus titik ini', type: 'media', kind: 'audio', hint: 'Kosongkan untuk memakai musik dari Pengaturan tur.' },
  { k: 'latitude', label: 'Latitude kamera', type: 'number', min: -90, max: 90 }, { k: 'longitude', label: 'Longitude kamera', type: 'number', min: -180, max: 180 }, { k: 'altitude_m', label: 'Tinggi kamera (m)', type: 'number' }, { k: 'heading', label: 'Arah kompas tengah foto (derajat)', type: 'number', min: -360, max: 360 }, { k: 'sort_order', label: 'Urutan', type: 'number', step: 1, nul: false, def: 0 }, { k: 'is_sample', label: 'Tandai sebagai DEMO', type: 'check' }];

const OWN = ['audio', 'taken', 'past_of']; // disimpan di kolom settings
const TUNE = [{ k: 'brightness', label: 'Kecerahan', type: 'range', min: 50, max: 150, def: 100, unit: '%' }, { k: 'contrast', label: 'Kontras', type: 'range', min: 50, max: 150, def: 100, unit: '%' }, { k: 'saturation', label: 'Kepekatan warna', type: 'range', min: 0, max: 200, def: 100, unit: '%' }];
const LEVEL = [{ k: 'level_roll', label: 'Luruskan miring kiri atau kanan', type: 'range', min: -20, max: 20, step: .5, def: 0, unit: '°' }, { k: 'level_pitch', label: 'Luruskan miring depan atau belakang', type: 'range', min: -20, max: 20, step: .5, def: 0, unit: '°' }];
/** Pratinjau, arah awal, dan koreksi foto. Berkas aslinya tidak diubah. */
async function preview(s, again) {
  const local = s.provider === 'local_pannellum', fs = s.provider === 'model_3d' ? [] : local ? [...TUNE, ...LEVEL] : TUNE;
  if (local) await needPano();
  const d = modal(html`<h2>${s.title}</h2><div class="stage" id="pv"></div>${local ? html`<div class="row"><button class="btn primary" data-set>Jadikan arah awal</button><button class="btn" data-grid aria-pressed="false">Garis bantu</button><a class="btn" href="${url(s.panorama_url)}" download target="_blank" rel="noopener">Unduh foto</a><span class="note">Putar dan zoom ke tampilan yang diinginkan, lalu tekan Jadikan arah awal.</span></div>` : ''}${fs.length ? html`<form class="tune"><h3>Koreksi foto</h3><div class="form-2">${fieldsHtml(fs, s.settings)}</div>${local ? html`<p class="note">Luruskan foto sebelum menaruh hotspot. Titik yang sudah ada tidak ikut bergeser.</p>` : ''}<div class="row"><button class="btn primary" data-save>Simpan koreksi</button><button type="button" class="btn" data-zero>Kembalikan ke asli</button></div></form>` : ''}`, { cls: 'wide', onClose: () => v?.destroy() });
  const v = openScene($('#pv', d), s, { onLoad() {}, onError: m => toast(m || 'Gagal dimuat.', true), hd: false });
  const b = $('[data-set]', d); if (b) b.onclick = () => busy(b, async () => { const w = v.view(); await patch('scenes', s.id, { initial_pitch: +w.pitch.toFixed(1), initial_yaw: +((w.yaw + 540) % 360 - 180).toFixed(1), initial_hfov: Math.round(w.hfov) }); d.close(); toast('Arah awal disimpan.'); again(); });
  const g = $('[data-grid]', d); if (g) g.onclick = () => g.setAttribute('aria-pressed', $('#pv', d).classList.toggle('grid'));
  const f = $('form', d); if (!f) return;
  wire(f, fs); f.addEventListener('input', () => v.adjust(read(f, fs)));
  $('[data-zero]', f).onclick = () => { fs.forEach(x => { const e = f.elements[x.k]; e.value = x.def; e.dispatchEvent(new Event('input', { bubbles: true })); }); };
  f.onsubmit = e => { e.preventDefault(); busy($('[data-save]', f), async () => { const x = { ...s.settings, ...read(f, fs) }; fs.forEach(y => { if (x[y.k] === y.def) delete x[y.k]; }); await patch('scenes', s.id, { settings: x }); d.close(); toast('Koreksi foto disimpan.'); again(); }); };
}
const inOrder = rows => [...rows].sort((a, b) => a.sort_order - b.sort_order);
/** Salinan scene beserta hotspotnya, sebagai draf. */
async function duplicate(s, rows) {
  const { id, created_at, updated_at, ...x } = s, used = rows.filter(r => r.building_id === s.building_id).map(r => r.slug);
  let n = 1, slug; do slug = `${s.slug.slice(0, 68)}-salinan${n > 1 ? '-' + n : ''}`; while (n++ && used.includes(slug));
  const copy = await save('scenes', { ...x, slug, title: `${s.title.slice(0, 145)} (salinan)`, status: 'draft', sort_order: s.sort_order + 1 });
  const hs = await run(db.from('hotspots').select('*').eq('scene_id', id));
  if (hs.length) await run(db.from('hotspots').insert(hs.map(({ id: _, created_at: a, updated_at: b, ...h }) => ({ ...h, scene_id: copy.id }))).select());
}
export default async function (el, { title, qs, again }) {
  const [bs, rows] = await Promise.all([all('buildings'), all('scenes')]);
  let bid = qs.get('b') || '', pv = '';
  const list = () => { const r = rows.filter(s => (!bid || s.building_id === bid) && (!pv || s.provider === pv)).sort((a, b) => bs.findIndex(x => x.id === a.building_id) - bs.findIndex(x => x.id === b.building_id) || a.sort_order - b.sort_order);
    render($('tbody', el), r.length ? r.map((s, i) => html`<tr><td>${s.thumbnail_url ? html`<img src="${url(s.thumbnail_url)}" loading="lazy" width="80" height="50" alt="">` : icon('fa-cube')}</td><td><strong>${s.title}</strong>${s.is_sample && html` <span class="tag warn">DEMO</span>`}${s.settings?.past_of ? html` <span class="tag">Foto lama</span>` : ''}<br><small>${bs.find(b => b.id === s.building_id)?.name}</small></td><td>${PROVIDER[s.provider]}</td><td><span class="tag ${STATUS[s.status][1]}">${STATUS[s.status][0]}</span></td><td class="acts">${bid && !pv ? html`<button class="icon-btn" data-mv="-1" data-i="${s.id}" aria-label="Naikkan ${s.title}" ${i ? '' : 'disabled'}>${icon('fa-arrow-up')}</button><button class="icon-btn" data-mv="1" data-i="${s.id}" aria-label="Turunkan ${s.title}" ${i < r.length - 1 ? '' : 'disabled'}>${icon('fa-arrow-down')}</button>` : ''}<button class="btn small" data-p="${s.id}">Pratinjau dan koreksi</button><a class="btn small" href="#/hotspot?s=${s.id}">Hotspot</a><button class="btn small" data-e="${s.id}">Edit</button><button class="btn small" data-dup="${s.id}">Duplikat</button><button class="icon-btn" data-d="${s.id}" aria-label="Hapus ${s.title}">${icon('fa-trash')}</button></td></tr>`) : html`<tr><td colspan="5" class="empty">Belum ada scene di sini. Tekan Tambah scene untuk mengunggah panorama pertama.</td></tr>`); };
  const edit = s => formDialog({ title: s ? 'Edit scene' : 'Tambah scene', wide: true, fields: fields(bs, rows.filter(x => x !== s && !x.settings?.past_of).map(x => [x.id, `${bs.find(b => b.id === x.building_id)?.name}: ${x.title}`])), value: s ? { ...s, ...Object.fromEntries(OWN.map(k => [k, s.settings?.[k]])) } : { building_id: bid || bs[0]?.id, status: 'draft', provider: 'local_pannellum', sort_order: rows.filter(x => x.building_id === bid).length },
    ready(f) { const E = f.elements; let own = !!s; E.slug.oninput = () => { own = true; }; E.title.addEventListener('input', () => { if (!own) E.slug.value = slugify(E.title.value); });
      $('[data-pano]', f).onclick = e => { const t = e.currentTarget, i = Object.assign(document.createElement('input'), { type: 'file', accept: 'image/*' }); i.onchange = () => i.files[0] && busy(t, async () => { const say = $('[data-say]', f); try { const r = await uploadPanorama(i.files[0], m => { say.textContent = m + '…'; }); for (const [k, v] of Object.entries(r)) if (v != null) E[k].value = v; else if (k === 'panorama_sd_url') E[k].value = ''; f.dispatchEvent(new Event('input')); say.textContent = r.latitude ? 'Selesai. Koordinat dan arah kamera terisi dari foto.' : 'Selesai. Foto ini tidak menyimpan GPS; isi koordinat bila perlu.'; } catch (x) { say.textContent = x.message; throw x; } }); i.click(); };
      $('[data-kprev]', f).onclick = () => { try { const { url: k } = parseKuula(E.kuula_url.value); let v; const d = modal(html`<h2>Pratinjau Kuula</h2><div class="stage" id="kv"></div>`, { cls: 'wide', onClose: () => v.destroy() }); v = openScene($('#kv', d), { provider: 'kuula', kuula_url: k, title: 'Pratinjau' }, { onLoad() {}, onError: m => toast(m, true) }); } catch (x) { toast(x.message, true); } }; },
    async onSave(v) { if (v.past_of && rows.find(x => x.id === v.past_of).building_id !== v.building_id) throw new Error('Titik foto terkininya harus di bangunan yang sama.');
      if (v.past_of && rows.some(x => x.settings?.past_of === s?.id && s)) throw new Error('Titik ini sudah punya foto lama. Pindahkan foto lamanya dulu.');
      v.settings = { ...s?.settings }; OWN.forEach(k => { if (v[k]) v.settings[k] = v[k]; else delete v.settings[k]; delete v[k]; }); v.slug = slugify(v.slug); if (v.provider === 'kuula') v.kuula_url = parseKuula(v.kuula_url).url; if (v.provider !== 'local_pannellum') ['initial_pitch', 'initial_yaw', 'initial_hfov'].forEach(k => delete v[k]); await save('scenes', v, s?.id); again(); } });
  render(el, html`<div class="vhead"><h1>${title}</h1><div class="row"><button class="btn" data-many>Unggah banyak panorama</button><button class="btn primary" data-new>Tambah scene</button></div></div><p class="note" id="many" role="status">Pilih satu bangunan untuk mengubah urutan titik.</p><div class="row filters"><label class="field">Bangunan<select data-b><option value="">Semua</option>${bs.map(b => html`<option value="${b.id}" ${b.id === bid ? 'selected' : ''}>${b.name}</option>`)}</select></label><label class="field">Sumber<select data-pv><option value="">Semua</option>${Object.entries(PROVIDER).map(([k, t]) => html`<option value="${k}">${t}</option>`)}</select></label></div>
    <div class="scroll"><table><thead><tr><th>Gambar</th><th>Scene</th><th>Sumber</th><th>Status</th><th><span class="sr">Tindakan</span></th></tr></thead><tbody></tbody></table></div>`);
  list();
  $('[data-b]', el).onchange = e => { bid = e.target.value; list(); }; $('[data-pv]', el).onchange = e => { pv = e.target.value; list(); };
  const by = t => rows.find(s => s.id === t);
  $('[data-new]', el).onclick = () => bs.length ? edit() : toast('Tambahkan bangunan dulu.', true); on(el, 'click', '[data-e]', (e, t) => edit(by(t.dataset.e))); on(el, 'click', '[data-p]', (e, t) => busy(t, () => preview(by(t.dataset.p), again)));
  on(el, 'click', '[data-dup]', (e, t) => busy(t, async () => { await duplicate(by(t.dataset.dup), rows); toast('Salinan dibuat sebagai draf.'); again(); }));
  on(el, 'click', '[data-mv]', (e, t) => busy(t, async () => {
    const r = inOrder(rows.filter(s => s.building_id === bid)), i = r.findIndex(s => s.id === t.dataset.i), j = i + +t.dataset.mv;
    [r[i], r[j]] = [r[j], r[i]];
    await Promise.all(r.map((s, n) => s.sort_order !== n && patch('scenes', s.id, { sort_order: n }).then(() => { s.sort_order = n; }))); list();
  }));
  // Tiap foto menjadi satu scene draf; foto yang gagal dilaporkan dan tidak menghentikan yang lain.
  $('[data-many]', el).onclick = e => {
    const t = e.currentTarget, b = bs.find(x => x.id === bid); if (!b) return toast('Pilih bangunannya dulu di daftar Bangunan.', true);
    const i = Object.assign(document.createElement('input'), { type: 'file', multiple: true, accept: 'image/*' });
    i.onchange = () => busy(t, async () => {
      const say = $('#many', el), bad = [], used = rows.filter(s => s.building_id === bid).map(s => s.slug); let n = used.length;
      for (const [k, file] of [...i.files].entries()) try {
        const { taken, ...r } = await uploadPanorama(file, m => { say.textContent = `Foto ${k + 1} dari ${i.files.length}: ${m.toLowerCase()}…`; }), title = file.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').trim().slice(0, 150).padEnd(2, '.'), base = slugify(title).slice(0, 72) || 'panorama';
        let slug = base, q = 2; while (used.includes(slug)) slug = `${base}-${q++}`; used.push(slug);
        await save('scenes', { building_id: b.id, provider: 'local_pannellum', title, slug, status: 'draft', sort_order: n++, ...r, settings: taken ? { taken } : {} });
      } catch (x) { console.error(x); bad.push(`${file.name}: ${x.message}`); }
      const ok = i.files.length - bad.length; if (ok) toast(`${ok} panorama ditambahkan sebagai draf.`);
      if (bad.length) modal(html`<h2>${bad.length} foto gagal</h2><ul>${bad.map(x => html`<li>${x}</li>`)}</ul>`, { onClose: again }); else again();
    }); i.click();
  };
  on(el, 'click', '[data-d]', async (e, t) => { const s = by(t.dataset.d); if (await confirmBox(`Hapus scene ${s.title}?`, 'Hotspot dan kenangan di scene ini, serta hotspot lain yang menuju ke sini, ikut terhapus dan tidak bisa dikembalikan.')) busy(t, async () => { await remove('scenes', s.id); toast('Scene dihapus.'); again(); }); });
  if (qs.get('new')) { history.replaceState(null, '', '#/scene'); setTimeout(() => edit()); }
}
