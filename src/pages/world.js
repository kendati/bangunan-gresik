/* global L */
import { has3d, worldSwitch } from '../world3d/list.js';
import { $, html, render, icon, modal, on, toast } from '../lib/dom.js';
import { needMap } from '../lib/libs.js';
import { layers } from '../components/map.js';
import { pref } from '../lib/store.js';
import { canHD } from '../viewer/pannellum-provider.js';
import { toXZ, toLL, bearing } from '../world/geo.js';
import { eraName } from '../lib/timeline.js';
import { photos as photoData, walkable, flyable, settle, lineOf, HOVER } from '../world/spots.js';

const WALK = 1.9, RUN = 9, SEE = 260, EDGE = .95, deg = 180 / Math.PI, wrap = a => ((a + 540) % 360 + 360) % 360 - 180;
const meters = d => d < 1000 ? `${Math.round(d)} m` : `${(d / 1000).toLocaleString('id-ID', { maximumFractionDigits: 1 })} km`;
const help = () => modal(html`<h2>Cara berjalan di Gresik</h2><dl class="help"><dt>${icon('fa-person-walking')} Berjalan</dt><dd>Tombol W A S D atau panah atas dan bawah. Di HP, geser lingkaran di kiri bawah.</dd><dt>${icon('fa-person-running')} Berlari</dt><dd>Tahan Shift, atau tekan tombol lari.</dd><dt>${icon('fa-feather')} Terbang</dt><dd>Tekan F atau tombol terbang. Naik dengan Spasi, turun dengan C, atau tahan tombol panahnya. Naik terus untuk masuk ke foto udara yang lebih tinggi.</dd><dt>${icon('fa-gun')} Alat</dt><dd>Tekan 1 untuk pistol kembang api, 2 untuk pistol air, lalu klik layar atau tahan X. Arahkan dengan memutar pandangan.</dd><dt>${icon('fa-hand')} Melambai</dt><dd>Tekan H atau tombol tangan.</dd><dt>${icon('fa-jet-fighter-up')} Jet tempur</dt><dd>Tekan 3 atau tombol jet. Geser layar atau tekan A dan D untuk berbelok, W untuk menambah laju, Spasi dan C untuk naik dan turun. Bidik balon sasaran, lalu klik layar atau tekan X untuk menembakkan rudal. Tekan G untuk kursi lontar dan parasut.</dd><dt>${icon('fa-hand')} Melihat sekeliling</dt><dd>Geser layar. Panah kiri dan kanan juga memutar pandangan. Gulir atau cubit untuk mendekat.</dd>
  <dt>${icon('fa-circle-dot')} Titik foto</dt><dd>Semua yang Anda lihat adalah foto 360° asli. Tekan label emas, atau berjalan sampai tepi foto, lalu terus melangkah, untuk pindah ke area foto berikutnya. Label biru membuka foto 360° biasa.</dd><dt>${icon('fa-map')} Peta</dt><dd>Tekan M untuk membuka peta dan pindah ke titik lain.</dd></dl><button class="btn primary" data-close>Mulai berjalan</button>`);

/** Titik foto yang berdekatan digabung menjadi satu tiang. */
function groupSpots(c, foto) {
  const spots = [];
  c.buildings.forEach(b => b.scenes.forEach(raw => {
    const s = settle(raw, b); if (s.latitude == null || s.longitude == null) return;
    const [x, z] = toXZ(s.latitude, s.longitude), walk = walkable(s, foto), rank = walk ? 2 : flyable(s) ? 1 : 0;
    let p = spots.find(q => q.b === b && Math.hypot(q.x - x, q.z - z) < 10);
    if (!p) spots.push(p = { b, x, z, list: [], walk: null, rank: 0 }); else if (rank > p.rank) Object.assign(p, { x, z });
    if (rank > p.rank) { p.walk = s; p.rank = rank; p.list.unshift(s); } else p.list.push(s); // walk: foto yang bisa dimasuki, dijalani (2) atau diterbangi (1)
  }));
  spots.forEach(p => { p.olds = p.b.past.filter(o => p.list.some(s => s.id === o.now.id)).map(o => settle(o, p.b)); }); // foto lama: hanya dibuka lewat garis waktu titiknya
  spots.forEach(p => { p.id = `${p.b.slug}/${p.list[0].slug}`; p.title = p.list[0].title; });
  return spots;
}

