import { $, html, render, icon, url, on, busy, confirmBox, toast, modal } from '../../lib/dom.js';
import { all, save, remove, patch, PROVIDER } from '../data.js';
import { db, run } from '../../services/api.js';
import { fieldsHtml, formDialog, read, wire } from '../form.js';
import { openScene } from '../../viewer/index.js';
import { HOTSPOT, MODE, ANIM, LABEL } from '../../viewer/types.js';
import { videoEmbed } from '../../lib/video.js';
import { needPano } from '../../lib/libs.js';
import { parseKuula, kuulaEmbed } from '../../services/kuula.js';

const ICONS = [['', 'Sesuai jenis'], ['fa-info', 'Informasi'], ['fa-location-arrow', 'Panah'], ['fa-door-open', 'Pintu'], ['fa-stairs', 'Tangga'], ['fa-helicopter', 'Udara'], ['fa-image', 'Foto'], ['fa-play', 'Putar'], ['fa-volume-high', 'Suara'], ['fa-link', 'Tautan'], ['fa-cube', 'Kubus 3D'], ['fa-heart', 'Hati'], ['fa-star', 'Bintang'], ['fa-landmark', 'Gedung'], ['fa-monument', 'Monumen'], ['fa-mosque', 'Masjid'], ['fa-futbol', 'Bola'], ['fa-tree', 'Pohon'], ['fa-square-parking', 'Parkir'], ['fa-wheelchair', 'Akses disabilitas'], ['fa-file-lines', 'Dokumen']];
const T = (...a) => f => a.includes(f.type.value), N = (...a) => f => !a.includes(f.type.value);
const wrap = a => ((a + 540) % 360 + 360) % 360 - 180, FREE = ['text', 'sticker'];
/** Isi kolom `style`. Nilai bawaan tidak disimpan. */
const LOOK = [{ k: 'size', label: 'Ukuran', type: 'range', min: 20, max: 600, step: 5, def: 100, unit: '%' }, { k: 'opacity', label: 'Kepekatan (0 = tak terlihat, tetap bisa ditekan)', type: 'range', min: 0, max: 100, step: 5, def: 100, unit: '%' }, { k: 'rotate', label: 'Putar', type: 'range', min: -180, max: 180, step: 5, def: 0, unit: '°' },
  { k: 'mode', label: 'Posisi', type: 'select', opts: MODE }, { k: 'anim', label: 'Animasi', type: 'select', opts: ANIM }, { k: 'color', label: 'Warna penanda', type: 'color', show: N(...FREE) }, { k: 'image', label: 'Ikon sendiri', type: 'media', kinds: ['logo', 'photo'], show: N(...FREE), hint: 'PNG transparan paling rapi.' },
  { k: 'label', label: 'Label', type: 'select', opts: LABEL, show: N(...FREE) }, { k: 'lsize', label: 'Ukuran teks', type: 'range', min: 50, max: 400, step: 10, def: 100, unit: '%', show: N('sticker') }, { k: 'lcolor', label: 'Warna teks', type: 'color', base: '#ffffff', show: N('sticker') }, { k: 'lbg', label: 'Latar teks', type: 'color', base: '#0a1a38', show: N('sticker') },
  { k: 'zoom', label: 'Ikut membesar saat foto diperbesar', type: 'check', show: f => f.mode.value === 'layar' }, { k: 'auto', label: 'Buka otomatis saat titik ini dimuat', type: 'check', show: N('scene', 'link', ...FREE) }, { k: 'all', label: 'Tampilkan di semua foto lokasi ini', type: 'check' }, { k: 'nowalk', label: 'Abaikan pengaturan Pertahankan arah', type: 'check', show: T('scene') }];
