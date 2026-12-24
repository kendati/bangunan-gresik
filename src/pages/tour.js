/* global L */
import { $, html, render, icon, url, modal, busy, toast, on, date } from '../lib/dom.js';
import { hotspots, countView, comments, commentPhoto, sendComment, reportComment, moderateComment, state } from '../services/api.js';
import { openScene } from '../viewer/index.js';
import { HOTSPOT } from '../viewer/types.js';
import { needPano, needMap } from '../lib/libs.js';
import { layers } from '../components/map.js';
import { bookmarkBtn, wireBookmarks, thumb } from '../components/cards.js';
import { honeypot } from '../components/ratings.js';
import { kuulaEmbed } from '../services/kuula.js';
import { visit, pref } from '../lib/store.js';
import { share } from './building.js';
import { photos, walkable, flyable } from '../world/spots.js';
import { videoEmbed } from '../lib/video.js';
import { eraName, takenText } from '../lib/timeline.js';

export const help = () => modal(html`<h2>Cara menjelajah</h2><dl class="help"><dt>${icon('fa-hand')} Memutar</dt><dd>Geser panorama dengan jari atau mouse. Di keyboard, pakai tombol panah.</dd><dt>${icon('fa-magnifying-glass-plus')} Zoom</dt><dd>Cubit layar, gulir roda mouse, atau tekan tombol + dan −.</dd>
  <dt>${icon('fa-location-arrow')} Pindah lokasi</dt><dd>Tekan penanda panah di dalam panorama, atau pilih dari Daftar titik.</dd><dt>${icon('fa-person-walking')} Jalan</dt><dd>Di titik yang punya tombol ini, Anda bisa berjalan di dalam fotonya.</dd><dt>${icon('fa-info')} Hotspot</dt><dd>Tekan ikon lain untuk membuka informasi, foto, video, atau tautan.</dd>
  <dt>${icon('fa-heart')} Kenangan</dt><dd>Tekan Tambah kenangan, lalu tekan bagian panorama yang berarti bagi Anda. Tulisan tampil setelah diperiksa pengelola.</dd></dl><button class="btn primary" data-close>Mengerti</button>`);

