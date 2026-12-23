import { url } from '../lib/dom.js';
import { drawSpot } from './types.js';
import { tilt } from './tilt.js';
import { flatLayer, isFlat } from './flat.js';

const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const maxTexture = (() => { const g = document.createElement('canvas').getContext('webgl'); const n = g?.getParameter(g.MAX_TEXTURE_SIZE) || 0; g?.getExtension('WEBGL_lose_context')?.loseContext(); return n; })();
/** Pannellum memecah gambar menjadi dua tekstur, jadi lebar 8192 butuh batas tekstur 4096. */
export const canHD = w => maxTexture >= w / 2 && !navigator.connection?.saveData && !(matchMedia('(pointer: coarse)').matches && (navigator.deviceMemory || 4) < 4);

export function pannellumProvider(root, scene, { onLoad, onError, onView, onPick, startView, hd = true, speed = 1 }) {
  let v, layer, flat, dead = false, level = [scene.settings?.level_pitch || 0, scene.settings?.level_roll || 0], spots = new Map(), picking = false, down = null, rotating = false;
  const view = () => ({ pitch: v.getPitch(), yaw: v.getYaw(), hfov: v.getHfov() });

  function mount(src, at, first) {
    const el = document.createElement('div');
    el.className = first ? 'pano-layer on' : 'pano-layer'; // layar muat menutupi yang pertama, jadi tidak ada jeda gelap
    root.append(el);
    const nv = pannellum.viewer(el, { type: 'equirectangular', panorama: src, autoLoad: true, showControls: false, keyboardZoom: true, mouseZoom: true, minHfov: 35, maxHfov: 120, friction: .12,
      pitch: at.pitch, yaw: at.yaw, hfov: at.hfov, horizonPitch: level[0], horizonRoll: level[1], crossOrigin: 'anonymous', strings: { loadingLabel: '', noPanoramaError: '', fileAccessError: '', malformedURLError: '', genericWebGLError: '' } });
    const fail = msg => { if (dead) return; if (first) onError(msg); else { nv.destroy(); el.remove(); } };
    nv.on('error', m => fail(m));
    nv.on('load', () => {
      if (dead) return;
      const old = first ? null : v, oldEl = first ? null : layer; // yang pertama tidak boleh menghapus dirinya sendiri
      if (old && !first) { const c = { pitch: old.getPitch(), yaw: old.getYaw(), hfov: old.getHfov() }; nv.lookAt(c.pitch, c.yaw, c.hfov, false); }
      v = nv; layer = el; el.classList.add('on');
      spots.forEach(add); v.getConfig().draggable = !gyro.on;
      setTimeout(() => { old?.destroy(); oldEl?.remove(); }, 900);
      if (first) {
        onLoad();
        if (hd && scene.panorama_sd_url && canHD(8192)) setTimeout(() => dead || mount(url(scene.panorama_url), view(), false), 600); // setelah transisi awal selesai
      }
    });
    if (first) { v = nv; layer = el; }
  }
  function add(s) {
    if (!v.isLoaded?.()) return;
    v.addHotSpot({ id: s.id, pitch: s.pitch, yaw: s.yaw, cssClass: `hs hs-${s.type} ${s.cls || ''}`, createTooltipFunc: el => drawSpot(el, s, () => { if (!picking) s.onClick?.(s); }) });
  }
  const coords = e => { const [pitch, yaw] = v.mouseEventToCoords(e); return { pitch: +pitch.toFixed(2), yaw: +(((yaw + 540) % 360) - 180).toFixed(2) }; };
  // Mode penempatan: hanya klik di tempat yang dihitung, geseran tetap memutar kamera.
  const pd = e => { held = true; if (gyro.on && e.isPrimary && !e.target.closest('.hs')) x0 = e.clientX; down = picking && e.isPrimary ? [e.clientX, e.clientY] : null; };
  const pu = e => { if (down && Math.hypot(e.clientX - down[0], e.clientY - down[1]) < 8 && v?.isLoaded()) onPick?.(coords(e)); down = null; };
  // Putaran sendiri, bukan milik Pannellum: yang itu mati saat digeser dan mengembalikan zoom.
  let held = false, turn = 0, rest = 0;
  // Pannellum mematikan giroskop begitu disentuh, jadi selama mode itu geserannya diurus di sini.
  let x0 = null;
  const gyro = tilt({ yaw: () => v.getYaw(), set: (y, p) => { v.setPitch(p, false); v.setYaw(y, false); }, onChange: b => { if (b) api.rotate(false); if (v?.getConfig) v.getConfig().draggable = !b; root.style.touchAction = b ? 'none' : ''; api.onGyro?.(b); } });
  const pm = e => { if (x0 !== null && e.isPrimary) { gyro.nudge((x0 - e.clientX) * v.getHfov() / root.clientWidth); x0 = e.clientX; } };
  root.addEventListener('pointermove', pm, true);
  const free = () => { held = false; x0 = null; };
  const step = t0 => { turn = requestAnimationFrame(t => { if (!held && t > rest && v?.isLoaded?.()) v.setYaw(v.getYaw() + Math.min(t - t0, 100) * .002 * speed, false); step(t); }); };
  addEventListener('pointerup', free); addEventListener('pointercancel', free);
  root.addEventListener('pointerdown', pd, true); root.addEventListener('pointerup', pu, true);
  let last = '';
  const tick = setInterval(() => { if (!v?.isLoaded?.()) return; const c = view(), k = c.yaw.toFixed(1) + c.pitch.toFixed(1) + c.hfov.toFixed(0); if (k !== last) { last = k; onView?.(c); } }, 120);

  const api = {
    kind: 'local_pannellum', angular: true, view,
    setHotspots(list) {
      spots.forEach((_, id) => v?.removeHotSpot(id)); spots = new Map(list.filter(s => !isFlat(s)).map(s => [s.id, s])); spots.forEach(add);
      flat.set(list.filter(isFlat).map(s => { const el = document.createElement('div'); el.className = `hs hs-${s.type} ${s.cls || ''}`; drawSpot(el, s, () => { if (!picking) s.onClick?.(s); }); return [s, el]; }));
    },
    at: e => v?.isLoaded?.() ? coords(e) : null,
    level(p, r) { level = [p, r]; v?.setHorizonPitch(p); v?.setHorizonRoll(r); },
    pick(b) { picking = b; root.classList.toggle('picking', b); if (b) { api.rotate(false); gyro.stop(); } },
    look: (p, y, h) => { rest = performance.now() + 1000; v?.lookAt(p, y, h ?? v.getHfov(), reduced ? false : 900); },
    zoom: d => v?.setHfov(Math.max(35, Math.min(120, v.getHfov() + d)), 250),
    reset: () => api.look(scene.initial_pitch, scene.initial_yaw, scene.initial_hfov),
    rotate(b) { rotating = b; cancelAnimationFrame(turn); if (b) { gyro.stop(); step(performance.now()); } api.onRotate?.(b); },
    get rotating() { return rotating; },
    gyro: async () => v?.isLoaded?.() ? gyro.toggle() : null,
    resize: () => v?.resize(),
    destroy() { dead = true; clearInterval(tick); cancelAnimationFrame(turn); gyro.stop(); root.removeEventListener('pointermove', pm, true); removeEventListener('pointerup', free); removeEventListener('pointercancel', free); root.removeEventListener('pointerdown', pd, true); root.removeEventListener('pointerup', pu, true); flat.destroy(); try { v?.destroy(); } catch { /* belum selesai dimuat */ } root.replaceChildren(); }
  };
  flat = flatLayer(root, () => v?.isLoaded?.() && view());
  mount(url(scene.panorama_sd_url || scene.panorama_url), startView || { pitch: scene.initial_pitch, yaw: scene.initial_yaw, hfov: scene.initial_hfov }, true);
  return api;
}
