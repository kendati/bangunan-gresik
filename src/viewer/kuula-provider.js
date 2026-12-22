import { kuulaEmbed } from '../services/kuula.js';
let api;
const loadApi = () => api ||= new Promise((res, rej) => { const s = document.createElement('script'); s.src = 'https://static.kuula.io/api.js'; s.onload = () => res(window.KuulaPlayerAPI); s.onerror = rej; document.head.append(s); });

/** Kuula berjalan di iframe: titik klik di dalamnya tidak bisa dibaca, jadi komentar per titik tidak tersedia. */
export function kuulaProvider(root, scene, { onLoad, onError, onPost, onKuulaHotspot }) {
  const f = document.createElement('iframe');
  let K, frame = null, dead = false;
  f.title = scene.title; f.allow = 'fullscreen; gyroscope; accelerometer; xr-spatial-tracking'; f.className = 'kuula-frame'; f.referrerPolicy = 'strict-origin-when-cross-origin';
  const slow = setTimeout(() => { if (!dead) onError('Kuula belum merespons. Pastikan panorama masih ada dan boleh dibagikan.'); }, 20000);
  const mine = fn => e => { if (e.frame === frame) fn(e.data); };
  const ev = { frameloaded: e => { if (e.element === f) { frame = e.frame; K.setAutoRotate(frame, 0); } }, postloaded: mine(d => onPost?.(d)), hotspot: mine(d => onKuulaHotspot?.(d)) };
  f.onload = () => { clearTimeout(slow); onLoad(); };
  loadApi().then(k => { K = k; if (!dead) Object.entries(ev).forEach(([n, h]) => K.addEventListener(n, h)); }, () => console.warn('Kuula Player API tidak dimuat; embed tetap tampil.'))
    .finally(() => { if (!dead) { try { f.src = kuulaEmbed(scene.kuula_url); root.append(f); } catch (e) { clearTimeout(slow); onError(e.message); } } });
  let spin = false;
  const self = {
    kind: 'kuula', angular: false, setHotspots() {}, pick() {}, zoom: null, reset: null, gyro: null, look: null, resize() {},
    rotate(b) { if (frame) { spin = b; K.setAutoRotate(frame, b ? .5 : 0); self.onRotate?.(b); } }, get rotating() { return spin; },
    destroy() { dead = true; clearTimeout(slow); if (K) Object.entries(ev).forEach(([n, h]) => K.removeEventListener(n, h)); root.replaceChildren(); }
  };
  return self;
}