let eras = false; // panel garis waktu tetap terbuka saat berganti foto di titik yang sama
let clean = false, motion = false; // layar penuh dan giroskop tetap menyala saat pindah titik
let embed = null, facing = null, still = null; // pilihan sematan, arah kompas saat berjalan antar titik, dan lokasi yang putar slide-nya sudah dihentikan pengunjung
const greeted = new Set(), opened = new Set(), counted = new Set(), wrap = a => ((a + 540) % 360 + 360) % 360 - 180;
const song = Object.assign(new Audio(), { loop: true, preload: 'none' });
/** Musik latar menyambung antar titik bila berkasnya sama. Browser baru mengizinkan suara setelah layar disentuh. */
function playSong(src, vol) {
  if (!src || pref('bisu')) { song.pause(); if (!src) song.removeAttribute('src'); return; }
  if (song.src !== src) song.src = src;
  song.volume = Math.min(1, Math.max(0, (vol ?? 40) / 100)); song.play().catch(() => {});
}
export default async function tour(el, c, [slug, sceneSlug], qs) {
  const b = c.bySlug(slug), scene = sceneSlug ? [...b?.scenes || [], ...b?.past || []].find(s => s.slug === sceneSlug) : b?.scenes[0];
  if (!scene) { document.body.classList.remove('touring'); render(el, html`<div class="wrap page"><h1>Panorama tidak ditemukan</h1><p>Titik ini mungkin sudah dipindahkan atau belum diterbitkan.</p><a class="btn primary" href="${b ? '#/bangunan/' + b.slug : '#/'}">${b ? 'Ke halaman ' + b.name : 'Lihat semua lokasi'}</a></div>`); return; }
  const local = scene.provider === 'local_pannellum', cur = scene.now || scene, times = cur.times, ix = b.scenes.indexOf(cur), marks = scene.provider !== 'model_3d', set = b.tour || {}, tune = url(scene.settings?.audio || set.audio), dots = (set.plan?.points || []).map(p => ({ ...p, s: b.scenes.find(s => s.id === p.scene) })).filter(p => p.s), plan = set.plan?.url && dots.length ? url(set.plan.url) : '', hasGeo = b.latitude != null || b.scenes.some(s => s.latitude != null);
  document.title = `${scene.title}, ${b.name} | JESIKA`;
  visit(`${b.slug}/${cur.slug}`); if (times.length < 2) eras = false;
  if (qs.has('embed')) { embed = { spin: qs.get('putar') === '1', play: +qs.get('auto') || 0, quiet: qs.get('musik') === '0' }; if (qs.get('ui') === '0') clean = true; }
  const from = facing; facing = null;
  render(el, html`<div class="tour ${embed ? 'embed-mode' : ''}" id="tour"><div class="pano" id="pano"></div>
    <div class="load" id="load" role="status">${scene.thumbnail_url ? html`<img src="${url(scene.thumbnail_url)}" alt="">` : ''}<div><strong>${scene.title}</strong><span id="loadt">Memuat ${scene.provider === 'model_3d' ? 'model 3D' : 'panorama'}</span><progress id="prog"></progress></div></div>
    <header class="t-top">${embed ? html`<a class="icon-btn" href="#/tur/${b.slug}/${scene.slug}" target="_blank" rel="noopener" aria-label="Buka di situs JESIKA">${icon('fa-up-right-from-square')}</a>` : html`<a class="icon-btn" href="#/bangunan/${b.slug}" aria-label="Kembali ke ${b.name}">${icon('fa-arrow-left')}</a>`}<div class="t-title"><nav aria-label="Remah roti"><a href="#/jelajah">Jelajah</a> / <a href="#/bangunan/${b.slug}">${b.name}</a></nav><h1>${cur.title}</h1></div>
      <div class="t-act">${scene.is_sample && html`<span class="tag warn">DEMO</span>`}<button class="icon-btn" data-a="info" aria-label="Informasi lokasi">${icon('fa-circle-info')}</button>${bookmarkBtn(b)}<button class="icon-btn" data-a="share" aria-label="Bagikan arah pandang ini">${icon('fa-share-nodes')}</button><button class="icon-btn" data-a="help" aria-label="Bantuan">${icon('fa-question')}</button></div></header>
    ${times.length > 1 ? html`<div class="t-era ${scene.now ? 'past' : ''}"><button class="btn small" data-a="era" aria-expanded="${eras}" aria-controls="eras">${icon('fa-clock-rotate-left')} <span>${scene.now ? `Foto lama: ${eraName(scene)}` : html`${eraName(scene)} <small>Lihat foto lama</small>`}</span> ${icon('fa-chevron-down')}</button>
      <nav id="eras" aria-label="Foto titik ini dari waktu ke waktu" ${eras ? '' : 'hidden'}><ol>${times.map(s => html`<li><a href="#/tur/${b.slug}/${s.slug}" data-era ${s === scene ? html`aria-current="true"` : ''}>${s.thumbnail_url ? thumb(s.thumbnail_url, '', true) : ''}<span>${eraName(s)}</span>${!s.now && takenText(s) ? html`<small>Terkini</small>` : ''}</a></li>`)}</ol></nav></div>` : ''}
    <div class="t-ctl" role="toolbar" aria-label="Kontrol panorama"><button class="icon-btn" data-a="in" aria-label="Perbesar">${icon('fa-plus')}</button><button class="icon-btn" data-a="out" aria-label="Perkecil">${icon('fa-minus')}</button><button class="icon-btn" data-a="reset" aria-label="Kembali ke arah awal">${icon('fa-crosshairs')}</button><button class="icon-btn" data-a="rotate" aria-pressed="false" aria-label="Putar otomatis">${icon('fa-rotate')}</button>
      ${tune && !embed?.quiet ? html`<button class="icon-btn" data-a="song" aria-pressed="${!pref('bisu')}" aria-label="Musik latar">${icon('fa-music')}</button>` : ''}<button class="icon-btn" data-a="gyro" aria-pressed="false" aria-label="Ikuti gerakan perangkat">${icon('fa-mobile-screen')}</button><button class="icon-btn" data-a="full" aria-label="Layar penuh">${icon('fa-expand')}</button></div>
    ${hasGeo ? html`<div class="mini" id="mini" hidden><div id="minimap"></div></div>` : ''}
    ${plan ? html`<div class="mini plan" id="plan" hidden><div><img src="${plan}" alt="Denah ${b.name}">${dots.map(p => html`${p.s === cur && scene.heading != null ? html`<span class="plan-cone" style="left:${+p.x}%;top:${+p.y}%"><i></i></span>` : ''}<a class="plan-dot" href="#/tur/${b.slug}/${p.s.slug}" style="left:${+p.x}%;top:${+p.y}%" title="${p.s.title}" aria-label="${p.s.title}" ${p.s === cur ? html`aria-current="true"` : ''}></a>`)}</div></div>` : ''}
    <div class="t-bottom"><button class="btn" data-a="scenes" aria-expanded="false" aria-controls="strip">${icon('fa-images')} Daftar titik <span>${ix + 1}/${b.scenes.length}</span></button>${hasGeo ? html`<button class="btn" data-a="mini" aria-expanded="false" aria-controls="mini">${icon('fa-map')} Peta</button><a class="btn" id="walk" hidden href="#/dunia/${b.slug}/${scene.slug}">${icon('fa-person-walking')} Jalan</a>` : ''}
      ${plan ? html`<button class="btn" data-a="plan" aria-expanded="false" aria-controls="plan">${icon('fa-map-location')} Denah</button>` : ''}${marks ? html`<button class="btn" data-a="mem" aria-pressed="true">${icon('fa-heart')} Kenangan <span id="memn">0</span></button><button class="btn primary" data-a="add">${icon('fa-plus')} Tambah kenangan</button>` : ''}</div>
    <div class="strip" id="strip" hidden>${b.scenes.map(s => html`<a href="#/tur/${b.slug}/${s.slug}" ${s === cur ? html`aria-current="true"` : ''}>${s.thumbnail_url ? thumb(s.thumbnail_url) : html`<div class="noimg">${icon(s.provider === 'model_3d' ? 'fa-cube' : 'fa-street-view')}</div>`}<span>${s.title}</span>${s.times.length > 1 ? html`<small>${icon('fa-clock-rotate-left')} ${s.times.length} waktu</small>` : ''}</a>`)}</div>
    <div class="place" id="place" hidden><p>Tekan bagian panorama yang ingin Anda beri kenangan. Geser untuk memutar.</p><button class="btn small" data-a="cancel">Batal</button></div>
    <aside class="side" id="side" hidden></aside></div>`);
  const T = $('#tour', el), pano = $('#pano', el), load = $('#load', el), btn = a => $(`[data-a="${a}"]`, T);
  photos().then(f => { const w = $('#walk', T); if (w && (walkable(scene, f) || flyable(scene))) { w.hidden = false; if (!walkable(scene, f)) render(w, html`${icon('fa-feather')} Terbang`); } });
  let v, hs = [], cm = [], showMem = true, draft = null, dead = false, mini, cone, slide;

  // ------------------------------------------------------------ hotspot
  function openHotspot(h) {
    if (h.type === 'scene') {
      const s = h.target_scene_id ? c.sceneById(h.target_scene_id) : c.byId(h.target_building_id)?.scenes[0], B = s && c.byId(s.building_id);
      if (!s || !B) return toast('Titik tujuan belum diterbitkan.', true);
      if (B === b && set.walk && scene.heading != null && !h.style?.nowalk) facing = { dir: scene.heading + h.yaw };
      const jump = () => { location.hash = `#/tur/${B.slug}/${s.slug}`; };
      if (h.transition === 'none' || !v.look || matchMedia('(prefers-reduced-motion: reduce)').matches) return jump();
      if (h.transition === 'zoom') v.look(h.pitch, h.yaw, 45);
      T.classList.add('leaving'); return setTimeout(jump, h.transition === 'zoom' ? 600 : 300);
    }
    const m = h.media_url && url(h.media_url), t = h.target_url && url(h.target_url);
    if (h.type === 'model') return modal(html`<h2>${h.title}</h2><div class="embed" id="m3"></div><p>${h.description}</p>`, { cls: 'wide' }) && openScene($('#m3'), { provider: 'model_3d', model_url: h.target_url, title: h.title }, { onLoad() {}, onError: x => toast(x, true) });
    if (h.type === 'link' && /^(mailto|tel):/i.test(t)) { location.href = t; return; }
    const film = h.type === 'video' && videoEmbed(h.media_url), loud = ['video', 'audio'].includes(h.type) && !song.paused; if (loud) song.pause();
    const body = { sticker: () => '', image: () => html`<img class="full" src="${m}" alt="${h.title}">`, video: () => film ? html`<iframe class="embed" src="${film}" title="${h.title}" allow="autoplay; fullscreen; encrypted-media" allowfullscreen></iframe>` : html`<video class="full" src="${m}" controls autoplay playsinline></video>`, audio: () => html`<audio src="${m}" controls autoplay></audio>`,
      kuula: () => html`<iframe class="embed" src="${kuulaEmbed(h.target_url)}" title="${h.title}" allow="fullscreen; gyroscope; accelerometer"></iframe>`,
      external_panorama: () => { try { return html`<iframe class="embed" src="${kuulaEmbed(h.target_url)}" title="${h.title}" allow="fullscreen; gyroscope; accelerometer"></iframe>`; } catch { return ''; } } }[h.type];
    const doc = m && /\.pdf($|\?)/i.test(m);
    modal(html`<h2>${h.title}</h2>${body ? body() : m && !doc ? html`<img class="full" src="${m}" alt="${h.title}">` : ''}${h.description && html`<p class="pre">${h.description}</p>`}<div class="row">${doc ? html`<a class="btn primary" href="${m}" target="_blank" rel="noopener">Buka dokumen</a>` : ''}${t && h.type !== 'kuula' ? html`<a class="btn primary" href="${t}" target="_blank" rel="noopener noreferrer">Buka ${new URL(t).hostname}</a>` : ''}</div>`, { cls: (body || m) && h.type !== 'sticker' ? 'wide' : '', onClose: () => { if (loud && !dead) playSong(tune, set.volume); } });
  }
  async function openComment(k) {
    const wait = k.moderation_status !== 'approved', cat = c.categories.find(x => x.id === k.category_id), d = modal(html`<p class="meta">${cat?.name || 'Kenangan'}</p><h2>${k.title}</h2><div id="kphoto"></div><p class="pre">${k.content}</p><p class="meta">${k.nickname}, ${date(k.published_at || k.created_at)}</p>${wait ? html`<p class="note">${k.moderation_status === 'rejected' ? 'Ditolak.' : 'Menunggu persetujuan.'} Hanya pengelola yang melihat ini.</p><div class="row end"><button class="btn primary" data-m="approved">Setujui</button>${k.moderation_status === 'pending' ? html`<button class="btn" data-m="rejected">Tolak</button>` : ''}</div>` : html`<div class="row end"><button class="btn small" data-link>Salin link</button><button class="btn small" data-report>Laporkan</button></div>`}`);
    if (wait) on(d, 'click', '[data-m]', (e, t) => busy(t, async () => { Object.assign(k, await moderateComment(k.id, t.dataset.m)); cm = cm.filter(x => x.moderation_status !== 'rejected'); d.close(); count(); paint(); toast(k.moderation_status === 'approved' ? 'Kenangan disetujui dan sudah tampil.' : 'Kenangan ditolak.'); }));
    else {
      $('[data-link]', d).onclick = () => share(k.title, `#/tur/${b.slug}/${scene.slug}?k=${k.id}`);
      $('[data-report]', d).onclick = e => busy(e.currentTarget, async () => { await reportComment(k.id); d.close(); toast('Laporan diterima. Pengelola akan memeriksanya.'); });
    }
    if (k.photo_path) { const u = await commentPhoto(k.photo_path); if (u) render($('#kphoto', d), html`<img class="full" src="${u}" alt="Foto dari ${k.nickname}">`); }
  }
  const count = () => { $('#memn', T).textContent = cm.filter(k => k.moderation_status === 'approved').length; };
  function paint() {
    const mute = h => ['text', 'sticker'].includes(h.type) && !h.description && !h.target_url; // teks dan gambar tanpa isi hanya hiasan
    v.setHotspots([...(set.nadir ? [{ id: 'nadir', type: 'sticker', title: 'Logo', media_url: set.nadir, pitch: -90, yaw: 0, style: { mode: 'lantai', size: set.nadir_size || 60 } }] : []), ...hs.map(h => ({ ...h, onClick: mute(h) ? null : openHotspot })), ...(showMem ? cm.map(k => ({ id: 'c' + k.id, type: 'memory', cls: k.moderation_status === 'approved' ? 'hs-comment' : 'hs-draft', icon: c.categories.find(x => x.id === k.category_id)?.icon || 'fa-heart', title: k.moderation_status === 'pending' ? 'Menunggu: ' + k.title : k.title, pitch: k.pitch, yaw: k.yaw, onClick: () => openComment(k) })) : []),
      ...(draft ? [{ id: 'draft', type: 'memory', cls: 'hs-draft', icon: 'fa-location-dot', title: 'Kenangan Anda di sini', ...draft }] : [])]);
  }

  // ------------------------------------------------------------ kenangan
  function placing(b) { v.pick(b); $('#place', T).hidden = !b; T.classList.toggle('placing', b); if (b) { $('#side', T).hidden = true; $('#strip', T).hidden = true; } }
  function stopDraft() { draft = null; $('#side', T).hidden = true; placing(false); paint(); }
  function picked(p) {
    draft = p; paint(); placing(false);
    const side = render($('#side', T), html`<h2>Kenangan di titik ini</h2><form><label class="field">Nama atau nickname<input name="nickname" required minlength="2" maxlength="40" autocomplete="nickname"></label><label class="field">Kategori<select name="category">${c.categories.filter(x => x.kind === 'comment').map(x => html`<option value="${x.id}">${x.name}</option>`)}</select></label>
      <label class="field">Judul<input name="title" required minlength="3" maxlength="100"></label><label class="field">Cerita Anda<textarea name="content" rows="5" required minlength="5" maxlength="1500"></textarea></label><label class="field">Foto (opsional)<input type="file" name="photo" accept="image/jpeg,image/png,image/webp"></label>${honeypot}
      <p class="note">Kiriman tidak langsung tampil. Pengelola memeriksanya dulu. Nama, cerita, dan foto terlihat oleh umum setelah disetujui; data lokasi pada foto dihapus otomatis.</p>
      <div class="row"><button class="btn primary">Kirim</button><button type="button" class="btn" data-move>Pindahkan titik</button><button type="button" class="btn" data-x>Batal</button></div></form>`);
    side.hidden = false; $('input', side).focus({ preventScroll: true });
    $('[data-move]', side).onclick = () => placing(true); $('[data-x]', side).onclick = stopDraft;
    $('form', side).onsubmit = e => { e.preventDefault(); const f = Object.fromEntries(new FormData(e.target)); busy($('.primary', side), async () => { await sendComment({ ...f, ...draft, scene: scene.id }, f.photo?.size ? f.photo : null); stopDraft(); modal(html`<h2>Kenangan terkirim</h2><p>Terima kasih. Tulisan Anda menunggu persetujuan pengelola, jadi belum terlihat di panorama.</p><button class="btn primary" data-close>Lanjut menjelajah</button>`); }); };
  }

  // ------------------------------------------------------------ peta mini
  async function miniMap() {
    await needMap(); if (dead) return;
    const geo = b.scenes.map(s => s === cur ? scene : s).filter(s => s.latitude != null), pts = geo.length ? geo : [{ latitude: b.latitude, longitude: b.longitude, title: b.name }];
    mini = L.map($('#minimap', T), { zoomControl: false, attributionControl: true }); mini.attributionControl.setPrefix(false); layers().sat.addTo(mini);
    pts.forEach(s => L.circleMarker([s.latitude, s.longitude], { radius: s === scene ? 8 : 6, color: '#fff', weight: 2, fillColor: s === scene || !s.slug ? '#f7c21a' : '#12336e', fillOpacity: 1 }).addTo(mini).bindTooltip(s.title).on('click', () => { if (s.slug) location.hash = `#/tur/${b.slug}/${s.slug}`; }));
    if (scene.latitude != null && scene.heading != null) { cone = L.marker([scene.latitude, scene.longitude], { icon: L.divIcon({ className: 'cone', html: '<i></i>', iconSize: [70, 70] }), interactive: false, zIndexOffset: -100 }).addTo(mini); aim(v?.view?.() || { yaw: scene.initial_yaw }); }
    if (pts.length > 1) mini.fitBounds(pts.map(s => [s.latitude, s.longitude]), { padding: [24, 24], maxZoom: 18 }); else mini.setView([pts[0].latitude, pts[0].longitude], 17); // tanpa GPS foto, hanya lokasi bangunan yang ditunjukkan
  }
  const aim = w => { const i = cone?.getElement()?.firstElementChild, j = $('.plan-cone i', T); if (i) i.style.transform = `rotate(${scene.heading + w.yaw}deg)`; if (j) j.style.transform = `rotate(${scene.heading + w.yaw - (set.plan.north || 0)}deg)`; };

  // ------------------------------------------------------------ kontrol
  const act = {
    in: () => v.zoom?.(-12), out: () => v.zoom?.(12), reset: () => v.reset?.(), rotate: () => v.rotate(!v.rotating),
    gyro: async () => { const r = await v.gyro?.(); if (r === null) return toast('Perangkat ini tidak punya sensor gerak, atau izinnya belum diberikan.', true); btn('gyro').setAttribute('aria-pressed', !!r); },
    full: () => { const b = !T.classList.contains('bare'); bare(b); if (b) document.documentElement.requestFullscreen?.().catch(() => {}); else if (document.fullscreenElement) document.exitFullscreen(); },
    info: () => modal(html`<h2>${b.name}</h2><p>${b.description}</p><p>${scene.description}</p><dl class="facts"><dt>Kategori</dt><dd>${b.category?.name}</dd><dt>Alamat</dt><dd>${b.address || 'Data belum tersedia'}</dd>${scene.altitude_m > 5 ? html`<dt>Tinggi kamera</dt><dd>sekitar ${Math.round(scene.altitude_m)} m dari titik lepas landas</dd>` : ''}</dl><a class="btn" href="#/bangunan/${b.slug}">Halaman lengkap dan ulasan</a>`),
    share: () => { const w = v.angular && v.view(); share(`${scene.title}, ${b.name}`, `#/tur/${b.slug}/${scene.slug}` + (w ? `?v=${w.pitch.toFixed(1)},${w.yaw.toFixed(1)},${w.hfov.toFixed(0)}` : '')); },
    help, scenes: t => { const s = $('#strip', T); s.hidden = !s.hidden; t.setAttribute('aria-expanded', !s.hidden); if (!s.hidden) $('[aria-current]', s)?.scrollIntoView({ inline: 'center', block: 'nearest' }); },
    era: t => { eras = !eras; $('#eras', T).hidden = !eras; t.setAttribute('aria-expanded', eras); },
    song: t => { pref('bisu', !pref('bisu')); t.setAttribute('aria-pressed', !pref('bisu')); playSong(tune, set.volume); },
    plan: t => { const m = $('#plan', T); if (m.hidden && $('#mini', T)?.hidden === false) act.mini(btn('mini')); m.hidden = !m.hidden; pref('denah', !m.hidden); t.setAttribute('aria-expanded', !m.hidden); if (!m.hidden && v?.view?.()) aim(v.view()); },
    mini: t => { const m = $('#mini', T); if (m.hidden && $('#plan', T)?.hidden === false) act.plan(btn('plan')); m.hidden = !m.hidden; pref('mini', !m.hidden); t.setAttribute('aria-expanded', !m.hidden); if (!m.hidden) mini ? mini.invalidateSize() : miniMap().catch(e => toast(e.message, true)); },
    mem: t => { showMem = !showMem; t.setAttribute('aria-pressed', showMem); paint(); }, cancel: stopDraft,
    add: () => { if (state.offline) return toast('Server sedang tidak terjangkau, jadi kenangan belum bisa dikirim.', true); if (!v.view()) return toast('Panorama belum siap. Tunggu sebentar, lalu coba lagi.', true); showMem = true; btn('mem').setAttribute('aria-pressed', true); placing(true); }
  };
  on(T, 'click', '[data-a]', (e, t) => { if (load.isConnected && !['help', 'info', 'scenes', 'full'].includes(t.dataset.a)) return; act[t.dataset.a](t); });
  wireBookmarks(T);
  // Berganti waktu mempertahankan arah kompas, supaya sisi yang dilihat tetap sama.
  on(T, 'click', '[data-era]', () => { const w = v?.angular && v.view(); if (w && scene.heading != null) facing = { dir: scene.heading + w.yaw, pitch: w.pitch, hfov: local ? w.hfov : undefined }; });
  // Layar penuh hanya menyisakan panorama, hotspot, dan tombol keluar. iPhone tidak punya API layar penuh, di sana cukup tampilannya yang dibersihkan.
  function bare(b) { clean = b; T.classList.toggle('bare', b); const t = btn('full'); t.setAttribute('aria-label', b ? 'Keluar dari layar penuh' : 'Layar penuh'); render(t, icon(b ? 'fa-compress' : 'fa-expand')); v?.resize?.(); }
  const left = () => { if (!document.fullscreenElement) bare(false); };
  document.addEventListener('fullscreenchange', left);
  if (clean) bare(true);
  const key = e => { if (e.key === 'Escape' && T.classList.contains('placing')) stopDraft(); else if (e.key === 'Escape' && T.classList.contains('bare') && !document.querySelector('dialog[open]')) act.full(); else if (e.key.toLowerCase() === 'f' && !/INPUT|TEXTAREA|SELECT/.test(e.target.tagName) && !e.ctrlKey && !e.metaKey && !document.querySelector('dialog[open]')) act.full(); };
  addEventListener('keydown', key);

  // ------------------------------------------------------------ pemuatan
  const fail = m => { if (dead) return; load.isConnected || T.append(load); load.classList.remove('done'); render(load, html`<div><strong>Panorama belum bisa ditampilkan</strong><span>${m || 'Berkasnya gagal diunduh. Periksa koneksi Anda.'}</span><div class="row"><button class="btn primary" data-retry>Coba lagi</button><a class="btn" href="#/bangunan/${b.slug}">Kembali</a></div></div>`); $('[data-retry]', load).onclick = () => location.reload(); };
  // Putar slide: pindah ke titik berikutnya sampai pengunjung menyentuh layar.
  const pace = embed?.play || set.play || 0, halt = e => { if (!e.target.closest?.('.intro')) { still = b.id; clearTimeout(slide); } if (song.paused) playSong(embed?.quiet ? '' : tune, set.volume); };
  const roll = () => { if (pace && still !== b.id && b.scenes.length > 1) slide = setTimeout(() => { if (document.querySelector('dialog[open]')) return roll(); T.classList.add('leaving'); setTimeout(() => { if (!dead) location.hash = `#/tur/${b.slug}/${b.scenes[(ix + 1) % b.scenes.length].slug}`; }, 300); }, Math.max(4, pace) * 1000); };
  T.addEventListener('pointerdown', halt, true); addEventListener('keydown', halt);
  const greet = set.intro && !greeted.has(b.id) && !['h', 'k', 'v'].some(k => qs.has(k)); greeted.add(b.id);
  const hello = greet && new Promise(res => { const i = document.createElement('section'); i.className = 'intro'; i.setAttribute('aria-label', 'Pembuka tur'); render(i, html`<div><h2>${set.intro_title || b.name}</h2>${set.intro_text && html`<p class="pre">${set.intro_text}</p>`}<button class="btn primary big">Mulai tur</button></div>`); T.append(i); $('button', i).onclick = () => { i.remove(); playSong(embed?.quiet ? '' : tune, set.volume); res(); }; });
  if (!greet) playSong(embed?.quiet ? '' : tune, set.volume);
  const q = (qs.get('v') || '').split(',').map(Number), start = q.length === 3 && q.every(Number.isFinite) ? { pitch: q[0], yaw: q[1], hfov: q[2] } : from != null && scene.heading != null && marks ? { pitch: from.pitch ?? scene.initial_pitch, yaw: wrap(from.dir - scene.heading), hfov: from.hfov ?? (local ? scene.initial_hfov : undefined) } : null;
  if (local) await needPano();
  if (dead) return;
  const data = marks ? Promise.all([hotspots(scene.id, [scene, ...b.scenes].map(s => s.id)), comments(scene.id, qs.get('k'))]).catch(e => { toast('Hotspot belum bisa dimuat: ' + e.message, true); return [[], []]; }) : hotspots(scene.id).then(h => [h, []], () => [[], []]);
  v = openScene(pano, scene, {
    startView: start, speed: set.rotate || 1, onPick: picked, onView: w => aim(w), onProgress: p => { $('#prog', T) && ($('#prog', T).value = p); }, onError: fail, onPost: p => { if (p?.title && !/^(DJI|IMG|PANO|DSC)[_-]/i.test(p.title)) $('.t-title h1', T).textContent = p.title; },
    onKuulaHotspot: h => { const own = hs.find(x => x.title === h.name); if (own) openHotspot(own); },
    async onLoad() {
      load.classList.add('done'); setTimeout(() => load.classList.contains('done') && load.remove(), 400);
      if (motion) v.gyro?.(); else if ((embed?.spin || set.rotate) && still !== b.id && !matchMedia('(prefers-reduced-motion: reduce)').matches) v.rotate(true);
      if (!counted.has(scene.id)) { counted.add(scene.id); countView(scene.id).catch(() => {}); }
      [hs, cm] = await data; if (dead) return;
      hs = hs.filter(h => h.type !== 'scene' || !c.sceneById(h.target_scene_id)?.now); // foto lama dibuka dari garis waktu titiknya, bukan sebagai titik lain
      if (v.angular) {
        paint(); count();
        const h = hs.find(x => x.id === qs.get('h')), k = cm.find(x => x.id === qs.get('k'));
        if (h || k) { v.look((h || k).pitch, (h || k).yaw); setTimeout(() => !dead && (h ? h.type !== 'scene' && openHotspot(h) : openComment(k)), 1000); }
      } else if (hs.length) { // Model 3D: titik sudut tidak bisa ditempel, jadi hotspot tampil sebagai daftar.
        render($('#side', T), html`<h2>Info di titik ini</h2><ul class="hs-list">${hs.map((x, i) => html`<li><button data-h="${i}">${icon(x.icon || HOTSPOT[x.type][1])}${x.title}</button></li>`)}</ul>`).hidden = false; $('#side', T).classList.add('list');
        on($('#side', T), 'click', '[data-h]', (e, t) => openHotspot(hs[t.dataset.h]));
      }
      await hello; if (dead) return;
      const own = hs.find(h => h.style?.auto && h.type !== 'scene' && !opened.has(h.id));
      if (own && !['h', 'k'].some(k => qs.has(k))) { opened.add(own.id); openHotspot(own); }
      roll();
      if (!pref('helped') && v.angular) { pref('helped', true); toast('Geser untuk melihat sekeliling. Tekan penanda untuk membukanya.'); }
    }
  });
  v.onRotate = r => btn('rotate').setAttribute('aria-pressed', r); v.onGyro = r => { if (!dead) motion = r; btn('gyro').setAttribute('aria-pressed', r); };
  if (!v.zoom) ['in', 'out'].forEach(a => { btn(a).hidden = true; });
  if (!v.reset) btn('reset').hidden = true;
  if (!v.gyro || !matchMedia('(pointer: coarse)').matches) btn('gyro').hidden = true;
  if (hasGeo && (pref('mini') ?? matchMedia('(min-width: 900px)').matches)) act.mini(btn('mini'));
  if (plan && pref('denah') !== false && matchMedia('(min-width: 900px)').matches) act.plan(btn('plan'));
  const next = b.scenes[ix + 1];
  if (next?.thumbnail_url) new Image().src = url(next.thumbnail_url);
  return () => { dead = true; clearTimeout(slide); removeEventListener('keydown', halt); removeEventListener('keydown', key); document.removeEventListener('fullscreenchange', left); if (!location.hash.startsWith('#/tur/')) { clean = motion = false; still = null; song.pause(); if (document.fullscreenElement) document.exitFullscreen(); } mini?.remove(); v?.destroy(); };
}
