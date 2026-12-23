import * as T from '../../vendor/three.min.js';
import { url } from '../lib/dom.js';
import { toXZ, bearing, groundLine } from './geo.js';

T.ColorManagement.enabled = false; // warna foto dipakai apa adanya
/** Foto 360 yang menjadi ruang: lantai datar sampai kaki bangunan, lalu dinding tegak dan langit. Foto diproyeksikan dari tempat kamera aslinya, jadi lantai dan dinding bergeser wajar saat orang berjalan. */
export function photoZone(scene, line, hover = false) {
  const H = scene.altitude_m, wide = !line, air = wide || hover, [x, z] = toXZ(scene.latitude, scene.longitude), reach = wide ? () => H * 8 : groundLine(line, H), N = 360;
  const P = [], I = [], ring = [];
  for (let i = 0; i < N; i++) {
    const a = (i - 180) * Math.PI / 180, D = reach(i - 180), s = Math.sin(a), c = -Math.cos(a);
    P.push(s * D, -H, c * D, s * D, Math.max(6, D * .9), c * D); ring.push(D);
  }
  // Batas jalan memakai dinding terdekat di sekitar arahnya, supaya orang tidak menyelinap ke celah sempit yang fotonya melar.
  const near = ring.map((_, i) => wide ? H * 1.4 : Math.min(...Array.from({ length: 25 }, (_, k) => ring[(i + k + 348) % N])));
  const down = P.length / 3, up = down + 1, top = Math.max(60, ...ring) * 1.4;
  P.push(0, -H, 0, 0, top, 0);
  for (let i = 0; i < N; i++) { const a = i * 2, b = (i + 1) % N * 2; I.push(down, a, b, a, a + 1, b, b, a + 1, b + 1, a + 1, up, b + 1); }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setIndex(I);
  const mat = new T.ShaderMaterial({
    side: T.DoubleSide, uniforms: { foto: { value: null }, a: { value: 0 } },
    vertexShader: 'varying vec3 d; void main(){ d = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    // Peralihan memakai pola titik, bukan tembus pandang, supaya tidak bergantung pada urutan gambar.
    fragmentShader: `uniform sampler2D foto; uniform float a; varying vec3 d;
      void main(){ if (a < 1. && a <= fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715))))) discard;
        gl_FragColor = vec4(texture2D(foto, vec2(atan(d.x, -d.z) / 6.2831853 + .5, atan(d.y, length(d.xz)) / 3.1415927 + .5)).rgb, 1.); }`
  });
  const mesh = new T.Mesh(g, mat); mesh.position.set(x, H, z); mesh.rotation.y = -scene.heading * Math.PI / 180; mesh.frustumCulled = false; mesh.visible = false;
  let ready = false, dead = false, have = '', job = null;
  async function put(src) {
    const img = new Image(); img.crossOrigin = 'anonymous'; img.src = src; await img.decode(); if (dead || src !== have) return;
    const t = new T.Texture(img); t.minFilter = T.LinearFilter; t.generateMipmaps = false; t.wrapS = T.RepeatWrapping; t.needsUpdate = true;
    mat.uniforms.foto.value?.dispose(); mat.uniforms.foto.value = t;
  }
  const self = {
    scene, mesh, x, z, H, air, hover, floor: hover ? H * .5 : air ? H * .45 : 0, ceil: hover ? H * 1.3 : air ? H * 1.6 : Math.max(5, H * 1.4),
    /** Apakah titik ini sudah menembus dinding foto? Di atas dinding hanya ada langit. */
    hit(px, py, pz) { const [b, r] = bearing(x, z, px, pz), D = ring[((Math.round(b - scene.heading) + 180) % 360 + 360) % 360]; return r > D * .97 && py < H + D * .6; },
    get ready() { return ready; }, get alpha() { return mat.uniforms.a.value; }, set alpha(v) { mat.uniforms.a.value = v; mesh.visible = v > 0; },
    /** Seberapa jauh posisi ini dari tengah foto; 1 berarti di kaki dindingnya. */
    ratio(px, pz) { const [b, r] = bearing(x, z, px, pz); return r / near[((Math.round(b - scene.heading) + 180) % 360 + 360) % 360]; },
    /** Foto ringan untuk area di dekat pemain, HD hanya untuk area yang sedang dijalani supaya memori HP cukup. */
    load(sharp = false) {
      const src = url(sharp || !scene.panorama_sd_url ? scene.panorama_url : scene.panorama_sd_url); if (src === have) return job;
      const old = have; have = src;
      return job = put(src).then(() => { if (!dead && src === have) ready = true; return true; }, e => { console.warn('Foto dunia gagal dimuat', scene.slug, e); if (src === have) have = ready ? old : ''; return false; });
    },
    unload() { if (!have) return; have = ''; job = null; ready = false; self.alpha = 0; mat.uniforms.foto.value?.dispose(); mat.uniforms.foto.value = null; },
    dispose() { dead = true; mat.uniforms.foto.value?.dispose(); g.dispose(); mat.dispose(); }
  };
  return self;
}
