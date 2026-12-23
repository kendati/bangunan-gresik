/* global L */
import { $, html, render, icon, url, modal, busy, toast, on, date } from '../lib/dom.js';
import { hotspots, comments, commentPhoto, sendComment, reportComment, moderateComment, state } from '../services/api.js';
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

export const help = () => modal(html`<h2>Cara menjelajah</h2><dl class="help"><dt>${icon('fa-hand')} Memutar</dt><dd>Geser panorama dengan jari atau mouse. Di keyboard, pakai tombol panah.</dd><dt>${icon('fa-magnifying-glass-plus')} Zoom</dt><dd>Cubit layar, gulir roda mouse, atau tekan tombol + dan −.</dd>
  <dt>${icon('fa-location-arrow')} Pindah lokasi</dt><dd>Tekan penanda panah di dalam panorama, atau pilih dari Daftar titik.</dd><dt>${icon('fa-person-walking')} Jalan</dt><dd>Di titik yang punya tombol ini, Anda bisa berjalan di dalam fotonya.</dd><dt>${icon('fa-info')} Hotspot</dt><dd>Tekan ikon lain untuk membuka informasi, foto, video, atau tautan.</dd>
  <dt>${icon('fa-heart')} Kenangan</dt><dd>Tekan Tambah kenangan, lalu tekan bagian panorama yang berarti bagi Anda. Tulisan tampil setelah diperiksa pengelola.</dd></dl><button class="btn primary" data-close>Mengerti</button>`);

