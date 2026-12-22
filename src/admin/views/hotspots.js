import { $, html, render, icon, on, busy, confirmBox, toast, modal } from '../../lib/dom.js';
import { all, save, remove, PROVIDER } from '../data.js';
import { db, run } from '../../services/api.js';
import { fieldsHtml, read, wire } from '../form.js';
import { openScene } from '../../viewer/index.js';
import { HOTSPOT } from '../../viewer/types.js';
import { needPano } from '../../lib/libs.js';
import { parseKuula, kuulaEmbed } from '../../services/kuula.js';

const ICONS = [['', 'Sesuai jenis'], ['fa-info', 'Informasi'], ['fa-location-arrow', 'Panah'], ['fa-door-open', 'Pintu'], ['fa-stairs', 'Tangga'], ['fa-helicopter', 'Udara'], ['fa-image', 'Foto'], ['fa-play', 'Putar'], ['fa-volume-high', 'Suara'], ['fa-link', 'Tautan'], ['fa-cube', 'Kubus 3D'], ['fa-heart', 'Hati'], ['fa-star', 'Bintang'], ['fa-landmark', 'Gedung'], ['fa-monument', 'Monumen'], ['fa-mosque', 'Masjid'], ['fa-futbol', 'Bola'], ['fa-tree', 'Pohon'], ['fa-square-parking', 'Parkir'], ['fa-wheelchair', 'Akses disabilitas'], ['fa-file-lines', 'Dokumen']];
const T = (...a) => f => a.includes(f.type.value);

