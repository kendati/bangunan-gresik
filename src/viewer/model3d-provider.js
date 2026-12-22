import { url } from '../lib/dom.js';
/** Model GLB/GLTF lewat <model-viewer> (Three.js). Pustaka 1 MB ini baru diunduh saat model dibuka. */
export function model3dProvider(root, scene, { onLoad, onError, onProgress }) {
  const m = document.createElement('model-viewer');
  let dead = false;
  const set = (k, v = '') => m.setAttribute(k, v);
  set('src', url(scene.model_url)); set('alt', scene.title); set('loading', 'eager'); set('camera-controls'); set('touch-action', 'none'); set('shadow-intensity', '1'); set('interaction-prompt', 'none');
  if (scene.thumbnail_url) set('poster', url(scene.thumbnail_url));
  m.addEventListener('load', () => onLoad()); m.addEventListener('error', () => { if (!dead) onError('Model 3D gagal dimuat.'); });
  m.addEventListener('progress', e => onProgress?.(e.detail.totalProgress));
  import('../../vendor/model-viewer.min.js').then(() => { if (!dead) root.append(m); }, () => onError('Penampil model 3D gagal dimuat.'));
  const self = {
    kind: 'model_3d', angular: false, setHotspots() {}, pick() {}, gyro: null, look: null, resize() {}, zoom: d => m.zoom?.(-Math.sign(d) * 2), reset: () => { m.cameraOrbit = 'auto auto auto'; m.fieldOfView = 'auto'; },
    rotate(b) { m.autoRotate = b; self.onRotate?.(b); }, get rotating() { return !!m.autoRotate; }, destroy() { dead = true; root.replaceChildren(); }
  };
  return self;
}
