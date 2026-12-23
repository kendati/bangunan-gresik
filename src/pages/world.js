/* global L */
import { $, html, render, icon, modal, on, toast } from '../lib/dom.js';
import { needMap } from '../lib/libs.js';
import { layers } from '../components/map.js';
import { pref } from '../lib/store.js';
import { canHD } from '../viewer/pannellum-provider.js';
import { toXZ, toLL, bearing } from '../world/geo.js';

const WALK = 3.2, RUN = 9, SEE = 260, deg = 180 / Math.PI, wrap = a => ((a + 540) % 360 + 360) % 360 - 180;
const meters = d => d < 1000 ? `${Math.round(d)} m` : `${(d / 1000).toLocaleString('id-ID', { maximumFractionDigits: 1 })} km`;
const help = () => modal(html`<h2>Cara berjalan di Gresik</h2><dl class="help"><dt>${icon('fa-person-walking')} Berjalan</dt><dd>Tombol W A S D atau panah atas dan bawah. Di HP, geser lingkaran di kiri bawah.</dd><dt>${icon('fa-person-running')} Berlari</dt><dd>Tahan Shift, atau tekan tombol lari.</dd><dt>${icon('fa-hand')} Melihat sekeliling</dt><dd>Geser layar. Panah kiri dan kanan juga memutar pandangan. Gulir atau cubit untuk mendekat.</dd>
  <dt>${icon('fa-circle-dot')} Titik foto</dt><dd>Di tiang emas, dunia berubah menjadi foto 360° asli yang bisa Anda jalani. Di tiang biru, tekan tombol yang muncul untuk membuka fotonya.</dd><dt>${icon('fa-map')} Peta</dt><dd>Tekan M untuk membuka peta dan pindah ke titik lain.</dd></dl><p class="note">Bentuk bangunan dan jalan berasal dari peta asli. Tinggi dan warna bangunan di luar foto adalah perkiraan.</p><button class="btn primary" data-close>Mulai berjalan</button>`);

/** Titik foto yang berdekatan digabung menjadi satu tiang. */
function groupSpots(c, foto) {
  const spots = [];
  c.buildings.forEach(b => b.scenes.forEach(s => {
    const lat = s.latitude ?? b.latitude, lon = s.longitude ?? b.longitude; if (lat == null || lon == null) return;
    const [x, z] = toXZ(lat, lon), walk = s.provider === 'local_pannellum' && !!foto[s.panorama_url] && s.latitude != null && s.heading != null && s.altitude_m > 0;
    let p = spots.find(q => q.b === b && Math.hypot(q.x - x, q.z - z) < 10);
    if (!p) spots.push(p = { b, x, z, list: [], walk: null }); else if (walk && !p.walk) Object.assign(p, { x, z });
    if (walk && !p.walk) { p.walk = s; p.list.unshift(s); } else p.list.push(s);
  }));
  spots.forEach(p => { p.id = `${p.b.slug}/${p.list[0].slug}`; p.title = p.list[0].title; });
  return spots;
}

