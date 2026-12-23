import { parseKuula, kuulaEmbed, toScreen, fromScreen, toView, zoomFor, deviceView } from '../services/kuula.js';
import { drawSpot } from './types.js';
let api;
const loadApi = () => api ||= new Promise((res, rej) => { const s = document.createElement('script'); s.src = 'https://static.kuula.io/api.js'; s.onload = () => res(window.KuulaPlayerAPI); s.onerror = rej; document.head.append(s); });

/** Kuula berjalan di iframe. Arah pandangnya dilaporkan tiap 100 ms lewat Player API, jadi penanda digambar di lapisan sendiri di atasnya. */
export function kuulaProvider(root, scene, { onLoad, onError, onPost, onKuulaHotspot, onView, onPick, startView }) {
  const f = document.createElement('iframe'), pins = document.createElement('div');
  let K, frame = null, dead = false, cam = null, home = null, post = null, spots = [], picking = false, spin = false, drag = null, ready = false, queued = null, wait;
  pins.className = 'kuula-pins';
  f.title = scene.title; f.allow = 'fullscreen; gyroscope; accelerometer; xr-spatial-tracking'; f.className = 'kuula-frame'; f.referrerPolicy = 'strict-origin-when-cross-origin';
  const slow = setTimeout(() => { if (!dead) onError('Kuula belum merespons. Pastikan panorama masih ada dan boleh dibagikan.'); }, 20000);
  const size = () => [pins.clientWidth, pins.clientHeight];
  const aim = o => { if (ready) K.setOrientation(frame, { ...cam, ...o }); else queued = { ...queued, ...o }; };
  // Perintah arah sebelum gambar siap membuat laporan arah Kuula meleset, jadi ditahan sampai pesan postready.
  const start = () => { if (ready || dead) return; clearTimeout(wait); clearTimeout(slow); ready = true; if (startView) self.look(startView.pitch, startView.yaw, startView.hfov); if (queued) aim(queued); onLoad(); };
  const msg = e => { if (e.source === f.contentWindow && e.data?.kuula && e.data.cmd === 'postready') { clearTimeout(wait); wait = setTimeout(start, 300); } };
  addEventListener('message', msg);
  const draw = () => { if (ready && cam) spots.forEach(s => { const p = post === home && toScreen(cam, s, ...size()); s.el.hidden = !p; if (p) s.el.style.transform = `translate(${p[0]}px,${p[1]}px)`; }); };
  // Putaran bawaan Kuula tidak pernah dilaporkan arahnya, jadi penanda dan radar meleset. Karena itu kamera diputar dari sini.
  // Selama diputar otomatis atau mengikuti gerak HP, lapisan penanda yang menerima geseran, supaya keduanya bisa jalan bersama.
  let turn = 0, head = 0, tilt = null, base = null;
  const drive = () => pins.classList.toggle('driven', spin || !!tilt);
  const step = t0 => { turn = requestAnimationFrame(t => { if (!drag) { head = (head + Math.min(t - t0, 100) * .004) % 360; K.setHeading(frame, head); } step(t); }); };
  const stopTilt = () => { if (tilt) { removeEventListener('deviceorientation', tilt); tilt = null; drive(); self.onGyro?.(false); } };
  const mine = fn => e => { if (e.frame === frame) fn(e.data); };
  const ev = { frameloaded: e => { if (e.element === f) { frame = e.frame; post = home = parseKuula(scene.kuula_url).post || e.data.posts[0]?.id; K.setAutoRotate(frame, 0); wait = setTimeout(start, 10000); } },
    orientation: mine(d => { cam = { heading: d.heading, pitch: d.pitch, zoom: d.zoom }; if (ready) { draw(); onView?.(self.view()); } }),
    postloaded: mine(d => { post = d.id; draw(); onPost?.(d); }), hotspot: mine(d => onKuulaHotspot?.(d)) };
  f.onload = () => { if (!K) { clearTimeout(slow); onLoad(); } };
  loadApi().then(k => { K = k; if (!dead) Object.entries(ev).forEach(([n, h]) => K.addEventListener(n, h)); }, () => console.warn('Kuula Player API tidak dimuat; embed tetap tampil.'))
    .finally(() => { if (!dead) { try { f.src = kuulaEmbed(scene.kuula_url); root.append(f, pins); } catch (e) { clearTimeout(slow); onError(e.message); } } });
  // Saat menaruh titik, lapisan penanda menangkap klik; geseran diteruskan ke Kuula sebagai putaran kamera.
  pins.onpointerdown = e => { if ((picking || spin || tilt) && cam && e.isPrimary && !e.target.closest('.hs')) { drag = { x: e.clientX, y: e.clientY, cam, moved: false }; pins.setPointerCapture(e.pointerId); } };
  pins.onpointermove = e => {
    if (!drag) return;
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y, k = (80 + 40 * drag.cam.zoom) / pins.clientHeight;
    if (!(drag.moved ||= Math.hypot(dx, dy) >= 8)) return;
    if (tilt) { base += (drag.x0 ?? 0) - dx * k; drag.x0 = dx * k; return; }
    aim({ heading: head = (drag.cam.heading - dx * k + 360) % 360, pitch: Math.max(-90, Math.min(90, drag.cam.pitch - dy * k)) });
  };
  pins.onpointerup = e => { const d = drag, r = pins.getBoundingClientRect(); drag = null; if (picking && d && !d.moved) onPick?.(fromScreen(cam, e.clientX - r.left, e.clientY - r.top, ...size())); };
  pins.onpointercancel = () => { drag = null; };
  pins.onwheel = e => { e.preventDefault(); self.zoom(Math.sign(e.deltaY) * 4); };
  const self = {
    kind: 'kuula', angular: true, resize: draw,
    view: () => ready && cam && toView(cam, ...size()),
    setHotspots(list) { spots = list.map(s => { const el = document.createElement('div'); el.className = `hs hs-${s.type} ${s.cls || ''}`; el.hidden = true; drawSpot(el, s, () => { if (!picking) s.onClick?.(s); }); return { ...s, el }; }); pins.replaceChildren(...spots.map(s => s.el)); draw(); },
    pick(b) { picking = b; root.classList.toggle('picking', b); if (b) { self.rotate(false); stopTilt(); if (post !== home) K.load(frame, home); } },
    look(pitch, yaw, hfov) { aim({ pitch: -pitch, heading: (yaw + 360) % 360, ...(hfov && { zoom: zoomFor(hfov, ...size()) }) }); },
    zoom(d) { if (cam) aim({ zoom: Math.max(-1, Math.min(1, cam.zoom + d / 40)) }); },
    reset: () => aim({ heading: 0, pitch: 0, zoom: 0 }),
    rotate(b) { if (cam) { if (b) stopTilt(); spin = b; cancelAnimationFrame(turn); if (b) { head = cam.heading; step(performance.now()); } drive(); self.onRotate?.(b); } }, get rotating() { return spin; },
    /** Menyalakan atau mematikan mode gerak HP. Hasilnya null bila sensor tidak ada atau izinnya ditolak. */
    async gyro() {
      if (tilt) { stopTilt(); return false; }
      const D = window.DeviceOrientationEvent;
      if (!cam || !D || (D.requestPermission && await D.requestPermission().catch(() => '') !== 'granted')) return null;
      const first = await new Promise(r => { const f = e => { if (e.alpha !== null) done(e); }, done = e => { removeEventListener('deviceorientation', f); clearTimeout(t); r(e); }, t = setTimeout(done, 1500, null); addEventListener('deviceorientation', f); });
      if (!first || dead) return null;
      self.rotate(false); base = cam.heading - deviceView(first).yaw;
      tilt = e => { if (e.alpha === null) return; const w = deviceView(e); K.setHeading(frame, ((w.yaw + base) % 360 + 360) % 360); K.setPitch(frame, -w.pitch); };
      addEventListener('deviceorientation', tilt); drive(); return true;
    },
    destroy() { dead = true; cancelAnimationFrame(turn); stopTilt(); clearTimeout(slow); clearTimeout(wait); removeEventListener('message', msg); if (K) Object.entries(ev).forEach(([n, h]) => K.removeEventListener(n, h)); root.replaceChildren(); }
  };
  return self;
}