export default async function (el, { title, qs }) {
  const [bs, scenes] = await Promise.all([all('buildings'), all('scenes')]);
  const nameOf = s => `${bs.find(b => b.id === s.building_id)?.name}: ${s.title}`, sorted = [...scenes].sort((a, b) => nameOf(a).localeCompare(nameOf(b)));
  let scene = scenes.find(s => s.id === qs.get('s')) || scenes.find(s => s.building_id === bs[0]?.id) || scenes[0], rows = [], v, cur = null, dirty = false, gen = 0;
  if (!scene) { render(el, html`<h1>${title}</h1><p class="empty">Belum ada panorama. Tambahkan scene dulu.</p><a class="btn primary" href="#/scene?new=1">Tambah scene</a>`); return; }
  const fields = () => [{ k: 'type', label: 'Jenis', type: 'select', opts: Object.entries(HOTSPOT).map(([k, x]) => [k, x[0]]) }, { k: 'title', label: 'Judul atau label', req: 1, max: 160 },
    { k: 'target_building', label: 'Bangunan tujuan', type: 'select', show: T('scene'), opts: bs.map(b => [b.id, b.name]) }, { k: 'target_scene_id', label: 'Scene tujuan', type: 'select', req: 1, show: T('scene'), opts: sorted.filter(s => s.id !== scene.id).map(s => [s.id, s.title]) }, { k: 'transition', label: 'Animasi perpindahan', type: 'select', show: T('scene'), opts: [['zoom', 'Mendekat'], ['fade', 'Memudar'], ['none', 'Langsung']] },
    { k: 'kuula', label: 'Link Kuula', req: 1, show: T('kuula'), hint: 'Link share atau kode iframe dari Kuula.' }, { k: 'kp', type: 'html', show: T('kuula'), html: html`<button type="button" class="btn small" data-kp>Pratinjau Kuula</button>` }, { k: 'model', label: 'Model 3D', type: 'media', kind: 'model', req: 1, show: T('model') },
    { k: 'link', label: 'URL tujuan', type: 'url', req: 1, show: T('link', 'external_panorama') }, { k: 'media_url', label: 'Berkas', type: 'media', kinds: ['photo', 'video', 'audio', 'document'], req: 1, show: T('image', 'video', 'audio') }, { k: 'photo', label: 'Foto atau dokumen (opsional)', type: 'media', kinds: ['photo', 'document'], show: T('info', 'documentation', 'memory') },
    { k: 'description', label: 'Deskripsi', type: 'textarea', text: 1 }, { k: 'icon', label: 'Ikon', type: 'select', opts: ICONS }, { k: 'sort_order', label: 'Urutan', type: 'number', step: 1, nul: false }, { k: 'status', label: 'Status', type: 'select', opts: [['published', 'Aktif'], ['draft', 'Nonaktif']] }];

  render(el, html`<div class="vhead"><h1>${title}</h1><a class="btn small" id="live" target="_blank">Lihat di situs</a></div><div class="hsx"><aside class="hs-left"><label class="field">Bangunan<select id="b">${bs.map(b => html`<option value="${b.id}">${b.name}</option>`)}</select></label><label class="field">Scene<select id="s"></select></label><button class="btn primary" id="add">${icon('fa-plus')} Tambah hotspot</button><ul id="hl" class="hs-list"></ul></aside>
    <div class="stage" id="stage"><div class="pano" id="pano"></div><p class="stage-msg" id="msg" hidden></p></div><aside class="hs-form" id="hf"></aside></div>`);
  const msg = t => { const m = $('#msg', el); m.hidden = !t; m.textContent = t || ''; };
  const intro = () => { cur = null; dirty = false; render($('#hf', el), html`<h2>Pilih atau tambah hotspot</h2><p>Tekan Tambah hotspot, lalu klik objek di panorama. Untuk mengedit, klik penandanya atau pilih dari daftar.</p>`); };
  const paint = () => v?.setHotspots([...rows.filter(h => h.id !== cur?.id).map(h => ({ ...h, cls: h.status !== 'published' ? 'hs-off' : '', onClick: () => open(h) })), ...(cur ? [{ ...cur, id: cur.id || 'baru', title: cur.title || 'Titik baru', cls: 'hs-draft', onClick() {} }] : [])]);
  const listing = () => render($('#hl', el), rows.length ? rows.map(h => html`<li><button data-h="${h.id}" ${cur?.id === h.id ? html`aria-current="true"` : ''}>${icon(h.icon || HOTSPOT[h.type][1])}<span>${h.title}${h.status !== 'published' && html` <small>(nonaktif)</small>`}</span></button></li>`) : html`<li class="note">Belum ada hotspot di scene ini.</li>`);
  const leave = async () => !dirty || confirmBox('Buang perubahan?', 'Hotspot ini belum disimpan.', 'Buang');
  function place(on) { v.pick(on); msg(on ? 'Klik titik pada panorama. Geser tetap memutar kamera. Tekan Esc untuk batal.' : ''); }

  async function open(h) {
    if (cur && h.id === cur.id && h.id) return;
    if (!await leave()) return;
    cur = { ...h }; dirty = !h.id; paint(); listing();
    if (h.id) v.look?.(h.pitch, h.yaw);
    const F = fields(), k = h.type, side = render($('#hf', el), html`<h2>${h.id ? 'Edit hotspot' : 'Hotspot baru'}</h2><p class="note" id="pos"></p><form>${fieldsHtml(F, { ...h, kuula: k === 'kuula' ? h.target_url : '', model: k === 'model' ? h.target_url : '', link: ['link', 'external_panorama'].includes(k) ? h.target_url : '', photo: h.media_url, target_building: h.target_building_id || scene.building_id })}
      <div class="row"><button class="btn primary" data-save>Simpan</button>${v.angular ? html`<button type="button" class="btn" data-move>Pindahkan titik</button>` : ''}<button type="button" class="btn" data-try>Pratinjau</button><button type="button" class="btn" data-x>Batal</button>${h.id ? html`<button type="button" class="icon-btn" data-del aria-label="Hapus hotspot">${icon('fa-trash')}</button>` : ''}</div></form>`), f = $('form', side), E = f.elements;
    const pos = () => { $('#pos', side).textContent = v.angular ? `Posisi: pitch ${cur.pitch.toFixed(1)}°, yaw ${cur.yaw.toFixed(1)}°` : 'Scene ini memakai pemutar luar, jadi hotspot tampil sebagai daftar di samping panorama.'; }; pos(); side.pos = pos;
    wire(f, F);
    const targets = keep => { const o = sorted.filter(s => s.building_id === E.target_building.value && s.id !== scene.id); render(E.target_scene_id, o.length ? o.map(s => html`<option value="${s.id}" ${s.id === keep ? 'selected' : ''}>${s.title}${s.status !== 'published' ? ' (draf)' : ''}</option>`) : html`<option value="">Tidak ada scene lain</option>`); };
    targets(h.target_scene_id); E.target_building.addEventListener('change', () => { targets(); auto(); });
    const auto = () => { if (E.type.value === 'scene' && (!E.title.value || E.title.dataset.auto)) { E.title.value = E.target_scene_id.selectedOptions[0]?.value ? E.target_scene_id.selectedOptions[0].text.replace(' (draf)', '') : ''; E.title.dataset.auto = 1; } sync(); };
    const sync = () => { cur = { ...cur, type: E.type.value, title: E.title.value, icon: E.icon.value || null }; paint(); };
    E.title.addEventListener('input', () => { delete E.title.dataset.auto; }); E.target_scene_id.addEventListener('change', auto); E.type.addEventListener('change', auto);
    f.addEventListener('input', () => { dirty = true; sync(); });
    const row = () => { const x = read(f, F), t = x.type; if (t === 'kuula') x.kuula = parseKuula(x.kuula).url; return { scene_id: scene.id, type: t, title: x.title, description: x.description || '', pitch: cur.pitch, yaw: cur.yaw, icon: x.icon, transition: x.transition || 'zoom', sort_order: x.sort_order, status: x.status, target_scene_id: t === 'scene' ? x.target_scene_id : null, target_building_id: t === 'scene' ? x.target_building : null, target_url: t === 'kuula' ? x.kuula : t === 'model' ? x.model : ['link', 'external_panorama'].includes(t) ? x.link : null, media_url: ['image', 'video', 'audio'].includes(t) ? x.media_url : ['info', 'documentation', 'memory'].includes(t) ? x.photo : null }; };
    f.onsubmit = e => { e.preventDefault(); busy($('[data-save]', f), async () => { const s = await save('hotspots', row(), h.id); dirty = false; rows = [...rows.filter(r => r.id !== s.id), s].sort((a, b) => a.sort_order - b.sort_order); place(false); intro(); paint(); listing(); toast(s.status === 'published' ? scene.status === 'published' ? 'Hotspot tersimpan dan tampil di situs.' : 'Hotspot tersimpan. Terbitkan scene ini agar terlihat publik.' : 'Hotspot tersimpan sebagai nonaktif.'); }); };
    const m = $('[data-move]', f); if (m) m.onclick = () => place(true);
    $('[data-x]', f).onclick = async () => { if (await leave()) { place(false); intro(); paint(); listing(); } };
    const del = $('[data-del]', f); if (del) del.onclick = async () => { if (await confirmBox(`Hapus ${h.title}?`, 'Hotspot akan hilang dari panorama dan tidak bisa dikembalikan.')) busy(del, async () => { await remove('hotspots', h.id); rows = rows.filter(r => r.id !== h.id); dirty = false; intro(); paint(); listing(); toast('Hotspot dihapus.'); }); };
    $('[data-try]', f).onclick = () => { if (!f.reportValidity()) return; try { const r = row(), s = scenes.find(x => x.id === r.target_scene_id), u = r.media_url; modal(html`<h2>${r.title}</h2>${s ? html`<p>Membuka <strong>${nameOf(s)}</strong>.</p>` : ''}${r.type === 'kuula' ? html`<iframe class="embed" src="${kuulaEmbed(r.target_url)}" title="Kuula"></iframe>` : u ? /\.(mp4|webm)$/.test(u) ? html`<video class="full" src="${u}" controls></video>` : /\.(mp3|wav|ogg|m4a)$/.test(u) ? html`<audio src="${u}" controls></audio>` : /\.pdf$/.test(u) ? html`<p>Dokumen: ${u}</p>` : html`<img class="full" src="${/^assets/.test(u) ? '../' + u : u}" alt="">` : ''}<p class="pre">${r.description}</p>${r.target_url && r.type !== 'kuula' ? html`<p>Tautan: ${r.target_url}</p>` : ''}`, { cls: u || r.type === 'kuula' ? 'wide' : '' }); } catch (x) { toast(x.message, true); } };
    $('[data-kp]', f).onclick = $('[data-try]', f).onclick;
  }
  const fresh = p => ({ type: 'info', title: '', description: '', icon: null, transition: 'zoom', status: 'published', sort_order: rows.length, target_scene_id: null, ...p });
  function picked(p) { place(false); if (cur) { cur = { ...cur, ...p }; dirty = true; paint(); $('#hf', el).pos?.(); } else open(fresh(p)); }

  async function load() {
    const my = ++gen; v?.destroy(); v = null; cur = null; dirty = false; intro();
    $('#b', el).value = scene.building_id;
    render($('#s', el), scenes.filter(s => s.building_id === scene.building_id).map(s => html`<option value="${s.id}" ${s === scene ? 'selected' : ''}>${s.title}${s.provider !== 'local_pannellum' ? ` (${PROVIDER[s.provider]})` : ''}</option>`));
    $('#live', el).href = `../#/tur/${bs.find(b => b.id === scene.building_id).slug}/${scene.slug}`;
    msg('Memuat panorama…'); $('#add', el).disabled = true;
    const [r] = await Promise.all([run(db.from('hotspots').select('*').eq('scene_id', scene.id).order('sort_order')), scene.provider === 'local_pannellum' && needPano()]);
    if (my !== gen) return; rows = r; listing();
    v = openScene($('#pano', el), scene, { onPick: picked, onError: m => msg(m || 'Panorama gagal dimuat. Periksa berkasnya di menu Panorama.'), onLoad() { msg(''); $('#add', el).disabled = false; paint(); } });
  }
  const go = async s => { if (!s) { toast('Bangunan ini belum punya scene.', true); $('#b', el).value = scene.building_id; return; } if (!await leave()) { $('#b', el).value = scene.building_id; $('#s', el).value = scene.id; return; } scene = s; busy(null, load); };
  $('#b', el).onchange = e => go(scenes.find(s => s.building_id === e.target.value)); $('#s', el).onchange = e => go(scenes.find(s => s.id === e.target.value));
  $('#add', el).onclick = async () => { if (!await leave()) return; intro(); paint(); listing(); if (v.angular) place(true); else open(fresh({ pitch: 0, yaw: 0 })); };
  on($('#hl', el), 'click', '[data-h]', (e, t) => open(rows.find(h => h.id === t.dataset.h)));
  const esc = e => { if (e.key === 'Escape' && v?.angular && !document.querySelector('dialog[open]')) place(false); }; addEventListener('keydown', esc);
  const guard = e => { if (dirty) e.preventDefault(); }; addEventListener('beforeunload', guard);
  el.addEventListener('shown', () => busy(null, load), { once: true });
  return () => { gen++; removeEventListener('keydown', esc); removeEventListener('beforeunload', guard); v?.destroy(); };
}