export default async function world(el, c, [slug, sceneSlug]) {
  document.title = 'Dunia Gresik | JESIKA';
  render(el, html`<div class="world" id="world"><canvas aria-label="Dunia Gresik tiga dimensi"></canvas><div class="w-labels" aria-hidden="true"></div>
    <header class="t-top"><a class="icon-btn" href="#/" aria-label="Kembali ke peta">${icon('fa-arrow-left')}</a><div class="t-title"><h1 id="wplace">Dunia Gresik</h1><span id="wsub"></span></div><div class="t-act"><button class="icon-btn" data-a="view" aria-label="Ganti sudut pandang">${icon('fa-eye')}</button><button class="icon-btn" data-a="help" aria-label="Bantuan">${icon('fa-question')}</button></div></header>
    <button class="w-next" data-a="map" hidden><i class="fa-solid fa-location-arrow" aria-hidden="true"></i><span></span></button>
    <div class="w-mini"><div id="wmini"></div><button data-a="map" aria-label="Buka peta besar"></button></div><span class="w-attr">Citra &copy; Esri. Peta &copy; OpenStreetMap, Overture</span>
    <div class="w-near" id="wnear" role="status"></div>
    <div class="w-stick" aria-hidden="true"><i></i></div><div class="w-btns"><button class="icon-btn" data-a="run" aria-pressed="false" aria-label="Lari">${icon('fa-person-running')}</button><button class="icon-btn" data-a="jump" aria-label="Lompat">${icon('fa-arrow-up')}</button></div>
    <div class="w-map" id="wmap" hidden><header><h2>Pindah ke titik lain</h2><button class="icon-btn" data-a="map" aria-label="Tutup peta">${icon('fa-xmark')}</button></header><div id="wbig"></div><ul class="places"></ul></div>
    <div class="load" id="load" role="status"><div><strong>Dunia Gresik</strong><span>Menyiapkan bangunan, jalan, dan foto 360°</span></div></div></div>`);
  const W = $('#world', el), canvas = $('canvas', W), load = $('#load', W);
  const fail = m => render(load, html`<div><strong>Dunia belum bisa ditampilkan</strong><span>${m}</span><a class="btn primary" href="#/">Ke peta</a></div>`);
  let T, foto, photoZone, city, avatar, renderer;
  try {
    [T, { photoZone }, { city }, { avatar }, foto] = await Promise.all([import('../../vendor/three.min.js'), import('../world/photo.js'), import('../world/city.js'), import('../world/avatar.js'), fetch(new URL('../../assets/dunia/foto.json', import.meta.url)).then(r => r.json())]);
    renderer = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  } catch (e) { console.error(e); fail(renderer === undefined && T ? 'Perangkat ini tidak mendukung grafis 3D (WebGL 2).' : 'Berkasnya gagal diunduh. Periksa koneksi Anda.'); return; }
  renderer.outputColorSpace = T.LinearSRGBColorSpace; renderer.autoClear = false;
  const coarse = matchMedia('(pointer: coarse)').matches; W.classList.toggle('touch', coarse);

  // ------------------------------------------------------------ adegan
  const base = new T.Scene(), photos = new T.Scene(), front = new T.Scene(), cam = new T.PerspectiveCamera(65, 1, .1, 4000), HAZE = 0xc9dcea;
  base.fog = new T.Fog(HAZE, 160, 1000);
  [base, front].forEach(s => { const sun = new T.DirectionalLight(0xfff1d8, 1.5); sun.position.set(.5, 1, .35); s.add(new T.HemisphereLight(0xffffff, 0xd8d2c8, 2.3), sun); });
  const sky = new T.Mesh(new T.SphereGeometry(3000, 24, 16), new T.ShaderMaterial({ side: T.BackSide, depthTest: false, depthWrite: false, vertexShader: 'varying float h; void main(){ h = normalize(position).y; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: 'varying float h; void main(){ gl_FragColor = vec4(mix(vec3(.79, .863, .918), vec3(.25, .52, .82), smoothstep(0., .55, h)), 1.); }' }));
  const land = new T.Mesh(new T.PlaneGeometry(6000, 6000).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ color: 0x8f9a78, depthTest: false, depthWrite: false }));
  sky.renderOrder = -10; land.renderOrder = -9; sky.frustumCulled = land.frustumCulled = false; base.add(sky, land);
  const town = city(base), me = avatar(); front.add(me.group);
  const spots = groupSpots(c, foto), hd = canHD(16384), zones = spots.flatMap(p => p.list.filter(s => foto[s.panorama_url] && s.latitude != null && s.heading != null && s.altitude_m > 0).map(s => Object.assign(photoZone(s, foto[s.panorama_url], { hd }), { spot: p })));
  spots.forEach(p => {
    const color = p.walk ? 0xf7c21a : 0x2f7fe0, m = new T.Group(); m.position.set(p.x, 0, p.z);
    const pole = new T.Mesh(new T.CylinderGeometry(.35, .35, 30, 16, 1, true), new T.MeshBasicMaterial({ color, transparent: true, opacity: .3, depthWrite: false, side: T.DoubleSide })), ring = new T.Mesh(new T.RingGeometry(1.3, 1.6, 40).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ color, transparent: true, opacity: .9, depthWrite: false }));
    pole.position.y = 15; ring.position.y = .05; m.add(pole, ring); front.add(m); p.mark = m; p.pole = pole;
    p.el = document.createElement('div'); p.el.className = p.walk ? 'w-label' : 'w-label blue'; p.el.hidden = true; $('.w-labels', W).append(p.el);
  });

  // ------------------------------------------------------------ pemain
  const found = new Set(pref('ditemukan') || []), P = { x: 0, z: 0, y: 0, vy: 0, dir: 0, v: 0 }, C = { yaw: 0, pitch: -8, dist: 4.6 }, keys = new Set(), stick = { x: 0, y: 0 };
  let run = false, active = null, near = null, dead = false, raf = 0, mini, dot, big, bigDot, mapOpen = false, saved = 0, order = spots;
  /** Pindahkan pemain ke sebuah titik, menghadap ke sana bila titiknya bukan ruang foto. */
  function place(p) {
    P.x = p.x; P.z = p.z; P.y = P.vy = 0; P.v = 0; C.pitch = -8;
    if (p.walk) C.yaw = p.walk.heading + (p.walk.initial_yaw || 0); else { P.z += 12; C.yaw = 0; }
    P.dir = C.yaw; P.free = performance.now() + 4000; // bila mendarat di dalam bangunan yang baru termuat, cari tempat kosong
  }
  function travel(p) { W.classList.add('fade'); setTimeout(() => { if (dead) return; place(p); toggleMap(false); W.classList.remove('fade'); }, 260); }
  const start = slug && spots.find(p => p.b.slug === slug && (!sceneSlug || p.list.some(s => s.slug === sceneSlug))), last = pref('dunia');
  if (start) place(start); else if (last && last.every(Number.isFinite)) { [P.x, P.z, C.yaw] = last; P.dir = C.yaw; } else place(spots.find(p => p.walk) || spots[0]);
  history.replaceState(null, '', '#/dunia'); // kembali dari foto membawa pengunjung ke posisi terakhirnya

  // ------------------------------------------------------------ kontrol
  const jump = () => { if (P.y === 0) P.vy = 4.6; };
  const act = {
    help, view: () => { C.dist = C.dist < .6 ? 4.6 : 0; }, map: () => toggleMap(), jump, run: t => { run = !run; t.setAttribute('aria-pressed', run); },
    open: t => { save(); location.hash = `#/tur/${t.dataset.to}`; }
  };
  on(W, 'click', '[data-a]', (e, t) => { act[t.dataset.a](t); if (e.detail) t.blur(); });
  const KEYS = { KeyW: 'f', ArrowUp: 'f', KeyS: 'b', ArrowDown: 'b', KeyA: 'l', KeyD: 'r', ArrowLeft: 'tl', ArrowRight: 'tr', ShiftLeft: 'run', ShiftRight: 'run' };
  const kd = e => {
    if (e.key === 'Escape' && mapOpen) return toggleMap(false);
    if (document.querySelector('dialog[open]') || /INPUT|TEXTAREA|SELECT/.test(e.target.tagName) || e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.code === 'KeyM') return toggleMap(); if (mapOpen) return;
    if (KEYS[e.code]) { keys.add(KEYS[e.code]); if (e.code.startsWith('Arrow')) e.preventDefault(); }
    else if (e.code === 'Space' && !/BUTTON|A/.test(e.target.tagName)) { e.preventDefault(); jump(); } else if (e.code === 'KeyV') act.view(); else if (e.code === 'KeyE') $('#wnear [data-to]', W)?.click();
  };
  const ku = e => keys.delete(KEYS[e.code]), blur = () => keys.clear();
  addEventListener('keydown', kd); addEventListener('keyup', ku); addEventListener('blur', blur);
  const touch = new Map();
  canvas.onpointerdown = e => { touch.set(e.pointerId, [e.clientX, e.clientY]); canvas.setPointerCapture(e.pointerId); };
  canvas.onpointermove = e => {
    const o = touch.get(e.pointerId); if (!o) return;
    const gap = () => { const [a, b] = [...touch.values()]; return Math.hypot(a[0] - b[0], a[1] - b[1]); }, before = touch.size === 2 && gap();
    touch.set(e.pointerId, [e.clientX, e.clientY]);
    if (before) { zoom((before - gap()) * .02); return; }
    C.yaw = wrap(C.yaw - (e.clientX - o[0]) * .25); C.pitch = Math.max(-65, Math.min(60, C.pitch + (e.clientY - o[1]) * .2)); // pandangan ditarik, sama seperti panorama
  };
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
    if (b === mapOpen) return; mapOpen = b; $('#wmap', W).hidden = !b; keys.clear(); if (!b) return canvas.focus?.();
    render($('#wmap .places', W), spots.map((p, i) => html`<li><button data-go="${i}"><strong>${icon(found.has(p.id) ? 'fa-circle-check' : p.walk ? 'fa-person-walking' : 'fa-street-view')} ${p.title}</strong><span>${p.b.name}, ${meters(Math.hypot(p.x - P.x, p.z - P.z))}</span></button></li>`));
    try { await needMap(); } catch { return; } if (dead || !mapOpen) return;
    if (!big) {
      big = L.map($('#wbig', W)); const { osm, sat } = layers(); sat.addTo(big); L.control.layers({ Satelit: sat, Peta: osm }, null, { collapsed: false }).addTo(big);
      spots.forEach(p => dotFor(p, big).bindTooltip(`${p.title}, ${p.b.name}`).on('click', () => travel(p))); bigDot = L.marker(here(), { icon: arrow(), interactive: false }).addTo(big);
    }
    big.invalidateSize(); bigDot.setLatLng(here()); turn(bigDot); big.setView(here(), 15);
  }
  const turn = m => { const i = m?.getElement()?.firstElementChild; if (i) i.style.transform = `rotate(${C.yaw}deg)`; };
  on($('#wmap', W), 'click', '[data-go]', (e, t) => travel(spots[t.dataset.go]));

  // ------------------------------------------------------------ keterangan di layar
  const save = () => { pref('dunia', [P.x, P.z, C.yaw].map(v => +v.toFixed(2))); };
  function hud(now) {
    if (now < hud.t) return; hud.t = now + 200;
    const by = spots.map(p => ({ p, d: Math.hypot(p.x - P.x, p.z - P.z) })).sort((a, b) => a.d - b.d), n = by[0]; order = by.map(o => o.p);
    // Titik di dalam bangunan tidak bisa didekati sampai habis, jadi jangkauannya lebih jauh.
    const at = n && n.d < 40 && (n.d < 9 || active?.spot === n.p || (n.d < 32 && town.blocked(n.p.x, n.p.z))) ? n.p : null;
    if (at && !found.has(at.id)) { found.add(at.id); pref('ditemukan', [...found]); toast(`Titik ditemukan: ${at.title}`); at.pole.material.opacity = .14; }
    if (at !== near) { near = at; render($('#wnear', W), at ? html`<p>${at.walk ? html`<span>Anda berjalan di dalam foto 360° asli.</span> Buka foto lengkapnya:` : 'Buka foto 360° di titik ini:'}</p><div class="row">${at.list.slice(0, 5).map((s, i) => html`<button class="btn small ${i ? '' : 'primary'}" data-a="open" data-to="${at.b.slug}/${s.slug}">${icon(s.altitude_m > 20 || /udara|atas/.test(s.slug) ? 'fa-helicopter' : 'fa-street-view')} ${s.title}</button>`)}</div>` : ''); }
    $('#wplace', W).textContent = active ? active.scene.title : n && n.d < 400 ? 'Sekitar ' + n.p.b.name : 'Kabupaten Gresik';
    $('#wsub', W).textContent = `${active ? active.spot.b.name + ' · ' : ''}${spots.filter(p => found.has(p.id)).length} dari ${spots.length} titik ditemukan`;
    const goal = by.find(o => !found.has(o.p.id)), g = $('.w-next', W); g.hidden = !goal;
    if (goal) { $('span', g).textContent = `${goal.p.title}, ${meters(goal.d)}`; g.firstElementChild.style.transform = `rotate(${bearing(P.x, P.z, goal.p.x, goal.p.z)[0] - C.yaw - 45}deg)`; }
    spots.forEach(p => { p.show = false; }); by.filter(o => o.d > 4 && o.d < SEE).slice(0, 5).forEach(o => { o.p.show = true; o.p.el.textContent = `${o.p.title}${o.p.list.length > 1 ? ` +${o.p.list.length - 1}` : ''} · ${meters(o.d)}`; });
    by.forEach(o => { o.p.mark.visible = o.d < 700; o.p.pole.visible = o.d > 6; });
    if (mini) { mini.setView(here(), 17, { animate: false }); dot.setLatLng(here()); turn(dot); }
    zones.forEach(z => { const d = Math.hypot(z.x - P.x, z.z - P.z); if (d < 110) z.load(); else if (d > 260) z.unload(); });
    if (now > saved) { saved = now + 4000; save(); }
  }
  hud.t = 0;

  // ------------------------------------------------------------ gerak
  function move(dt, now) {
    if (keys.has('tl')) C.yaw = wrap(C.yaw - 100 * dt); if (keys.has('tr')) C.yaw = wrap(C.yaw + 100 * dt);
    let f = keys.has('f') - keys.has('b') - stick.y, s = keys.has('r') - keys.has('l') + stick.x; const l = Math.min(1, Math.hypot(f, s));
    const aim = l > .12 && !mapOpen ? (keys.has('run') || run ? RUN : WALK) * l : 0; P.v += (aim - P.v) * Math.min(1, dt * 9);
    if (aim) P.dir = wrap(P.dir + wrap(C.yaw + Math.atan2(s, f) * deg - P.dir) * Math.min(1, dt * 12));
    if (P.v > .05) {
      const go = aim ? C.yaw + Math.atan2(s, f) * deg : P.dir, dx = Math.sin(go / deg) * P.v * dt, dz = -Math.cos(go / deg) * P.v * dt;
      // Di dalam foto yang berlaku adalah fotonya, jadi bangunan dari peta tidak menghalangi. Menyusuri dinding tetap bisa.
      const free = (x, z) => active?.alpha > .5 || !town.blocked(x, z) || town.blocked(P.x, P.z);
      if (free(P.x + dx, P.z + dz)) { P.x += dx; P.z += dz; } else if (free(P.x + dx, P.z)) P.x += dx; else if (free(P.x, P.z + dz)) P.z += dz;
    }
    if (now < P.free && !active && town.blocked(P.x, P.z)) for (let r = 2; r < 60; r += 2) { const a = [0, 45, 90, 135, 180, 225, 270, 315].find(d => !town.blocked(P.x + Math.sin(d / deg) * r, P.z + Math.cos(d / deg) * r)); if (a !== undefined) { P.x += Math.sin(a / deg) * r; P.z += Math.cos(a / deg) * r; break; } }
    if (P.vy || P.y > 0) { P.vy -= 12 * dt; P.y += P.vy * dt; if (P.y <= 0) P.y = P.vy = 0; }
    me.group.position.set(P.x, 0, P.z); me.group.rotation.y = -P.dir / deg; me.step(dt, P.v, P.y);
  }
  function look() {
    const y = C.yaw / deg, p = C.pitch / deg, dx = Math.sin(y) * Math.cos(p), dy = Math.sin(p), dz = -Math.cos(y) * Math.cos(p), hy = 1.65 + P.y;
    let d = C.dist; const out = r => active?.alpha > .5 ? active.ratio(P.x - dx * r, P.z - dz * r) > .93 : town.blocked(P.x - dx * r, P.z - dz * r);
    while (d > .8 && out(d)) d -= .4;
    if (hy + .35 - dy * d < .3) d = Math.max(0, (hy + .05) / dy);
    const first = d < .8; if (first) d = 0; me.group.visible = !first;
    cam.position.set(P.x - dx * d, hy + (first ? 0 : .35) - dy * d, P.z - dz * d); cam.rotation.set(p, -y, 0, 'YXZ'); cam.updateMatrixWorld();
  }
  function blend(dt) {
    const w = zones.map(z => z.weight(P.x, P.z)); let best = active && active.weight(P.x, P.z) > .05 ? active : null;
    zones.forEach((z, i) => { if (w[i] > 0 && (!best || (z !== best && z.ratio(P.x, P.z) < best.ratio(P.x, P.z) * .7))) best = z; });
    active = best;
    zones.forEach(z => { const aim = z === active ? z.weight(P.x, P.z) : 0; if (z !== active && active && active.alpha < 1) return; z.alpha += Math.max(-dt * 1.8, Math.min(dt * 1.8, aim - z.alpha)); }); // foto lama tetap di belakang sampai yang baru utuh
  }
  const v3 = new T.Vector3();
  function draw() {
    renderer.clear();
    if (!zones.some(z => z.alpha >= 1)) { sky.position.copy(cam.position); land.position.set(P.x, 0, P.z); renderer.render(base, cam); }
    const vis = zones.filter(z => z.alpha > 0).sort((a, b) => (a === active) - (b === active));
    vis.forEach(z => { photos.add(z.mesh); renderer.clearDepth(); renderer.render(photos, cam); photos.remove(z.mesh); });
    if (vis.length) renderer.clearDepth();
    renderer.render(front, cam);
    const w = W.clientWidth, h = W.clientHeight, taken = [];
    order.forEach(p => {
      let ok = p.show; if (ok) { v3.set(p.x, 3.4, p.z).project(cam); ok = v3.z < 1 && Math.abs(v3.x) < 1.1; } if (p.el.hidden === ok) p.el.hidden = !ok; if (!ok) return;
      const x = (v3.x + 1) / 2 * w; let y = Math.max(150, (1 - v3.y) / 2 * h); while (taken.some(t => Math.abs(t[0] - x) < 210 && Math.abs(t[1] - y) < 30)) y -= 30; // yang lebih jauh naik di atas yang dekat
      taken.push([x, y]); p.el.style.transform = `translate(${x}px,${y}px) translate(-50%,-100%)`;
    });
  }
  const size = () => { const w = W.clientWidth, h = W.clientHeight; renderer.setPixelRatio(Math.min(devicePixelRatio, coarse ? 1.5 : 2)); renderer.setSize(w, h, false); cam.aspect = w / h; cam.fov = w < h ? 78 : 65; cam.updateProjectionMatrix(); };
  const ro = new ResizeObserver(size); ro.observe(W); size();
  let prev = performance.now(), opened = false; const t0 = prev;
  function frame(now) {
    raf = requestAnimationFrame(frame); const dt = Math.min(.05, Math.max(0, now - prev) / 1000); prev = now;
    if (mapOpen) return;
    move(dt, now); blend(dt); look(); town.update(P.x, P.z, now); hud(now); draw();
    const z = zones.find(q => q.ratio(P.x, P.z) < .74);
    if (!opened && (now - t0 > 9000 || (z ? z.alpha >= 1 : now - t0 > 1500))) { opened = true; load.classList.add('done'); setTimeout(() => load.remove(), 400); if (!pref('dunia-bantuan')) { pref('dunia-bantuan', true); help(); } }
  }
  raf = requestAnimationFrame(frame);
  return () => {
    dead = true; save(); cancelAnimationFrame(raf); ro.disconnect(); removeEventListener('keydown', kd); removeEventListener('keyup', ku); removeEventListener('blur', blur);
    mini?.remove(); big?.remove(); zones.forEach(z => z.dispose()); town.dispose(); me.dispose(); front.traverse(o => { o.geometry?.dispose(); o.material?.dispose?.(); }); renderer.dispose(); renderer.forceContextLoss();
  };
}
