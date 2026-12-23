import { pannellumProvider } from './pannellum-provider.js';
import { kuulaProvider } from './kuula-provider.js';
import { model3dProvider } from './model3d-provider.js';
const P = { local_pannellum: pannellumProvider, kuula: kuulaProvider, model_3d: model3dProvider };
const pct = v => Number.isFinite(v) ? Math.min(200, Math.max(0, v)) : 100;
/** Koreksi warna foto dari `scenes.settings`. */
export const lookFilter = (s = {}) => { const v = [['brightness', s.brightness], ['contrast', s.contrast], ['saturate', s.saturation]].filter(([, x]) => pct(x) !== 100); return v.length ? v.map(([k, x]) => `${k}(${pct(x)}%)`).join(' ') : 'none'; };
export function openScene(root, scene, opts) {
  const v = P[scene.provider](root, scene, opts), color = s => root.style.setProperty('--adj', lookFilter(s));
  color(scene.settings);
  /** Pratinjau koreksi tanpa memuat ulang foto. */
  v.adjust = s => { color(s); v.level?.(s.level_pitch || 0, s.level_roll || 0); };
  return v;
}