let clean = false, motion = false; // layar penuh dan giroskop tetap menyala saat pindah titik
export default async function tour(el, c, [slug, sceneSlug], qs) {
  const b = c.bySlug(slug), scene = sceneSlug ? b?.scenes.find(s => s.slug === sceneSlug) : b?.scenes[0];
  if (!scene) { document.body.classList.remove('touring'); render(el, html`<div class="wrap page"><h1>Panorama tidak ditemukan</h1><p>Titik ini mungkin sudah dipindahkan atau belum diterbitkan.</p><a class="btn primary" href="${b ? '#/bangunan/' + b.slug : '#/'}">${b ? 'Ke halaman ' + b.name : 'Lihat semua lokasi'}</a></div>`); return; }
  const local = scene.provider === 'local_pannellum', ix = b.scenes.indexOf(scene), marks = scene.provider !== 'model_3d', hasGeo = b.latitude != null || b.scenes.some(s => s.latitude != null);
  document.title = `${scene.title}, ${b.name} | JESIKA`;
  visit(`${b.slug}/${scene.slug}`);
  render(el, html`<div class="tour" id="tour"><div class="pano" id="pano"></div>
    <div class="load" id="load" role="status">${scene.thumbnail_url ? html`<img src="${url(scene.thumbnail_url)}" alt="">` : ''}<div><strong>${scene.title}</strong><span id="loadt">Memuat ${scene.provider === 'model_3d' ? 'model 3D' : 'panorama'}</span><progress id="prog"></progress></div></div>
    <header class="t-top"><a class="icon-btn" href="#/bangunan/${b.slug}" aria-label="Kembali ke ${b.name}">${icon('fa-arrow-left')}</a><div class="t-title"><nav aria-label="Remah roti"><a href="#/jelajah">Jelajah</a> / <a href="#/bangunan/${b.slug}">${b.name}</a></nav><h1>${scene.title}</h1></div>
      <div class="t-act">${scene.is_sample && html`<span class="tag warn">DEMO</span>`}<button class="icon-btn" data-a="info" aria-label="Informasi lokasi">${icon('fa-circle-info')}</button>${bookmarkBtn(b)}<button class="icon-btn" data-a="share" aria-label="Bagikan arah pandang ini">${icon('fa-share-nodes')}</button><button class="icon-btn" data-a="help" aria-label="Bantuan">${icon('fa-question')}</button></div></header>
    <div class="t-ctl" role="toolbar" aria-label="Kontrol panorama"><button class="icon-btn" data-a="in" aria-label="Perbesar">${icon('fa-plus')}</button><button class="icon-btn" data-a="out" aria-label="Perkecil">${icon('fa-minus')}</button><button class="icon-btn" data-a="reset" aria-label="Kembali ke arah awal">${icon('fa-crosshairs')}</button><button class="icon-btn" data-a="rotate" aria-pressed="false" aria-label="Putar otomatis">${icon('fa-rotate')}</button>
      <button class="icon-btn" data-a="gyro" aria-pressed="false" aria-label="Ikuti gerakan perangkat">${icon('fa-mobile-screen')}</button><button class="icon-btn" data-a="full" aria-label="Layar penuh">${icon('fa-expand')}</button></div>
    ${hasGeo ? html`<div class="mini" id="mini" hidden><div id="minimap"></div></div>` : ''}
    <div class="t-bottom"><button class="btn" data-a="scenes" aria-expanded="false" aria-controls="strip">${icon('fa-images')} Daftar titik <span>${ix + 1}/${b.scenes.length}</span></button>${hasGeo ? html`<button class="btn" data-a="mini" aria-expanded="false" aria-controls="mini">${icon('fa-map')} Peta</button><a class="btn" id="walk" hidden href="#/dunia/${b.slug}/${scene.slug}">${icon('fa-person-walking')} Jalan</a>` : ''}
      ${marks ? html`<button class="btn" data-a="mem" aria-pressed="true">${icon('fa-heart')} Kenangan <span id="memn">0</span></button><button class="btn primary" data-a="add">${icon('fa-plus')} Tambah kenangan</button>` : ''}</div>
    <div class="strip" id="strip" hidden>${b.scenes.map(s => html`<a href="#/tur/${b.slug}/${s.slug}" ${s === scene ? html`aria-current="true"` : ''}>${s.thumbnail_url ? thumb(s.thumbnail_url) : html`<div class="noimg">${icon(s.provider === 'model_3d' ? 'fa-cube' : 'fa-street-view')}</div>`}<span>${s.title}</span></a>`)}</div>
    <div class="place" id="place" hidden><p>Tekan bagian panorama yang ingin Anda beri kenangan. Geser untuk memutar.</p><button class="btn small" data-a="cancel">Batal</button></div>
    <aside class="side" id="side" hidden></aside></div>`);
  const T = $('#tour', el), pano = $('#pano', el), load = $('#load', el), btn = a => $(`[data-a="${a}"]`, T);
  photos().then(f => { const w = $('#walk', T); if (w && (walkable(scene, f) || flyable(scene))) { w.hidden = false; if (!walkable(scene, f)) render(w, html`${icon('fa-feather')} Terbang`); } });
  let v, hs = [], cm = [], showMem = true, draft = null, dead = false, mini, cone;

  // ------------------------------------------------------------ hotspot
  function openHotspot(h) {
    if (h.type === 'scene') {
      const s = h.target_scene_id ? c.sceneById(h.target_scene_id) : c.byId(h.target_building_id)?.scenes[0], B = s && c.byId(s.building_id);
      if (!s || !B) return toast('Titik tujuan belum diterbitkan.', true);
      const jump = () => { location.hash = `#/tur/${B.slug}/${s.slug}`; };
      if (h.transition === 'none' || !v.look || matchMedia('(prefers-reduced-motion: reduce)').matches) return jump();
      if (h.transition === 'zoom') v.look(h.pitch, h.yaw, 45);
      T.classList.add('leaving'); return setTimeout(jump, h.transition === 'zoom' ? 600 : 300);
    }
    const m = h.media_url && url(h.media_url), t = h.target_url && url(h.target_url);
    if (h.type === 'model') return modal(html`<h2>${h.title}</h2><div class="embed" id="m3"></div><p>${h.description}</p>`, { cls: 'wide' }) && openScene($('#m3'), { provider: 'model_3d', model_url: h.target_url, title: h.title }, { onLoad() {}, onError: x => toast(x, true) });
    const body = { image: () => html`<img class="full" src="${m}" alt="${h.title}">`, video: () => html`<video class="full" src="${m}" controls autoplay playsinline></video>`, audio: () => html`<audio src="${m}" controls autoplay></audio>`,
      kuula: () => html`<iframe class="embed" src="${kuulaEmbed(h.target_url)}" title="${h.title}" allow="fullscreen; gyroscope; accelerometer"></iframe>`,
      external_panorama: () => { try { return html`<iframe class="embed" src="${kuulaEmbed(h.target_url)}" title="${h.title}" allow="fullscreen; gyroscope; accelerometer"></iframe>`; } catch { return ''; } } }[h.type];
    const doc = m && /\.pdf($|\?)/i.test(m);
    modal(html`<h2>${h.title}</h2>${body ? body() : m && !doc ? html`<img class="full" src="${m}" alt="${h.title}">` : ''}${h.description && html`<p class="pre">${h.description}</p>`}<div class="row">${doc ? html`<a class="btn primary" href="${m}" target="_blank" rel="noopener">Buka dokumen</a>` : ''}${t && h.type !== 'kuula' ? html`<a class="btn primary" href="${t}" target="_blank" rel="noopener noreferrer">Buka ${new URL(t).hostname}</a>` : ''}</div>`, { cls: body || m ? 'wide' : '' });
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
    v.setHotspots([...hs.map(h => ({ ...h, onClick: openHotspot })), ...(showMem ? cm.map(k => ({ id: 'c' + k.id, type: 'memory', cls: k.moderation_status === 'approved' ? 'hs-comment' : 'hs-draft', icon: c.categories.find(x => x.id === k.category_id)?.icon || 'fa-heart', title: k.moderation_status === 'pending' ? 'Menunggu: ' + k.title : k.title, pitch: k.pitch, yaw: k.yaw, onClick: () => openComment(k) })) : []),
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
    const geo = b.scenes.filter(s => s.latitude != null), pts = geo.length ? geo : [{ latitude: b.latitude, longitude: b.longitude, title: b.name }];
    mini = L.map($('#minimap', T), { zoomControl: false, attributionControl: true }); mini.attributionControl.setPrefix(false); layers().sat.addTo(mini);
    pts.forEach(s => L.circleMarker([s.latitude, s.longitude], { radius: s === scene ? 8 : 6, color: '#fff', weight: 2, fillColor: s === scene || !s.slug ? '#f7c21a' : '#12336e', fillOpacity: 1 }).addTo(mini).bindTooltip(s.title).on('click', () => { if (s.slug) location.hash = `#/tur/${b.slug}/${s.slug}`; }));
    if (scene.latitude != null && scene.heading != null) { cone = L.marker([scene.latitude, scene.longitude], { icon: L.divIcon({ className: 'cone', html: '<i></i>', iconSize: [70, 70] }), interactive: false, zIndexOffset: -100 }).addTo(mini); aim(v?.view?.() || { yaw: scene.initial_yaw }); }
    if (pts.length > 1) mini.fitBounds(pts.map(s => [s.latitude, s.longitude]), { padding: [24, 24], maxZoom: 18 }); else mini.setView([pts[0].latitude, pts[0].longitude], 17); // tanpa GPS foto, hanya lokasi bangunan yang ditunjukkan
  }
  const aim = w => { const i = cone?.getElement()?.firstElementChild; if (i) i.style.transform = `rotate(${scene.heading + w.yaw}deg)`; };

  // ------------------------------------------------------------ kontrol
  const act = {
    in: () => v.zoom?.(-12), out: () => v.zoom?.(12), reset: () => v.reset?.(), rotate: () => v.rotate(!v.rotating),
    gyro: async () => { const r = await v.gyro?.(); if (r === null) return toast('Perangkat ini tidak punya sensor gerak, atau izinnya belum diberikan.', true); btn('gyro').setAttribute('aria-pressed', !!r); },
    full: () => { const b = !T.classList.contains('bare'); bare(b); if (b) document.documentElement.requestFullscreen?.().catch(() => {}); else if (document.fullscreenElement) document.exitFullscreen(); },
    info: () => modal(html`<h2>${b.name}</h2><p>${b.description}</p><p>${scene.description}</p><dl class="facts"><dt>Kategori</dt><dd>${b.category?.name}</dd><dt>Alamat</dt><dd>${b.address || 'Data belum tersedia'}</dd>${scene.altitude_m > 5 ? html`<dt>Tinggi kamera</dt><dd>sekitar ${Math.round(scene.altitude_m)} m dari titik lepas landas</dd>` : ''}</dl><a class="btn" href="#/bangunan/${b.slug}">Halaman lengkap dan ulasan</a>`),
    share: () => { const w = v.angular && v.view(); share(`${scene.title}, ${b.name}`, `#/tur/${b.slug}/${scene.slug}` + (w ? `?v=${w.pitch.toFixed(1)},${w.yaw.toFixed(1)},${w.hfov.toFixed(0)}` : '')); },
    help, scenes: t => { const s = $('#strip', T); s.hidden = !s.hidden; t.setAttribute('aria-expanded', !s.hidden); if (!s.hidden) $('[aria-current]', s)?.scrollIntoView({ inline: 'center', block: 'nearest' }); },
    mini: t => { const m = $('#mini', T); m.hidden = !m.hidden; pref('mini', !m.hidden); t.setAttribute('aria-expanded', !m.hidden); if (!m.hidden) mini ? mini.invalidateSize() : miniMap().catch(e => toast(e.message, true)); },
    mem: t => { showMem = !showMem; t.setAttribute('aria-pressed', showMem); paint(); }, cancel: stopDraft,
    add: () => { if (state.offline) return toast('Server sedang tidak terjangkau, jadi kenangan belum bisa dikirim.', true); if (!v.view()) return toast('Panorama belum siap. Tunggu sebentar, lalu coba lagi.', true); showMem = true; btn('mem').setAttribute('aria-pressed', true); placing(true); }
  };
  on(T, 'click', '[data-a]', (e, t) => { if (load.isConnected && !['help', 'info', 'scenes', 'full'].includes(t.dataset.a)) return; act[t.dataset.a](t); });
  wireBookmarks(T);
  // Layar penuh hanya menyisakan panorama, hotspot, dan tombol keluar. iPhone tidak punya API layar penuh, di sana cukup tampilannya yang dibersihkan.
  function bare(b) { clean = b; T.classList.toggle('bare', b); const t = btn('full'); t.setAttribute('aria-label', b ? 'Keluar dari layar penuh' : 'Layar penuh'); render(t, icon(b ? 'fa-compress' : 'fa-expand')); v?.resize?.(); }
  const left = () => { if (!document.fullscreenElement) bare(false); };
  document.addEventListener('fullscreenchange', left);
  if (clean) bare(true);
  const key = e => { if (e.key === 'Escape' && T.classList.contains('placing')) stopDraft(); else if (e.key === 'Escape' && T.classList.contains('bare') && !document.querySelector('dialog[open]')) act.full(); else if (e.key.toLowerCase() === 'f' && !/INPUT|TEXTAREA|SELECT/.test(e.target.tagName) && !e.ctrlKey && !e.metaKey && !document.querySelector('dialog[open]')) act.full(); };
  addEventListener('keydown', key);

  // ------------------------------------------------------------ pemuatan
  const fail = m => { if (dead) return; load.isConnected || T.append(load); load.classList.remove('done'); render(load, html`<div><strong>Panorama belum bisa ditampilkan</strong><span>${m || 'Berkasnya gagal diunduh. Periksa koneksi Anda.'}</span><div class="row"><button class="btn primary" data-retry>Coba lagi</button><a class="btn" href="#/bangunan/${b.slug}">Kembali</a></div></div>`); $('[data-retry]', load).onclick = () => location.reload(); };
  const q = (qs.get('v') || '').split(',').map(Number), start = q.length === 3 && q.every(Number.isFinite) ? { pitch: q[0], yaw: q[1], hfov: q[2] } : null;
  if (local) await needPano();
  if (dead) return;
  const data = marks ? Promise.all([hotspots(scene.id), comments(scene.id, qs.get('k'))]).catch(e => { toast('Hotspot belum bisa dimuat: ' + e.message, true); return [[], []]; }) : hotspots(scene.id).then(h => [h, []], () => [[], []]);
  v = openScene(pano, scene, {
    startView: start, onPick: picked, onView: w => aim(w), onProgress: p => { $('#prog', T) && ($('#prog', T).value = p); }, onError: fail, onPost: p => { if (p?.title && !/^(DJI|IMG|PANO|DSC)[_-]/i.test(p.title)) $('.t-title h1', T).textContent = p.title; },
    onKuulaHotspot: h => { const own = hs.find(x => x.title === h.name); if (own) openHotspot(own); },
    async onLoad() {
      load.classList.add('done'); setTimeout(() => load.classList.contains('done') && load.remove(), 400);
      if (motion) v.gyro?.();
      [hs, cm] = await data; if (dead) return;
      if (v.angular) {
        paint(); count();
        const h = hs.find(x => x.id === qs.get('h')), k = cm.find(x => x.id === qs.get('k'));
        if (h || k) { v.look((h || k).pitch, (h || k).yaw); setTimeout(() => !dead && (h ? h.type !== 'scene' && openHotspot(h) : openComment(k)), 1000); }
      } else if (hs.length) { // Model 3D: titik sudut tidak bisa ditempel, jadi hotspot tampil sebagai daftar.
        render($('#side', T), html`<h2>Info di titik ini</h2><ul class="hs-list">${hs.map((x, i) => html`<li><button data-h="${i}">${icon(x.icon || HOTSPOT[x.type][1])}${x.title}</button></li>`)}</ul>`).hidden = false; $('#side', T).classList.add('list');
        on($('#side', T), 'click', '[data-h]', (e, t) => openHotspot(hs[t.dataset.h]));
      }
      if (!pref('helped') && v.angular) { pref('helped', true); toast('Geser untuk melihat sekeliling. Tekan penanda untuk membukanya.'); }
    }
  });
  v.onRotate = r => btn('rotate').setAttribute('aria-pressed', r); v.onGyro = r => { if (!dead) motion = r; btn('gyro').setAttribute('aria-pressed', r); };
  if (!v.zoom) ['in', 'out'].forEach(a => { btn(a).hidden = true; });
  if (!v.reset) btn('reset').hidden = true;
  if (!v.gyro || !matchMedia('(pointer: coarse)').matches) btn('gyro').hidden = true;
  if (hasGeo && (pref('mini') ?? matchMedia('(min-width: 900px)').matches)) act.mini(btn('mini'));
  const next = b.scenes[ix + 1];
  if (next?.thumbnail_url) new Image().src = url(next.thumbnail_url);
  return () => { dead = true; removeEventListener('keydown', key); document.removeEventListener('fullscreenchange', left); if (!location.hash.startsWith('#/tur/')) { clean = motion = false; if (document.fullscreenElement) document.exitFullscreen(); } mini?.remove(); v?.destroy(); };
}
