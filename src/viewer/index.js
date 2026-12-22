import { pannellumProvider } from './pannellum-provider.js';
import { kuulaProvider } from './kuula-provider.js';
import { model3dProvider } from './model3d-provider.js';
const P = { local_pannellum: pannellumProvider, kuula: kuulaProvider, model_3d: model3dProvider };
export const openScene = (root, scene, opts) => P[scene.provider](root, scene, opts);
