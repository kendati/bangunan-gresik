import { kuulaProvider } from '../viewer/kuula-provider.js';
import { toXZ, roam, seen } from './geo.js';

const deg = 180 / Math.PI, half = v => Math.tan(v / 2 / deg);
/** Panorama Kuula sebagai area dunia. Gambarnya ada di iframe dan tidak bisa dijadikan tekstur, jadi iframe itu dipasang di belakang kanvas dan kameranya digerakkan lewat Player API: arah dan zoom dihitung dari posisi pengunjung, sehingga yang didekati membesar dan yang ditinggalkan mengecil. */
export function kuulaZone(scene, air, stage) {
  const H = scene.altitude_m, D = air ? H * 8 : /dalam/.test(scene.slug) ? 20 : Math.max(30, H * 5), near = air ? H * 3.2 : D, [x, z] = toXZ(scene.latitude, scene.longitude), area = roam(x, z, () => near);
  let view = null, root = null, job = null, ready = false, alpha = 0, last = '';
  const self = {
    kuula: true, scene, x, z, H, air, hover: false, floor: air ? H * .45 : 0, ceil: air ? H * 1.6 : Math.max(5, H * 1.8),
    hit: (px, py, pz) => area.at(px, pz)[1] > D * .97 && py < H + D * .6,
    ratio: area.ratio, raw: area.raw, follow: area.follow, inside: (px, pz) => area.at(px, pz)[1] / near,
    get ready() { return ready; }, get alpha() { return alpha; }, set alpha(v) { alpha = v; if (root) root.style.visibility = v > 0 ? 'visible' : 'hidden'; },
    load() {
      return job ||= new Promise(done => {
        root = document.createElement('div'); root.className = 'w-kuula'; root.style.visibility = alpha > 0 ? 'visible' : 'hidden'; stage.prepend(root); last = '';
        view = kuulaProvider(root, scene, { onLoad: () => { ready = true; done(true); }, onError: m => { console.warn('Kuula di dunia gagal dimuat', scene.slug, m); if (!ready) { self.unload(); done(false); } } });
      });
    },
    unload() { view?.destroy(); root?.remove(); view = root = job = null; ready = false; alpha = 0; },
    /** Samakan pandangan Kuula dengan kamera dunia. `yaw` dan `pitch` dalam derajat. */
    aim(cam, yaw, pitch) {
      if (!ready) return;
      const s = seen([cam.position.x - x - area.off[0], cam.position.y - H, cam.position.z - z - area.off[1]], yaw, pitch, D, H), v = 2 * Math.atan(half(cam.fov) / s.scale) * deg, w = Math.max(40, Math.min(120, v)), key = [s.yaw, s.pitch, v].map(n => n.toFixed(2)).join();
      if (key === last) return; last = key;
      view.look(s.pitch, s.yaw - scene.heading, 2 * Math.atan(half(w) * stage.clientWidth / stage.clientHeight) * deg);
      root.style.transform = v < w ? `scale(${half(w) / half(v)})` : ''; // Kuula hanya bisa mendekat sampai 40 derajat; sisanya diperbesar di sini
    },
    dispose() { self.unload(); }
  };
  return self;
}