export default async function world(el, c, [slug, sceneSlug]) {
  // #/dunia/lanjut kembali ke posisi terakhir. Tanpa titik tujuan, daftarnya ada di halaman peta.
  if (slug === 'lanjut' && pref('dunia')) slug = undefined; else if (!slug || slug === 'lanjut') { location.replace('#/?jalan=1'); return; }
  const foto = await photoData(), spots = groupSpots(c, foto), target = slug && spots.find(p => p.b.slug === slug && p.walk && (!sceneSlug || [...p.list, ...p.olds].some(s => s.slug === sceneSlug)));
  if (slug && !target) { location.replace(`#/tur/${slug}${sceneSlug ? '/' + sceneSlug : ''}`); return; } // belum ada foto yang bisa dijalani di sini
  document.title = 'Dunia Gresik | JESIKA';
  render(el, html`<div class="world" id="world"><canvas aria-label="Dunia Gresik tiga dimensi"></canvas><div class="w-labels"></div>
    <header class="t-top"><a class="icon-btn" href="#/" aria-label="Kembali ke peta">${icon('fa-arrow-left')}</a><div class="t-title"><h1 id="wplace">Dunia Gresik</h1><span id="wsub"></span></div><div class="t-act">${worldSwitch('real', '#/', location.hash)}<button class="icon-btn" data-a="mute" aria-pressed="false" aria-label="Matikan suara">${icon('fa-volume-high')}</button><button class="icon-btn" data-a="view" aria-label="Ganti sudut pandang">${icon('fa-eye')}</button><button class="icon-btn" data-a="help" aria-label="Bantuan">${icon('fa-question')}</button></div></header>
    <button class="w-next" data-a="next" hidden><i class="fa-solid fa-location-arrow" aria-hidden="true"></i><span></span></button>
    <div class="w-mini"><div id="wmini"></div><button data-a="map" aria-label="Buka peta besar"></button></div><span class="w-attr">Peta &copy; OpenStreetMap<span id="wkuula" hidden>, foto Kuula</span></span>
    <div class="w-near" id="wnear" role="status"></div>
    <div class="w-stick" aria-hidden="true"><i></i></div><div class="w-btns"><button class="icon-btn" data-a="run" aria-pressed="false" aria-label="Lari">${icon('fa-person-running')}</button><button class="icon-btn" data-hold="up" aria-label="Lompat atau naik">${icon('fa-arrow-up')}</button><button class="icon-btn w-down" data-hold="down" aria-label="Turun">${icon('fa-arrow-down')}</button></div>
    <div class="w-tools" role="toolbar" aria-label="Terbang dan alat"><button class="icon-btn" data-a="fly" aria-pressed="false" aria-label="Terbang (F)">${icon('fa-feather')}</button><button class="icon-btn" data-a="api" aria-pressed="false" aria-label="Pistol kembang api (1)">${icon('fa-wand-sparkles')}</button><button class="icon-btn" data-a="air" aria-pressed="false" aria-label="Pistol air (2)">${icon('fa-droplet')}</button><button class="icon-btn" data-a="wave" aria-label="Melambaikan tangan (H)">${icon('fa-hand')}</button><button class="icon-btn" data-a="jet" aria-pressed="false" aria-label="Jet tempur (3)">${icon('fa-jet-fighter-up')}</button><button class="icon-btn w-eject" data-a="eject" aria-label="Kursi lontar (G)">${icon('fa-parachute-box')}</button></div><div class="w-lock" aria-hidden="true" hidden></div><button class="icon-btn w-fire" data-hold="fire" aria-label="Tembak (X)" hidden>${icon('fa-bullseye')}</button><div class="w-cross" aria-hidden="true" hidden></div>
    <div class="w-map" id="wmap" hidden><header><h2>Pindah ke titik lain</h2><button class="icon-btn" data-a="map" aria-label="Tutup peta">${icon('fa-xmark')}</button></header><div id="wbig"></div><ul class="places"></ul></div>
    <div class="load" id="load" role="status"><div><strong>Dunia Gresik</strong><span>Menyiapkan foto 360°</span></div></div></div>`);
  const W = $('#world', el), canvas = $('canvas', W), load = $('#load', W);
  const fail = m => render(load, html`<div><strong>Dunia belum bisa ditampilkan</strong><span>${m}</span><a class="btn primary" href="#/">Ke peta</a></div>`);
  if (!spots.some(p => p.walk)) return fail('Data foto gagal diunduh. Periksa koneksi Anda.');
  let T, photoZone, kuulaZone, avatar, tools, gun, jet, chute, strike, renderer;
  try {
    [T, { photoZone }, { kuulaZone }, { avatar }, { tools, gun }, { jet, chute }, { strike }] = await Promise.all([import('../../vendor/three.min.js'), import('../world/photo.js'), import('../world/kuula.js'), import('../world/avatar.js'), import('../world/tools.js'), import('../world/jet.js'), import('../world/strike.js')]);
    renderer = new T.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'high-performance' });
  } catch (e) { console.error(e); fail(renderer === undefined && T ? 'Perangkat ini tidak mendukung grafis 3D (WebGL 2).' : 'Berkasnya gagal diunduh. Periksa koneksi Anda.'); return; }
  renderer.outputColorSpace = T.LinearSRGBColorSpace; renderer.autoClear = false;
  const coarse = matchMedia('(pointer: coarse)').matches; W.classList.toggle('touch', coarse);

  // ------------------------------------------------------------ adegan
  const photos = new T.Scene(), front = new T.Scene(), cam = new T.PerspectiveCamera(65, 1, .1, 4000);
  const sun = new T.DirectionalLight(0xfff1d8, 1.5); sun.position.set(.5, 1, .35); front.add(new T.HemisphereLight(0xffffff, 0xd8d2c8, 2.3), sun);
  const me = avatar({ ringan: coarse }); let lit = null; front.add(me.group);
  const hd = canHD(16384), zones = spots.flatMap(p => [...p.list, ...p.olds].filter(s => walkable(s, foto) || flyable(s)).map(s => Object.assign(s.provider === 'kuula' ? kuulaZone(s, !walkable(s, foto), W) : photoZone(s, walkable(s, foto) ? lineOf(s, foto) : null, HOVER.includes(s.panorama_url)), { spot: p })));
  const live = zones.filter(z => !z.scene.now); // jet, terbang, dan berjalan hanya berpindah ke foto terkini
  spots.forEach(p => { p.zone = zones.find(z => z.scene === p.walk); });
  const kit = tools(front, (x, y, z) => !active || active.hit(x, y, z)), guns = { api: gun('api'), air: gun('air') };
  Object.values(guns).forEach(g => { g.position.y = -.5; g.visible = false; me.hand.add(g); });
  const plane = jet(), para = chute(), calm = matchMedia('(prefers-reduced-motion: reduce)').matches, war = strike(front, kit.sound, k => { quake = Math.min(1.4, quake + k); if (coarse) navigator.vibrate?.(Math.round(260 * k)); });
  plane.group.visible = false; front.add(plane.group, para.seat, para.cloth);
  spots.forEach(p => {
    const color = p.walk ? 0xf7c21a : 0x2f7fe0, m = new T.Group(); m.position.set(p.x, 0, p.z);
    const pole = new T.Mesh(new T.CylinderGeometry(.35, .35, 30, 16, 1, true), new T.MeshBasicMaterial({ color, transparent: true, opacity: .3, depthWrite: false, side: T.DoubleSide })), ring = new T.Mesh(new T.RingGeometry(1.3, 1.6, 40).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ color, transparent: true, opacity: .9, depthWrite: false }));
    pole.position.y = 15; ring.position.y = .05; m.add(pole, ring); front.add(m); p.mark = m; p.pole = pole;
    p.el = document.createElement('button'); p.el.type = 'button'; p.el.onclick = () => visit(p); p.el.className = p.walk ? 'w-label' : 'w-label blue'; p.el.hidden = true; $('.w-labels', W).append(p.el);
  });

  // ------------------------------------------------------------ pemain
  const found = new Set(pref('ditemukan') || []), P = { x: 0, z: 0, y: 0, vy: 0, dir: 0, v: 0 }, C = { yaw: 0, pitch: -8, dist: 4.6 }, keys = new Set(), stick = { x: 0, y: 0 };
  let folded = !!pref('dunia-panel-kecil'); $('#wnear', W).classList.toggle('fold', folded);
  let run = false, active = null, near = '', going = false, goal = null, dead = false, raf = 0, mini, dot, big, bigDot, mapOpen = false, saved = 0, order = spots, fly = false, tool = null, lift = null, hint = 0, tap = 0, shots = 0, onward = null, press = 0;
  let ride = null, quake = 0, aimed = null, wreck = null; const J = { t: 0, v: 0, y: 0, load: 0, side: 0 }; // ride: null, 'jet', atau 'parasut'
  const enter = z => { leave(); active = z; lift = null; zones.forEach(q => { q.alpha = q === z ? 1 : 0; }); setFly(z.air); P.y = z.hover ? z.H - 1.8 : z.air ? z.H * .85 : 0; z.load(hd); };
  function setFly(b) { fly = b; P.vy = 0; W.classList.toggle('flying', b); $('[data-a=fly]', W).setAttribute('aria-pressed', b); }
  // ------------------------------------------------------------ jet tempur
  function leave() { if (ride === 'jet') { kit.sound.engine(0); war.field(null); } ride = null; aimed = null; if (!wreck) plane.group.visible = false; para.seat.visible = para.cloth.visible = false; W.classList.remove('jetting', 'chuting'); $('[data-a=jet]', W).setAttribute('aria-pressed', false); $('.w-lock', W).hidden = true; if (!tool) $('.w-fire', W).hidden = $('.w-cross', W).hidden = true; }
  /** Jet butuh foto udara yang cukup tinggi. Kalau yang sekarang terlalu rendah, pindah dulu ke yang paling cocok. */
  async function board() {
    if (ride === 'jet') { leave(); P.v = 0; return; } if (ride || going || lift) return;
    const sky = live.filter(z => z.air && !z.hover && z.H >= 30); let z = active;
    if (!sky.includes(z)) { const fit = q => Math.abs(Math.log(q.H / 90)); z = sky.filter(q => q.spot.b === active.spot.b).sort((a, b) => fit(a) - fit(b))[0] || sky.sort((a, b) => dist(a) - dist(b))[0]; if (!z) return toast('Belum ada foto udara untuk jet.'); await visit(z.spot, z); if (dead || active !== z) return; }
    if (tool) equip(tool); wreck = null; ride = 'jet'; setFly(true); P.dir = C.yaw; P.y = Math.max(P.y, z.H * .85); C.pitch = Math.max(-16, Math.min(4, C.pitch)); Object.assign(J, { v: cruise(), load: 0 }); plane.racks.forEach(m => { m.visible = true; }); plane.group.visible = true; plane.light(z.image, z.scene.heading); war.field(z);
    W.classList.add('jetting'); $('[data-a=jet]', W).setAttribute('aria-pressed', true); $('.w-fire', W).hidden = $('.w-cross', W).hidden = false; toast(coarse ? 'Bidik balon sasaran, lalu tekan tombol merah.' : 'Bidik balon sasaran, lalu klik atau tekan X. G untuk kursi lontar.');
  }
  const cruise = () => Math.max(26, Math.min(72, active.H * .5));
  function eject() {
    if (ride !== 'jet') return; const v = J.v; leave(); kit.sound.play('eject'); quake = Math.min(1.4, quake + .6); P.y += 1; P.v = 0;
    wreck = { t: 0, v, x: P.x, y: P.y + .65, z: P.z, dir: P.dir }; plane.group.visible = true; ride = 'parasut'; Object.assign(J, { t: 0 }); para.seat.visible = true; W.classList.add('chuting');
  }
  function flyJet(dt) {
    C.yaw = wrap(C.yaw + (keys.has('r') - keys.has('l') + stick.x) * 62 * dt);
    // Di luar jangkauan foto jet berbelok pulang sendiri.
    const [home] = bearing(P.x, P.z, active.x, active.z); if (active.raw(P.x, P.z) > 1.1) { const d = wrap(home - C.yaw); C.yaw = wrap(C.yaw + Math.max(-75, Math.min(75, d * 3)) * dt); }
    const gas = mapOpen ? 0 : Math.max(-1, Math.min(1, keys.has('f') - keys.has('b') - stick.y)), boost = Math.max(keys.has('run') || run ? 1 : 0, gas); J.v += (cruise() * (1 + (boost > 0 ? boost : boost * .45)) - J.v) * Math.min(1, dt * 1.6); P.v = J.v;
    const lag = wrap(C.yaw - P.dir); P.dir = wrap(P.dir + lag * Math.min(1, dt * 2.4));
    const nx = P.x + Math.sin(P.dir / deg) * J.v * dt, nz = P.z - Math.cos(P.dir / deg) * J.v * dt; if (active.ratio(nx, nz) < Math.max(EDGE, active.ratio(P.x, P.z) - 1e-4)) { P.x = nx; P.z = nz; }
    const top = active.ceil * 1.25, base = active.floor, y = P.y; P.y = Math.max(base, Math.min(top, y + (Math.sin((C.pitch + 10) / deg) * .7 + (keys.has('up') - keys.has('down')) * .35) * J.v * dt)); const nose = Math.max(-.5, Math.min(.5, (P.y - y) / Math.max(.001, J.v * dt))); J.y += (nose - J.y) * Math.min(1, dt * 4);
    plane.group.position.set(P.x, P.y + 1.65, P.z); plane.group.rotation.set(J.y, -P.dir / deg, -Math.max(-1.25, Math.min(1.25, lag * .034))); plane.burn(dt, Math.max(.12, boost)); plane.steer(dt, Math.max(-1, Math.min(1, lag * .05)), Math.max(-1, Math.min(1, (nose - J.y) * 6))); if (Math.abs(lag) > 17) for (const s of [-5.2, 5.2]) { const o = plane.group.localToWorld(new T.Vector3(s, -.12, 5.4)); war.vapor(o.x, o.y, o.z, Math.min(1, (Math.abs(lag) - 17) / 20)); } kit.sound.engine(.55 + .45 * boost);
    const y1 = C.yaw / deg, p1 = C.pitch / deg, d = { x: Math.sin(y1) * Math.cos(p1), y: Math.sin(p1), z: -Math.cos(y1) * Math.cos(p1) }; aimed = war.lock(cam.position, d); J.load -= dt; if (J.load < -1.2) plane.racks.forEach(m => { m.visible = true; });
    if ((keys.has('fire') || shots > 0) && !mapOpen && J.load <= 0) {
      J.load = .7; J.side = (J.side + 1) % 4; const m = plane.racks[[1, 2, 0, 3][J.side]], o = m.getWorldPosition(new T.Vector3()); if (plane.racks.every(q => !q.visible)) plane.racks.forEach(q => { q.visible = true; }); m.visible = false;
      const far = { x: cam.position.x + d.x * 900 - o.x, y: cam.position.y + d.y * 900 - o.y, z: cam.position.z + d.z * 900 - o.z }, l = Math.hypot(far.x, far.y, far.z); war.fire(o, J.v, { x: Math.sin(P.dir / deg) * Math.cos(J.y), y: Math.sin(J.y), z: -Math.cos(P.dir / deg) * Math.cos(J.y) }, { x: far.x / l, y: far.y / l, z: far.z / l }, aimed); quake = Math.min(1.4, quake + .1);
    }
  }
  /** Jet yang ditinggalkan terbang menanjak, lalu meledak di udara. */
  function drift(dt) {
    if (!wreck) return; const w = wreck; w.t += dt; w.x += Math.sin(w.dir / deg) * w.v * dt; w.z -= Math.cos(w.dir / deg) * w.v * dt; w.y += w.v * .16 * dt; plane.group.position.set(w.x, w.y, w.z); plane.group.rotation.set(.16, -w.dir / deg, w.t * .35); plane.burn(dt, .3);
    if (w.t > 3.2) { war.blast(w.x, w.y, w.z, 1.5, P); plane.group.visible = false; wreck = null; }
  }
  function hang(dt) {
    const o = J.t < 1.3; J.t += dt; if (o && J.t >= 1.3) { kit.sound.play('chute'); quake = Math.min(1.4, quake + .25); para.cloth.visible = true; J.drop = P.y; }
    if (para.seat.visible) { if (o) { para.seat.position.set(P.x, P.y, P.z); para.seat.rotation.set(0, -P.dir / deg, 0); } else { para.seat.position.y -= (J.t - 1.3) * 9 * dt; para.seat.rotation.x += dt * 2; if (J.t > 3.5) para.seat.visible = false; } }
    const k = Math.min(1, Math.max(0, J.t - 1.3) / .8), e = k * (1 + .35 * Math.sin(k * Math.PI)); para.cloth.position.set(P.x, P.y, P.z); para.cloth.scale.set(Math.max(.05, e), .5 + .5 * k, Math.max(.05, e)); para.cloth.rotation.set(Math.sin(J.t * 1.1) * .07, -P.dir / deg, Math.sin(J.t * .8) * .09);
  }
  const power = () => active.air && !active.hover ? Math.max(1.5, active.H / 9) : 1; // di foto udara jaraknya jauh, jadi gerak dan kembang apinya dibesarkan
  const ofBuilding = () => live.filter(z => z.spot.b === active.spot.b), dist = z => Math.hypot(z.x - P.x, z.z - P.z);
  /** Foto berikutnya bila terbang naik atau turun dari foto yang sekarang. */
  const above = () => { const l = ofBuilding().filter(z => z.air && z.H > Math.max(12, active.H * 1.2)).sort((a, b) => a.H - b.H); return l.filter(z => z.H < l[0].H * 1.2).sort((a, b) => dist(a) - dist(b))[0]; };
  const below = () => { if (!active.air) return; const l = ofBuilding(), a = l.filter(z => z.air && !z.hover && z.H < active.H * .83).sort((a, b) => b.H - a.H)[0]; return a || l.filter(z => !z.air).sort((a, b) => dist(a) - dist(b))[0]; };
  function climb(up) {
    const z = up ? above() : below(); if (!z || lift) return;
    if (!z.ready) { z.load(); if (performance.now() > hint) { hint = performance.now() + 4000; toast('Memuat foto berikutnya'); } return; }
    // Bila posisi sekarang di luar foto tujuan, geser ke bagian yang masih di dalamnya.
    const r = z.ratio(P.x, P.z), k = r > .6 ? .6 / r : 1;
    lift = { t: 0, y0: P.y, y1: up ? z.floor * 1.35 : z.air ? z.ceil * .8 : z.ceil * .7, x0: P.x, z0: P.z, x1: z.x + (P.x - z.x) * k, z1: z.z + (P.z - z.z) * k }; active = z;
  }
  /** Pindah ke area foto lain setelah fotonya siap. Titik yang fotonya tidak bisa dijalani membuka tur 360° biasa. */
  async function visit(p, zone = p.zone, walkOn = false) {
    if (going) return;
    if (!p.walk) { found.add(p.id); pref('ditemukan', [...found]); save(); location.hash = `#/tur/${p.id}`; return; }
    going = true; W.classList.add('fade');
    const [ok] = await Promise.all([zone.load(), new Promise(r => setTimeout(r, 260))]); if (dead) return;
    if (ok && walkOn) { // berjalan terus: masuk dari sisi yang paling dekat, arah pandang tetap
      const k = Math.min(1, .8 / zone.ratio(P.x, P.z)); P.x = zone.x + (P.x - zone.x) * k; P.z = zone.z + (P.z - zone.z) * k; enter(zone);
    } else if (ok) { P.x = zone.x; P.z = zone.z; P.v = 0; C.yaw = P.dir = wrap(zone.scene.heading + (zone.scene.initial_yaw || 0)); C.pitch = -8; enter(zone); toggleMap(false); } else toast('Foto area itu gagal diunduh. Periksa koneksi Anda.', true);
    W.classList.remove('fade'); going = false;
  }
  /** Foto lain di titik yang sama dari waktu yang berbeda, dilihat ke arah yang sama. */
  async function travel(id) { const z = zones.find(q => q.scene.id === id), { yaw, pitch } = C; if (!z || going) return; await visit(z.spot, z); if (active === z) { C.yaw = P.dir = yaw; C.pitch = pitch; } }
  const hero = c.settings.site?.hero_scene, last = pref('dunia'), lastId = c.sceneById(last?.[3])?.now?.id || last?.[3], back = !target && last?.slice(0, 3).every(Number.isFinite) && live.find(z => (lastId ? z.scene.id === lastId : !z.air) && z.ratio(last[0], last[1]) < EDGE);
  const first = back || (sceneSlug && zones.find(z => z.spot === target && z.scene.slug === sceneSlug)) || (target || spots.find(p => p.walk && `${p.b.slug}/${p.walk.slug}` === hero) || spots.find(p => p.walk)).zone;
  if (back) [P.x, P.z, C.yaw] = last; else { P.x = first.x; P.z = first.z; C.yaw = wrap(first.scene.heading + (first.scene.initial_yaw || 0)); }
  P.dir = C.yaw;
  history.replaceState(null, '', '#/dunia/lanjut'); // kembali dari foto membawa pengunjung ke posisi terakhirnya

  // ------------------------------------------------------------ kontrol
  const jump = () => { if (!ride && !fly && P.y === 0) P.vy = 4.6; };
  const equip = k => { if (ride && tool !== k) return; tool = tool === k ? null : k; for (const n in guns) { guns[n].visible = tool === n; $(`[data-a=${n}]`, W).setAttribute('aria-pressed', tool === n); } $('.w-fire', W).hidden = $('.w-cross', W).hidden = !tool; keys.delete('fire'); kit.ready(); };
  const takeOff = () => { if (ride === 'jet') return leave(); if (ride) return; if (!fly) { setFly(true); P.y = Math.max(P.y, 1.2); return; } if (!active.air) return setFly(false); const g = live.filter(z => !z.air && z.spot.b === active.spot.b).sort((a, b) => dist(a) - dist(b))[0]; g ? visit(g.spot, g) : toast('Belum ada foto setinggi orang di bawah sini.'); };
  const act = {
    fold: () => { folded = !folded; pref('dunia-panel-kecil', folded); $('#wnear', W).classList.toggle('fold', folded); near = ''; hud.t = 0; }, help, view: () => { C.dist = C.dist < .6 ? 4.6 : 0; }, map: () => toggleMap(), fly: takeOff, wave: () => me.wave(), jet: board, eject, api: () => equip('api'), air: () => equip('air'), mute: t => { kit.sound.mute = !kit.sound.mute; t.setAttribute('aria-pressed', kit.sound.mute); render(t, icon(kit.sound.mute ? 'fa-volume-xmark' : 'fa-volume-high')); }, run: t => { run = !run; t.setAttribute('aria-pressed', run); },
    next: () => goal && visit(goal), go: t => visit(spots[t.dataset.i]), era: t => travel(t.dataset.id), open: t => { save(); location.hash = `#/tur/${t.dataset.to}`; }
  };
  on(W, 'click', '[data-a]', (e, t) => { act[t.dataset.a](t); if (e.detail) t.blur(); });
  on(W, 'pointerdown', '[data-hold]', (e, t) => { t.setPointerCapture(e.pointerId); keys.add(t.dataset.hold); if (t.dataset.hold === 'up') jump(); if (ride === 'jet' && t.dataset.hold === 'fire') shots = .02; });
  ['pointerup', 'pointercancel'].forEach(n => on(W, n, '[data-hold]', (e, t) => keys.delete(t.dataset.hold)));
  on(W, 'contextmenu', '[data-hold]', e => e.preventDefault());
  const KEYS = { KeyX: 'fire', KeyC: 'down', Space: 'up', KeyW: 'f', ArrowUp: 'f', KeyS: 'b', ArrowDown: 'b', KeyA: 'l', KeyD: 'r', ArrowLeft: 'tl', ArrowRight: 'tr', ShiftLeft: 'run', ShiftRight: 'run' };
  const kd = e => {
    if (e.key === 'Escape' && mapOpen) return toggleMap(false);
    if (document.querySelector('dialog[open]') || /INPUT|TEXTAREA|SELECT/.test(e.target.tagName) || e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.code === 'KeyM') return toggleMap(); if (mapOpen) return;
    if (e.code === 'Space') { if (/^(BUTTON|A)$/.test(e.target.tagName)) return; e.preventDefault(); if (!e.repeat) jump(); }
    if (KEYS[e.code]) { keys.add(KEYS[e.code]); if (ride === 'jet' && e.code === 'KeyX') shots = .02; if (e.code.startsWith('Arrow')) e.preventDefault(); }
    else if (e.repeat) return; else if (e.code === 'KeyF') takeOff(); else if (e.code === 'Digit1') equip('api'); else if (e.code === 'Digit2') equip('air'); else if (e.code === 'Digit3' || e.code === 'KeyJ') board(); else if (e.code === 'KeyG') eject(); else if (e.code === 'KeyH') act.wave(); else if (e.code === 'KeyV') act.view(); else if (e.code === 'KeyE') $('#wnear .row button', W)?.click();
  };
  const ku = e => keys.delete(KEYS[e.code]), blur = () => keys.clear(), sleep = () => kit.sound.rest(document.hidden);
  document.addEventListener('visibilitychange', sleep);
  addEventListener('keydown', kd); addEventListener('keyup', ku); addEventListener('blur', blur);
  const touch = new Map();
  canvas.onpointerdown = e => { tap = [e.clientX, e.clientY, performance.now()]; touch.set(e.pointerId, [e.clientX, e.clientY]); canvas.setPointerCapture(e.pointerId); };
  canvas.onpointermove = e => {
    const o = touch.get(e.pointerId); if (!o) return;
    const gap = () => { const [a, b] = [...touch.values()]; return Math.hypot(a[0] - b[0], a[1] - b[1]); }, before = touch.size === 2 && gap();
    touch.set(e.pointerId, [e.clientX, e.clientY]);
    if (before) { zoom((before - gap()) * .02); return; }
    C.yaw = wrap(C.yaw - (e.clientX - o[0]) * .25); C.pitch = Math.max(-65, Math.min(60, C.pitch + (e.clientY - o[1]) * .2)); // pandangan ditarik, sama seperti panorama
  };
  // Klik tanpa menggeser menembakkan alat yang sedang dipegang.
  canvas.addEventListener('pointerup', e => { if ((tool || ride === 'jet') && touch.size === 1 && performance.now() - tap[2] < 300 && Math.hypot(e.clientX - tap[0], e.clientY - tap[1]) < 8) shots = tool === 'air' ? .5 : .02; }, true);
  canvas.onpointerup = canvas.onpointercancel = e => touch.delete(e.pointerId);
  const zoom = d => { C.dist = Math.max(0, Math.min(12, C.dist + d)); if (C.dist < 1.2) C.dist = d < 0 ? 0 : 1.6; };
  canvas.onwheel = e => { e.preventDefault(); zoom(Math.sign(e.deltaY) * .8); };
  const pad = $('.w-stick', W), nub = $('i', pad);
  const push = e => { const r = pad.getBoundingClientRect(), R = r.width / 2; let x = (e.clientX - r.left) / R - 1, y = (e.clientY - r.top) / R - 1; const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; } stick.x = x; stick.y = y; nub.style.transform = `translate(${x * R * .6}px,${y * R * .6}px)`; };
  pad.onpointerdown = e => { pad.setPointerCapture(e.pointerId); push(e); }; pad.onpointermove = e => { if (pad.hasPointerCapture(e.pointerId)) push(e); };
  pad.onpointerup = pad.onpointercancel = () => { stick.x = stick.y = 0; nub.style.transform = ''; };

  // ------------------------------------------------------------ peta
  const arrow = () => L.divIcon({ className: 'w-arrow', html: '<i></i>', iconSize: [26, 26] }), here = () => toLL(P.x, P.z);
  const dotFor = (p, m) => L.circleMarker(toLL(p.x, p.z), { radius: 7, color: '#fff', weight: 2, fillColor: p.walk ? '#f7c21a' : '#2f7fe0', fillOpacity: 1 }).addTo(m);
  needMap().then(() => {
    if (dead) return;
    mini = L.map($('#wmini', W), { zoomControl: false, attributionControl: false, dragging: false, scrollWheelZoom: false, doubleClickZoom: false, touchZoom: false, boxZoom: false, keyboard: false, fadeAnimation: false }).setView(here(), 17);
    layers().osm.addTo(mini); spots.forEach(p => dotFor(p, mini)); dot = L.marker(here(), { icon: arrow(), interactive: false, keyboard: false }).addTo(mini);
  }, () => { $('.w-mini', W).hidden = true; });
  async function toggleMap(b = !mapOpen) {
    if (b === mapOpen) return; mapOpen = b; $('#wmap', W).hidden = !b; keys.clear(); kit.sound.engine(0); if (!b) return canvas.focus?.();
    render($('#wmap .places', W), spots.map((p, i) => html`<li><button data-go="${i}"><strong>${icon(found.has(p.id) ? 'fa-circle-check' : p.walk ? 'fa-person-walking' : 'fa-street-view')} ${p.title}</strong><span>${p.b.name}, ${meters(Math.hypot(p.x - P.x, p.z - P.z))}</span></button></li>`));
    try { await needMap(); } catch { return; } if (dead || !mapOpen) return;
    if (!big) {
      big = L.map($('#wbig', W)); const { osm, sat } = layers(); sat.addTo(big); L.control.layers({ Satelit: sat, Peta: osm }, null, { collapsed: false }).addTo(big);
      spots.forEach(p => dotFor(p, big).bindTooltip(`${p.title}, ${p.b.name}`).on('click', () => pick(p))); bigDot = L.marker(here(), { icon: arrow(), interactive: false }).addTo(big);
    }
    big.invalidateSize(); bigDot.setLatLng(here()); turn(bigDot); big.setView(here(), 15);
  }
  /** Titik yang bertumpuk di peta diurai dulu dengan mendekat, baru bisa dipilih. */
  const pick = p => {
    const at = q => big.latLngToContainerPoint(toLL(q.x, q.z)), close = spots.filter(q => at(q).distanceTo(at(p)) < 18);
    close.length > 1 && big.getZoom() < 18 ? big.fitBounds(close.map(q => toLL(q.x, q.z)), { padding: [60, 60], maxZoom: Math.max(18, big.getZoom() + 1) }) : visit(p);
  };
  const turn = m => { const i = m?.getElement()?.firstElementChild; if (i) i.style.transform = `rotate(${C.yaw}deg)`; };
  on($('#wmap', W), 'click', '[data-go]', (e, t) => visit(spots[t.dataset.go]));

  // ------------------------------------------------------------ keterangan di layar
  const save = () => { if (active) pref('dunia', [...[P.x, P.z, C.yaw].map(v => +v.toFixed(2)), active.scene.id]); };
  function hud(now) {
    if (now < hud.t) return; hud.t = now + 200;
    const by = spots.map(p => ({ p, d: Math.hypot(p.x - P.x, p.z - P.z) })).sort((a, b) => a.d - b.d); order = by.map(o => o.p);
    const at = active.spot;
    if (!found.has(at.id)) { found.add(at.id); pref('ditemukan', [...found]); toast(`Titik ditemukan: ${at.title}`); }
    // Di tepi foto, tawarkan area berikutnya yang searah dengan pandangan.
    const ahead = onward = !active.air && active.ratio(P.x, P.z) > .6 && by.find(o => o.p !== at && o.p.rank === 2 && o.d < SEE && Math.abs(wrap(bearing(P.x, P.z, o.p.x, o.p.z)[0] - C.yaw)) < 40)?.p, k = active.scene.id + (ahead ? '>' + ahead.id : '');
    if (k !== near) { near = k; $('#wnear', W).classList.toggle('ahead', !!ahead); render($('#wnear', W), html`<button class="w-min" data-a="fold" aria-expanded="${!folded}" aria-label="${folded ? 'Tampilkan' : 'Kecilkan'} panel foto">${icon(folded ? 'fa-street-view' : 'fa-minus')}</button><p>${ahead ? 'Tepi foto ini. Lanjutkan ke area berikutnya:' : html`<span>Anda ${active.air ? 'terbang' : 'berjalan'} di dalam foto 360° ${active.scene.now ? `lama (${eraName(active.scene)})` : 'asli'}.</span> Buka foto lengkapnya:`}</p><div class="row">${ahead ? html`<button class="btn small primary" data-a="go" data-i="${spots.indexOf(ahead)}">${icon('fa-person-walking')} ${ahead.title}</button>` : [active.scene, ...at.list.filter(s => s !== active.scene)].slice(0, 5).map((s, i) => html`<button class="btn small ${i ? '' : 'primary'}" data-a="open" data-to="${at.b.slug}/${s.slug}">${icon(s.altitude_m > 20 || /udara|atas/.test(s.slug) ? 'fa-helicopter' : 'fa-street-view')} ${s.title}</button>`)}${ahead ? '' : active.scene.times.filter(s => s.id !== active.scene.id).map(s => html`<button class="btn small" data-a="era" data-id="${s.id}">${icon('fa-clock-rotate-left')} ${s.now ? `Lihat ${eraName(s)}` : 'Kembali ke terkini'}</button>`)}</div>`); }
    $('#wplace', W).textContent = active.scene.title; $('#wkuula', W).hidden = !active.kuula; { const n = $('.w-switch', W), t = n.firstElementChild, h = '#/dunia3d/' + at.b.slug; n.hidden = !has3d(at.b); if (t.getAttribute('href') !== h) t.href = h; }
    $('#wsub', W).textContent = `${at.b.name} · ${spots.filter(p => found.has(p.id)).length} dari ${spots.length} titik ditemukan${fly ? ` · ketinggian ${Math.round(P.y)} m` : ''}${ride === 'jet' ? ` · sasaran kena ${war.hits}` : ''}`;
    goal = (by.find(o => o.p.walk && !found.has(o.p.id)) || by.find(o => !found.has(o.p.id)))?.p; const g = $('.w-next', W); g.hidden = !goal;
    if (goal) { const [dir, d] = bearing(P.x, P.z, goal.x, goal.z); $('span', g).textContent = `${goal.title}, ${meters(d)}`; g.firstElementChild.style.transform = `rotate(${dir - C.yaw - 45}deg)`; }
    spots.forEach(p => { p.show = false; }); by.filter(o => o.d > 4 && o.d < SEE).slice(0, 5).forEach(o => { o.p.show = true; o.p.el.textContent = `${o.p.title}${o.p.list.length > 1 ? ` +${o.p.list.length - 1}` : ''} · ${meters(o.d)}`; });
    by.forEach(o => { o.p.mark.visible = o.d < 700; o.p.pole.visible = o.d > 6; });
    if (mini) { mini.setView(here(), 17, { animate: false }); dot.setLatLng(here()); turn(dot); }
    const up = fly && ride !== 'jet' && above(), down = fly && ride !== 'jet' && below();
    zones.forEach(z => { const d = Math.hypot(z.x - P.x, z.z - P.z); if (z === active) z.load(hd); else if (z.kuula) { if (z !== up && z !== down && !z.alpha && !going) z.unload(); } /* pemutar Kuula berat, dibuka saat dituju saja */ else if (z === up || z === down || (!z.air && !active.air && d < 60)) z.load(); else if ((z.air || active.air || d > 90) && !z.alpha && !going) z.unload(); });
    if (now > saved) { saved = now + 4000; save(); }
  }
  hud.t = 0;

  // ------------------------------------------------------------ gerak
  function move(dt, now) {
    if (keys.has('tl')) C.yaw = wrap(C.yaw - 100 * dt); if (keys.has('tr')) C.yaw = wrap(C.yaw + 100 * dt);
    if (ride === 'jet') { flyJet(dt); shots = Math.max(0, shots - dt); kit.step(dt); return; }
    let f = keys.has('f') - keys.has('b') - stick.y, s = keys.has('r') - keys.has('l') + stick.x; const l = Math.min(1, Math.hypot(f, s));
    const aim = l > .12 && !mapOpen ? (keys.has('run') || run ? RUN : WALK) * l * (power() > 1 ? power() : fly ? 1.4 : 1) : 0; P.v += (aim - P.v) * Math.min(1, dt * 9);
    if (aim) P.dir = wrap(P.dir + wrap(C.yaw + Math.atan2(s, f) * deg - P.dir) * Math.min(1, dt * 8));
    if (P.v > .05 && !lift) {
      const go = aim ? C.yaw + Math.atan2(s, f) * deg : P.dir, dx = Math.sin(go / deg) * P.v * dt, dz = -Math.cos(go / deg) * P.v * dt;
      // Pengunjung selalu berada di dalam foto. Di tepinya ia menyusuri dinding, atau masuk ke foto sebelah bila keduanya bersambung.
      const at = active.ratio(P.x, P.z), free = (x, z) => active.ratio(x, z) < Math.max(EDGE, at - 1e-4) || (!active.air && live.some(q => q !== active && !q.air && q.ready && q.ratio(x, z) < EDGE));
      const open = free(P.x + dx, P.z + dz); press = open || !aim ? 0 : press + dt;
      if (press > .7 && onward && !going) { press = 0; toast(`Lanjut ke ${onward.title}`); visit(onward, onward.zone, true); }
      if (open) { P.x += dx; P.z += dz; } else if (free(P.x + dx, P.z)) P.x += dx; else if (free(P.x, P.z + dz)) P.z += dz;
    }
    if (lift) {
      lift.t = Math.min(1, lift.t + dt / 1.5); const e = lift.t * lift.t * (3 - 2 * lift.t), q = lift; P.y = q.y0 + (q.y1 - q.y0) * e; P.x = q.x0 + (q.x1 - q.x0) * e; P.z = q.z0 + (q.z1 - q.z0) * e; if (lift.t === 1) lift = null;
    } else if (fly) {
      const para = ride === 'parasut', shot = para && J.t < 1.3, up = shot ? 1 : para ? -1 : keys.has('up') - keys.has('down'), v = (power() > 1 ? Math.max(4, active.H / 5) : 3.2) * (shot ? 1.6 * (1.3 - J.t) : para ? .4 : 1); P.y += up * v * dt;
      // Tanpa foto lain di atas atau di bawahnya, batas terbang dilonggarkan.
      const far = active.air && !active.hover, top = far && up > 0 && !above() ? active.ceil * 1.3 : Math.max(active.ceil, far ? P.y : 0), base = far && !below() ? active.floor * .85 : active.floor;
      if (para && P.y <= Math.max(.05, base) && (active.air ? !below() : true)) { leave(); setFly(active.air); if (!active.air) P.y = 0; toast(active.air ? 'Belum ada foto setinggi orang di bawah sini, jadi Anda kembali terbang bebas.' : 'Mendarat dengan selamat.'); }
      else if (up > 0 && P.y >= top) { if (!shot) climb(true); } else if (up < 0 && active.air && P.y <= base) climb(false); else if (up < 0 && !active.air && P.y <= .05) setFly(false);
      if (!lift && !shot) P.y = Math.max(fly ? base : 0, Math.min(para ? Math.max(top, P.y) : top, P.y));
    } else if (P.vy || P.y > 0) { P.vy -= 12 * dt; P.y += P.vy * dt; if (P.y <= 0) P.y = P.vy = 0; }
    me.group.position.set(P.x, 0, P.z); me.group.rotation.y = -P.dir / deg;
    const firing = (keys.has('fire') || shots > 0) && tool && !mapOpen; if (firing) P.dir = C.yaw; me.group.rotation.y = -P.dir / deg;
    me.step(dt, P.v / power(), P.y, fly, tool && ride !== 'parasut' ? (firing ? C.pitch / deg : -.5) : null, ride === 'parasut' ? (J.t < 1.3 ? 'duduk' : 'gantung') : null);
    if (lit !== active && (active.image || active.kuula)) { lit = active; me.light(active.image, active.scene.heading); } // cahaya tokoh mengikuti foto yang sedang dimasuki
    if (firing) {
      const p = Math.min(80, C.pitch + (tool === 'api' ? 24 : 8)) / deg, y = C.yaw / deg, d = { x: Math.sin(y) * Math.cos(p), y: Math.sin(p), z: -Math.cos(y) * Math.cos(p) };
      kit.fire(tool, { x: P.x + Math.cos(y) * .24 + d.x * .9, y: P.y + 1.36 + Math.sin(C.pitch / deg) * .9, z: P.z + Math.sin(y) * .24 + d.z * .9 }, d, dt, power());
    }
    if (ride) hang(dt);
    shots = Math.max(0, shots - dt); kit.step(dt);
  }
  function look(dt) {
    quake *= Math.exp(-dt * 1.9); const now = performance.now() / 1000, q = quake * (calm ? .15 : 1), yaw = C.yaw + q * (Math.sin(now * 61) + Math.sin(now * 37.7)) * .9, pitch = C.pitch + q * (Math.sin(now * 53) + Math.sin(now * 41.3)) * 1.1;
    const y = yaw / deg, p = pitch / deg, dx = Math.sin(y) * Math.cos(p), dy = Math.sin(p), dz = -Math.cos(y) * Math.cos(p), hy = 1.65 + P.y;
    zones.forEach(z => { if (z === active || z.alpha > 0) z.follow(P.x, P.z); });
    const close = ride === 'jet' ? 1 : .1; if (cam.near !== close) { cam.near = close; cam.updateProjectionMatrix(); } // jarak dekat yang besar menghilangkan kedip di badan jet
    let d = !ride || C.dist < .8 ? C.dist : ride === 'jet' ? 14 + C.dist : 6 + C.dist; const tall = ride === 'jet' ? 3.4 : ride ? 2.2 : .35, out = r => active?.inside(P.x - dx * r, P.z - dz * r) > .98;
    while (d > .8 && out(d)) d -= .4;
    if (hy + tall - dy * d < .3) d = Math.max(0, (hy + .05) / dy);
    const first = d < .8; if (first) d = 0; me.group.visible = !first && ride !== 'jet'; if (ride === 'jet') plane.group.visible = !first;
    const side = tool && !first ? Math.min(.75, d * .18) : 0; // geser ke atas bahu supaya bidikan tidak tertutup kepala
    cam.position.set(P.x + Math.cos(y) * side - dx * d, hy + (first ? 0 : tall) - dy * d, P.z + Math.sin(y) * side - dz * d); cam.rotation.set(p, -y, 0, 'YXZ'); cam.updateMatrixWorld(); active?.aim?.(cam, yaw, pitch);
  }
  function blend(dt) {
    zones.forEach(z => { if (!active.air && !z.air && z !== active && z.ready && z.raw(P.x, P.z) < Math.min(.6, active.raw(P.x, P.z) * .7)) active = z; });
    active.alpha = Math.min(1, active.alpha + dt * 1.8); if (active.alpha === 1) zones.forEach(z => { if (z !== active) z.alpha = 0; }); // foto lama tetap di belakang sampai yang baru utuh
  }
  const v3 = new T.Vector3();
  function draw() {
    me.shadow(renderer); renderer.clear();
    const vis = zones.filter(z => z.alpha > 0 && z.mesh).sort((a, b) => (a === active) - (b === active));
    vis.forEach(z => { photos.add(z.mesh); renderer.clearDepth(); renderer.render(photos, cam); photos.remove(z.mesh); });
    if (vis.length) renderer.clearDepth();
    renderer.render(front, cam);
    const w = W.clientWidth, h = W.clientHeight, taken = [], box = $('.w-lock', W);
    box.hidden = !aimed; if (aimed) { v3.set(aimed.x, aimed.y, aimed.z).project(cam); box.style.transform = `translate(${(v3.x + 1) / 2 * w}px,${(1 - v3.y) / 2 * h}px) translate(-50%,-50%)`; }
    order.forEach(p => {
      let ok = p.show; if (ok) { v3.set(p.x, 3.4, p.z).project(cam); ok = v3.z < 1 && Math.abs(v3.x) < 1.1; } if (p.el.hidden === ok) p.el.hidden = !ok; if (!ok) return;
      const x = (v3.x + 1) / 2 * w; let y = Math.max(150, (1 - v3.y) / 2 * h); while (taken.some(t => Math.abs(t[0] - x) < 210 && Math.abs(t[1] - y) < 30)) y -= 30; // yang lebih jauh naik di atas yang dekat
      taken.push([x, y]); p.el.style.transform = `translate(${x}px,${y}px) translate(-50%,-100%)`;
    });
  }
  const size = () => { const w = W.clientWidth, h = W.clientHeight; renderer.setPixelRatio(Math.min(devicePixelRatio, coarse ? 1.5 : 2)); renderer.setSize(w, h, false); cam.aspect = w / h; cam.fov = w < h ? 78 : 65; cam.updateProjectionMatrix(); war.px = kit.px = h * renderer.getPixelRatio() / 2 / Math.tan(cam.fov / 2 / deg); };
  const ro = new ResizeObserver(size); ro.observe(W); size();
  let prev = performance.now();
  function frame(now) {
    raf = requestAnimationFrame(frame); const dt = Math.min(.05, Math.max(0, now - prev) / 1000); prev = now;
    if (mapOpen || !active) return;
    move(dt, now); drift(dt); blend(dt); look(dt); war.step(dt, P, cam); hud(now); draw();
  }
  raf = requestAnimationFrame(frame);
  first.load().then(ok => {
    if (dead) return; if (!ok) return fail('Fotonya gagal diunduh. Periksa koneksi lalu buka lagi halaman ini.');
    enter(first); load.classList.add('done'); setTimeout(() => load.remove(), 400); if (!pref('dunia-bantuan')) { pref('dunia-bantuan', true); help(); }
  });
  return () => {
    dead = true; save(); cancelAnimationFrame(raf); ro.disconnect(); removeEventListener('keydown', kd); removeEventListener('keyup', ku); removeEventListener('blur', blur); document.removeEventListener('visibilitychange', sleep);
    mini?.remove(); big?.remove(); zones.forEach(z => z.dispose()); kit.dispose(); me.dispose(); front.traverse(o => { o.geometry?.dispose(); o.material?.dispose?.(); }); renderer.dispose(); renderer.forceContextLoss();
  };
}