const styleOf = (x, old = {}) => { const o = { ...old }; for (const f of LOOK) { if (!(f.k in x)) continue; const v = x[f.k]; if (v == null || v === false || v === '' || v === f.def || f.k === 'mode' && v === 'layar') delete o[f.k]; else o[f.k] = v; } return o; };
/** Gaya yang disalin ke hotspot lain: tampilan saja, bukan perilaku. */
const COSMETIC = ['size', 'opacity', 'rotate', 'mode', 'anim', 'color', 'image', 'label', 'lsize', 'lcolor', 'lbg', 'zoom'];
const CLIP = 'jesika:hotspot';

const TOOLS = [['copy', 'Salin', 'fa-copy', 'C'], ['paste', 'Tempel', 'fa-paste', 'V'], ['dup', 'Duplikat', 'fa-clone', 'D'], ['batch', 'Ubah sekaligus', 'fa-sliders', 'E'], ['del', 'Hapus', 'fa-trash', 'Delete'], ['undo', 'Urungkan', 'fa-rotate-left', 'Z'], ['grid', 'Garis bantu', 'fa-border-all', 'G']];

export default async function (el, { title, qs }) {
  const [bs, scenes] = await Promise.all([all('buildings'), all('scenes')]);
  const nameOf = s => `${bs.find(b => b.id === s.building_id)?.name}: ${s.title}`, sorted = [...scenes].sort((a, b) => nameOf(a).localeCompare(nameOf(b)));
  let scene = scenes.find(s => s.id === qs.get('s')) || scenes.find(s => s.building_id === bs[0]?.id) || scenes[0], rows = [], v, cur = null, dirty = false, gen = 0, pending = null; const sel = new Set(), undo = [];
  if (!scene) { render(el, html`<h1>${title}</h1><p class="empty">Belum ada panorama. Tambahkan scene dulu.</p><a class="btn primary" href="#/scene?new=1">Tambah scene</a>`); return; }
  const fields = () => [{ k: 'type', label: 'Jenis', type: 'select', opts: Object.entries(HOTSPOT).map(([k, x]) => [k, x[0]]) }, { k: 'title', label: 'Judul atau label', req: 1, max: 160 },
    { k: 'target_building', label: 'Bangunan tujuan', type: 'select', show: T('scene'), opts: bs.map(b => [b.id, b.name]) }, { k: 'target_scene_id', label: 'Scene tujuan', type: 'select', req: 1, show: T('scene'), opts: sorted.filter(s => s.id !== scene.id).map(s => [s.id, s.title]) }, { k: 'transition', label: 'Animasi perpindahan', type: 'select', show: T('scene'), opts: [['zoom', 'Mendekat'], ['fade', 'Memudar'], ['none', 'Langsung']] },
    { k: 'kuula', label: 'Link Kuula', req: 1, show: T('kuula'), hint: 'Link share atau kode iframe dari Kuula.' }, { k: 'kp', type: 'html', show: T('kuula'), html: html`<button type="button" class="btn small" data-kp>Pratinjau Kuula</button>` }, { k: 'model', label: 'Model 3D', type: 'media', kind: 'model', req: 1, show: T('model') },
    { k: 'link', label: 'URL tujuan', type: 'url', req: 1, show: T('link', 'external_panorama'), hint: 'https://…, mailto:nama@contoh.com, atau tel:+62…' }, { k: 'media_url', label: 'Berkas', type: 'media', kinds: ['photo', 'logo', 'video', 'audio', 'document'], req: 1, show: T('image', 'video', 'audio', 'sticker'), hint: 'Untuk video, link YouTube atau Vimeo juga bisa.' }, { k: 'opt', label: 'Tautan saat ditekan (opsional)', type: 'url', show: T(...FREE) },
    { k: 'balik', label: 'Buat juga hotspot balik di titik tujuan', type: 'check', show: T('scene') }, { k: 'photo', label: 'Foto atau dokumen (opsional)', type: 'media', kinds: ['photo', 'document'], show: T('info', 'documentation', 'memory') },
    { k: 'description', label: 'Deskripsi', type: 'textarea', text: 1 }, { k: 'icon', label: 'Ikon', type: 'select', opts: ICONS, show: N(...FREE) }, { k: 'sort_order', label: 'Urutan', type: 'number', step: 1, nul: false }, { k: 'status', label: 'Status', type: 'select', opts: [['published', 'Aktif'], ['draft', 'Nonaktif']] }];

  render(el, html`<div class="vhead"><h1>${title}</h1><a class="btn small" id="live" target="_blank">Lihat di situs</a></div><div class="hsx"><aside class="hs-left"><label class="field">Bangunan<select id="b">${bs.map(b => html`<option value="${b.id}">${b.name}</option>`)}</select></label><label class="field">Scene<select id="s"></select></label><button class="btn primary" id="add">${icon('fa-plus')} Tambah hotspot</button><div class="hs-tools" role="toolbar" aria-label="Alat hotspot">${TOOLS.map(([k, t, i, s]) => html`<button class="icon-btn" data-t="${k}" title="${t} (${s})" aria-label="${t}">${icon(i)}</button>`)}</div><ul id="hl" class="hs-list"></ul></aside>
    <div class="hs-mid"><div class="stage" id="stage"><div class="pano" id="pano"></div><p class="stage-msg" id="msg" hidden></p></div><div class="hs-strip" id="hst"></div></div><aside class="hs-form" id="hf"></aside></div>`);
  const msg = t => { const m = $('#msg', el); m.hidden = !t; m.textContent = t || ''; };
  const intro = () => { cur = null; dirty = false; render($('#hf', el), html`<h2>Pilih atau tambah hotspot</h2><p>Tekan Tambah hotspot, lalu klik objek di panorama. Untuk mengedit, klik penandanya atau pilih dari daftar.</p><p>Seret gambar titik di bawah panorama ke dalam foto untuk membuat hotspot pindah lokasi. Centang beberapa hotspot untuk menyalin, menghapus, atau mengubahnya sekaligus.</p>`); };
  const paint = () => v?.setHotspots([...rows.filter(h => h.id !== cur?.id).map(h => ({ ...h, cls: h.status !== 'published' ? 'hs-off' : '', onClick: () => open(h) })), ...(cur ? [{ ...cur, id: cur.id || 'baru', title: cur.title || 'Titik baru', cls: 'hs-draft', onClick() {} }] : [])]);
  const listing = () => render($('#hl', el), rows.length ? rows.map(h => html`<li><input type="checkbox" data-ck="${h.id}" ${sel.has(h.id) ? 'checked' : ''} aria-label="Pilih ${h.title}"><button data-h="${h.id}" ${cur?.id === h.id ? html`aria-current="true"` : ''}>${icon(h.icon || HOTSPOT[h.type][1])}<span>${h.title}${h.status !== 'published' && html` <small>(nonaktif)</small>`}</span></button></li>`) : html`<li class="note">Belum ada hotspot di scene ini.</li>`);
  const leave = async () => !dirty || confirmBox('Buang perubahan?', 'Hotspot ini belum disimpan.', 'Buang');
  function place(on) { if (!on) pending = null; v.pick(on); msg(on ? 'Klik titik pada panorama. Geser tetap memutar kamera. Tekan Esc untuk batal.' : ''); }

  async function open(h) {
    if (cur && h.id === cur.id && h.id) return;
    if (!await leave()) return;
    cur = { ...h }; dirty = !h.id; paint(); listing();
    if (h.id) v.look?.(h.pitch, h.yaw);
    const F = fields(), k = h.type, side = render($('#hf', el), html`<h2>${h.id ? 'Edit hotspot' : 'Hotspot baru'}</h2><p class="note" id="pos"></p><form>${fieldsHtml(F, { ...h, kuula: k === 'kuula' ? h.target_url : '', model: k === 'model' ? h.target_url : '', link: ['link', 'external_panorama'].includes(k) ? h.target_url : '', photo: h.media_url, opt: FREE.includes(k) ? h.target_url : '', target_building: h.target_building_id || scene.building_id })}
      <details class="look" ${FREE.includes(k) || Object.keys(h.style || {}).length ? 'open' : ''}><summary>Tampilan</summary>${fieldsHtml(LOOK, h.style || {})}${h.id ? html`<button type="button" class="btn small" data-same>Pakai tampilan ini untuk hotspot sejenis</button>` : ''}</details>
      <div class="row"><button class="btn primary" data-save>Simpan</button>${v.angular ? html`<button type="button" class="btn" data-move>Pindahkan titik</button>` : ''}<button type="button" class="btn" data-try>Pratinjau</button><button type="button" class="btn" data-x>Batal</button>${h.id ? html`<button type="button" class="icon-btn" data-del aria-label="Hapus hotspot">${icon('fa-trash')}</button>` : ''}</div></form>`), f = $('form', side), E = f.elements;
    const pos = () => { $('#pos', side).textContent = v.angular ? `Posisi: pitch ${cur.pitch.toFixed(1)}°, yaw ${cur.yaw.toFixed(1)}°` : 'Scene ini memakai pemutar luar, jadi hotspot tampil sebagai daftar di samping panorama.'; }; pos(); side.pos = pos;
    wire(f, [...F, ...LOOK]);
    const targets = keep => { const o = sorted.filter(s => s.building_id === E.target_building.value && s.id !== scene.id); render(E.target_scene_id, o.length ? o.map(s => html`<option value="${s.id}" ${s.id === keep ? 'selected' : ''}>${s.title}${s.status !== 'published' ? ' (draf)' : ''}</option>`) : html`<option value="">Tidak ada scene lain</option>`); };
    targets(h.target_scene_id); E.target_building.addEventListener('change', () => { targets(); auto(); });
    const auto = () => { if (E.type.value === 'scene' && (!E.title.value || E.title.dataset.auto)) { E.title.value = E.target_scene_id.selectedOptions[0]?.value ? E.target_scene_id.selectedOptions[0].text.replace(' (draf)', '') : ''; E.title.dataset.auto = 1; } sync(); };
    const sync = () => { cur = { ...cur, type: E.type.value, title: E.title.value, icon: E.icon.value || null, media_url: E.type.value === 'sticker' ? E.media_url.value.trim() || null : cur.media_url, style: styleOf(read(f, LOOK)) }; paint(); };
    E.title.addEventListener('input', () => { delete E.title.dataset.auto; }); E.target_scene_id.addEventListener('change', auto); E.type.addEventListener('change', () => { if (FREE.includes(E.type.value) && E.mode.value === 'layar') { E.mode.value = 'dinding'; $('.look', f).open = true; } auto(); });
    f.addEventListener('input', () => { dirty = true; sync(); });
    const row = () => { const x = read(f, F), t = x.type; if (t === 'kuula') x.kuula = parseKuula(x.kuula).url; return { scene_id: scene.id, type: t, title: x.title, description: x.description || '', pitch: cur.pitch, yaw: cur.yaw, icon: x.icon, style: styleOf(read(f, LOOK)), transition: x.transition || 'zoom', sort_order: x.sort_order, status: x.status, target_scene_id: t === 'scene' ? x.target_scene_id : null, target_building_id: t === 'scene' ? x.target_building : null, target_url: t === 'kuula' ? x.kuula : t === 'model' ? x.model : FREE.includes(t) ? x.opt : ['link', 'external_panorama'].includes(t) ? x.link : null, media_url: ['image', 'video', 'audio', 'sticker'].includes(t) ? x.media_url : ['info', 'documentation', 'memory'].includes(t) ? x.photo : null }; };
    f.onsubmit = e => { e.preventDefault(); busy($('[data-save]', f), async () => { const r = row(); if (r.type === 'link' && !/^(https:\/\/|mailto:|tel:)/i.test(r.target_url)) throw new Error('URL harus diawali https://, mailto:, atau tel:.'); const s = await save('hotspots', r, h.id), back = E.balik.checked && r.type === 'scene'; dirty = false; if (h.id) undo.push(() => patch('hotspots', h.id, bare(h))); else undo.push(() => remove('hotspots', s.id)); rows = [...rows.filter(r => r.id !== s.id), s].sort((a, b) => a.sort_order - b.sort_order); place(false); intro(); paint(); listing(); toast(s.status === 'published' ? scene.status === 'published' ? 'Hotspot tersimpan dan tampil di situs.' : 'Hotspot tersimpan. Terbitkan scene ini agar terlihat publik.' : 'Hotspot tersimpan sebagai nonaktif.'); if (back) await returnSpot(s); }); };
    const same = $('[data-same]', f); if (same) same.onclick = () => busy(same, () => spread(h.type, styleOf(read(f, LOOK))));
    const m = $('[data-move]', f); if (m) m.onclick = () => place(true);
    $('[data-x]', f).onclick = async () => { if (await leave()) { place(false); intro(); paint(); listing(); } };
    const del = $('[data-del]', f); if (del) del.onclick = async () => { if (await confirmBox(`Hapus ${h.title}?`, 'Hotspot akan hilang dari panorama dan tidak bisa dikembalikan.')) busy(del, async () => { await removeMany([h]); dirty = false; intro(); paint(); listing(); toast('Hotspot dihapus.'); }); };
    $('[data-try]', f).onclick = () => { if (!f.reportValidity()) return; try { const r = row(), s = scenes.find(x => x.id === r.target_scene_id), u = r.media_url; modal(html`<h2>${r.title}</h2>${s ? html`<p>Membuka <strong>${nameOf(s)}</strong>.</p>` : ''}${videoEmbed(r.type === 'video' && u) ? html`<iframe class="embed" src="${videoEmbed(u)}" title="${r.title}" allow="autoplay; fullscreen"></iframe>` : r.type === 'kuula' ? html`<iframe class="embed" src="${kuulaEmbed(r.target_url)}" title="Kuula"></iframe>` : u ? /\.(mp4|webm)$/.test(u) ? html`<video class="full" src="${u}" controls></video>` : /\.(mp3|wav|ogg|m4a)$/.test(u) ? html`<audio src="${u}" controls></audio>` : /\.pdf$/.test(u) ? html`<p>Dokumen: ${u}</p>` : html`<img class="full" src="${/^assets/.test(u) ? '../' + u : u}" alt="">` : ''}<p class="pre">${r.description}</p>${r.target_url && r.type !== 'kuula' ? html`<p>Tautan: ${r.target_url}</p>` : ''}`, { cls: u || r.type === 'kuula' ? 'wide' : '' }); } catch (x) { toast(x.message, true); } };
    $('[data-kp]', f).onclick = $('[data-try]', f).onclick;
  }
  const fresh = p => ({ type: 'info', title: '', description: '', icon: null, style: {}, transition: 'zoom', status: 'published', sort_order: rows.length, target_scene_id: null, ...p });

  // ---- perubahan massal; setiap langkah menyimpan kebalikannya untuk Urungkan
  const bare = ({ id, created_at, updated_at, ...h }) => h;
  const addMany = async list => { const r = await run(db.from('hotspots').insert(list).select()); undo.push(() => Promise.all(r.map(x => remove('hotspots', x.id)))); return r; };
  const patchMany = async list => { await Promise.all(list.map(([h, c]) => patch('hotspots', h.id, c))); undo.push(() => Promise.all(list.map(([h, c]) => patch('hotspots', h.id, Object.fromEntries(Object.keys(c).map(k => [k, h[k]])))))); };
  const removeMany = async list => { await Promise.all(list.map(h => remove('hotspots', h.id))); undo.push(() => run(db.from('hotspots').insert(list).select())); list.forEach(h => sel.delete(h.id)); rows = rows.filter(r => !list.includes(r) && !list.some(h => h.id === r.id)); };
  const fetchRows = () => run(db.from('hotspots').select('*').eq('scene_id', scene.id).order('sort_order'));
  const refresh = async () => { rows = await fetchRows(); [...sel].forEach(i => rows.some(r => r.id === i) || sel.delete(i)); intro(); paint(); listing(); };
  const chosen = () => { const r = rows.filter(h => sel.has(h.id)); return r.length ? r : cur?.id ? rows.filter(h => h.id === cur.id) : []; };
  /** Hotspot kembali di titik tujuan, menghadap ke arah datangnya. Tanpa arah kompas letaknya hanya kira-kira, jadi dibuat nonaktif. */
  async function returnSpot(h) {
    const to = scenes.find(s => s.id === h.target_scene_id), there = await run(db.from('hotspots').select('*').eq('scene_id', to.id));
    if (there.some(x => x.type === 'scene' && x.target_scene_id === scene.id)) return toast(`Hotspot balik di ${to.title} sudah ada, jadi tidak dibuat lagi.`);
    const sure = scene.heading != null && to.heading != null, first = undo.pop();
    await addMany([{ scene_id: to.id, type: 'scene', title: scene.title, description: '', pitch: h.pitch, yaw: +wrap(h.yaw + 180 + (sure ? scene.heading - to.heading : 0)).toFixed(2), target_scene_id: scene.id, transition: h.transition, icon: h.icon, style: styleOf({ all: false, nowalk: false }, h.style), sort_order: there.length, status: sure ? h.status : 'draft' }]);
    const second = undo.pop(); undo.push(async () => { await second(); await first(); });
    toast(sure ? `Hotspot balik dibuat di ${to.title}. Periksa letaknya.` : `Hotspot balik di ${to.title} dibuat nonaktif. Atur letaknya, lalu aktifkan.`);
  }
  async function spread(type, style) {
    const ids = scenes.filter(s => s.building_id === scene.building_id).map(s => s.id), list = (await run(db.from('hotspots').select('*').in('scene_id', ids))).filter(h => h.type === type);
    if (!await confirmBox(`Ubah ${list.length} hotspot?`, `Semua hotspot jenis ${HOTSPOT[type][0]} di lokasi ini memakai tampilan yang sama. Letak dan isinya tetap.`, 'Terapkan')) return;
    const look = Object.fromEntries(COSMETIC.map(k => [k, style[k] ?? null])); await patchMany(list.map(h => [h, { style: styleOf(look, h.style) }]));
    dirty = false; await refresh(); toast(`${list.length} hotspot diubah.`);
  }
  function batch() {
    const list = chosen(), keep = ['', 'Tidak diubah'];
    if (!list.length) return toast('Centang hotspot di daftar dulu.', true);
    const F2 = [{ k: 'status', label: 'Status', type: 'select', opts: [keep, ['published', 'Aktif'], ['draft', 'Nonaktif']] }, { k: 'transition', label: 'Animasi perpindahan', type: 'select', opts: [keep, ['zoom', 'Mendekat'], ['fade', 'Memudar'], ['none', 'Langsung']] }, { k: 'icon', label: 'Ikon', type: 'select', opts: [keep, ...ICONS.slice(1)] }, { k: 'size', label: 'Ukuran (%)', type: 'number', min: 20, max: 600 }, { k: 'opacity', label: 'Kepekatan (%)', type: 'number', min: 0, max: 100 }, { k: 'color', label: 'Warna penanda', type: 'color' }, { k: 'mode', label: 'Posisi', type: 'select', opts: [keep, ...MODE] }, { k: 'anim', label: 'Animasi', type: 'select', opts: [keep, ['tanpa', ANIM[0][1]], ...ANIM.slice(1)] }, { k: 'label', label: 'Label', type: 'select', opts: [keep, ['sorot', LABEL[0][1]], ...LABEL.slice(1)] }];
    formDialog({ title: `Ubah ${list.length} hotspot`, wide: true, fields: F2, action: 'Terapkan', onSave: async x => {
      const top = Object.fromEntries(['status', 'transition', 'icon'].filter(k => x[k]).map(k => [k, x[k]])), look = Object.fromEntries(['size', 'opacity', 'color', 'mode', 'anim', 'label'].filter(k => x[k] != null).map(k => [k, ['tanpa', 'sorot'].includes(x[k]) ? '' : x[k]]));
      if (!Object.keys({ ...top, ...look }).length) throw new Error('Belum ada yang diubah.');
      await patchMany(list.map(h => [h, { ...top, style: styleOf(look, h.style) }])); await refresh();
    } });
  }
  const tools = {
    copy() { const l = chosen(); if (!l.length) return toast('Pilih hotspot yang ingin disalin.', true); sessionStorage.setItem(CLIP, JSON.stringify(l.map(bare))); toast(`${l.length} hotspot disalin. Buka scene lain lalu tekan Tempel.`); },
    async paste() {
      const l = JSON.parse(sessionStorage.getItem(CLIP) || '[]'), ok = l.filter(h => h.target_scene_id !== scene.id); if (!l.length) return toast('Belum ada hotspot yang disalin.', true);
      if (!ok.length) return toast('Hotspot itu menuju scene ini sendiri, jadi tidak ditempel.', true);
      const r = await addMany(ok.map((h, i) => ({ ...h, scene_id: scene.id, sort_order: rows.length + i }))); await refresh(); sel.clear(); r.forEach(h => sel.add(h.id)); listing(); toast(`${r.length} hotspot ditempel di posisi yang sama.`);
    },
    async dup() { const l = chosen(); if (!l.length) return toast('Pilih hotspot yang ingin diduplikat.', true); const r = await addMany(l.map((h, i) => ({ ...bare(h), yaw: +wrap(h.yaw + 6).toFixed(2), sort_order: rows.length + i }))); sel.clear(); await refresh(); if (r.length === 1) open(rows.find(h => h.id === r[0].id)); toast('Duplikat dibuat di sebelahnya.'); },
    async del() { const l = chosen(); if (!l.length) return toast('Pilih hotspot yang ingin dihapus.', true); if (!await confirmBox(`Hapus ${l.length} hotspot?`, 'Bisa dikembalikan dengan Urungkan selama halaman ini terbuka.')) return; await removeMany(l); dirty = false; await refresh(); toast('Hotspot dihapus.'); },
    batch, grid() { $('[data-t=grid]', el).setAttribute('aria-pressed', $('#stage', el).classList.toggle('grid')); },
    async undo() { const f = undo.pop(); if (!f) return toast('Tidak ada yang bisa diurungkan.', true); try { await f(); } finally { await refresh(); } toast('Perubahan terakhir diurungkan.'); }
  };
  const use = async k => { if (!v || $('#add', el).disabled) return; if (!['copy', 'grid'].includes(k) && dirty) { if (!await leave()) return; dirty = false; intro(); paint(); listing(); } await busy($(`[data-t="${k}"]`, el), () => tools[k]()); };
  const jumpTo = s => ({ type: 'scene', title: s.title, target_scene_id: s.id, target_building_id: s.building_id });
  function picked(p) { const x = pending; place(false); if (x) return open(fresh({ ...p, ...x })); if (cur) { cur = { ...cur, ...p }; dirty = true; paint(); $('#hf', el).pos?.(); } else open(fresh(p)); }

  async function load() {
    const my = ++gen; v?.destroy(); v = null; cur = null; dirty = false; sel.clear(); intro();
    render($('#hst', el), scenes.filter(s => s.building_id === scene.building_id && s !== scene).map(s => html`<button draggable="true" data-go="${s.id}" title="Seret ke panorama untuk membuat hotspot ke ${s.title}">${s.thumbnail_url ? html`<img src="${url(s.thumbnail_url)}" alt="" loading="lazy" draggable="false">` : html`<span class="noimg"></span>`}${s.title}</button>`));
    $('#b', el).value = scene.building_id;
    render($('#s', el), scenes.filter(s => s.building_id === scene.building_id).map(s => html`<option value="${s.id}" ${s === scene ? 'selected' : ''}>${s.title}${s.provider !== 'local_pannellum' ? ` (${PROVIDER[s.provider]})` : ''}</option>`));
    $('#live', el).href = `../#/tur/${bs.find(b => b.id === scene.building_id).slug}/${scene.slug}`;
    msg('Memuat panorama…'); $('#add', el).disabled = true;
    const [r] = await Promise.all([fetchRows(), scene.provider === 'local_pannellum' && needPano()]);
    if (my !== gen) return; rows = r; listing();
    v = openScene($('#pano', el), scene, { onPick: picked, onError: m => msg(m || 'Panorama gagal dimuat. Periksa berkasnya di menu Panorama.'), onLoad() { msg(''); $('#add', el).disabled = false; paint(); } });
  }
  const go = async s => { if (!s) { toast('Bangunan ini belum punya scene.', true); $('#b', el).value = scene.building_id; return; } if (!await leave()) { $('#b', el).value = scene.building_id; $('#s', el).value = scene.id; return; } scene = s; busy(null, load); };
  $('#b', el).onchange = e => go(scenes.find(s => s.building_id === e.target.value)); $('#s', el).onchange = e => go(scenes.find(s => s.id === e.target.value));
  $('#add', el).onclick = async () => { if (!await leave()) return; intro(); paint(); listing(); if (v.angular) place(true); else open(fresh({ pitch: 0, yaw: 0 })); };
  on($('#hl', el), 'click', '[data-h]', (e, t) => open(rows.find(h => h.id === t.dataset.h)));
  on($('#hl', el), 'change', '[data-ck]', (e, t) => { t.checked ? sel.add(t.dataset.ck) : sel.delete(t.dataset.ck); });
  on(el, 'click', '[data-t]', (e, t) => use(t.dataset.t));
  // Gambar titik: seret ke panorama, atau tekan lalu klik letaknya.
  const strip = $('#hst', el), stage = $('#stage', el); let drag = null;
  const want = async s => { if (!v?.angular || $('#add', el).disabled || !await leave()) return; intro(); paint(); listing(); place(true); pending = jumpTo(s); };
  on(strip, 'click', '[data-go]', (e, t) => want(scenes.find(s => s.id === t.dataset.go)));
  strip.ondragstart = e => { const t = e.target.closest?.('[data-go]'); if (!t || !v?.angular) return; drag = scenes.find(s => s.id === t.dataset.go); e.dataTransfer.setData('text/plain', drag.title); e.dataTransfer.effectAllowed = 'copy'; v.pick(true); };
  strip.ondragend = () => { if (drag) v?.pick(false); drag = null; };
  stage.ondragover = e => { if (drag) e.preventDefault(); };
  stage.ondrop = async e => { if (!drag) return; e.preventDefault(); const p = v.at(e), s = drag; drag = null; v.pick(false); if (!p || !await leave()) return; cur = null; dirty = false; open(fresh({ ...p, ...jumpTo(s) })); };
  const KEY = Object.fromEntries(TOOLS.map(([k, , , s]) => [s.toLowerCase(), k]));
  const esc = e => { if (e.key === 'Escape' && v?.angular && !document.querySelector('dialog[open]')) place(false); if (e.ctrlKey || e.metaKey || e.altKey || document.querySelector('dialog[open]') || e.target.closest?.('input:not([type=checkbox]),textarea,select')) return; const k = e.key.toLowerCase(); if (k === 'h') $('#add', el).click(); else if (KEY[k]) { e.preventDefault(); use(KEY[k]); } }; addEventListener('keydown', esc);
  const guard = e => { if (dirty) e.preventDefault(); }; addEventListener('beforeunload', guard);
  el.addEventListener('shown', () => busy(null, load), { once: true });
  return () => { gen++; removeEventListener('keydown', esc); removeEventListener('beforeunload', guard); v?.destroy(); };
}
