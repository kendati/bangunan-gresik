import * as T from '../../vendor/three3d.min.js';
/** Arah matahari sore: rendah di barat, sedikit ke utara. */
export const SUN = new T.Vector3(-.78, .29, -.5).normalize();
/** Sakelar tahap grafis untuk pemeriksaan (?tahap=0..4) dan bahan bersama semua permukaan. */
export const FX = { foto: { value: 1 }, tembus: { value: 1 }, tembok: { value: null }, hujan: { value: 0 } };
/** Derau halus siap pakai (256 x 256, berulang), jauh lebih ringan daripada dihitung per titik gambar. */
const DERAU = { value: (() => { const n = 256, a = new Uint8Array(n * n); let s = 7; for (let i = 0; i < a.length; i++) { s = s * 16807 % 2147483647; a[i] = s >> 8 & 255; } const t = new T.DataTexture(a, n, n, T.RedFormat); t.wrapS = t.wrapT = T.RepeatWrapping; t.magFilter = t.minFilter = T.LinearFilter; t.needsUpdate = true; return t; })() };
// Titik paling terang di foto langit (kolom .433) diputar tepat ke arah matahari.
const HDRI_PUTAR = (.433 - Math.atan2(SUN.z, SUN.x) / 6.28318).toFixed(5);
const LANGIT = { langit: { value: null }, hdri: { value: 1 }, malam: { value: 0 } };
/** Batas lampu yang dihitung sekaligus pada malam hujan. */
export const LAMPU_MAKS = 20;
/** Foto permukaan tanpa pola berulang: dua petak yang digeser acak dipadukan di sepanjang noda lebar. */
const ACAK = `
  uniform sampler2D derau;
  float an(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return textureLod(derau, (i + f + .5) / 256., 0.).r; }
  vec2 acA, acB; float acK;
  void acakan(vec2 u){ float l = an(u * .31) * 8., i = floor(l); acA = sin(vec2(3., 7.) * i) * 7.; acB = sin(vec2(3., 7.) * (i + 1.)) * 7.; acK = smoothstep(.25, .75, fract(l)); }
  vec4 acak(sampler2D t, vec2 u){ vec2 x = dFdx(u), y = dFdy(u); return mix(textureGrad(t, u + acA, x, y), textureGrad(t, u + acB, x, y), acK); }`;
const ACAK_MAP = `
  #ifdef USE_MAP
    acakan(vMapUv); diffuseColor *= mix(vec4(.32, .31, .3, 1.), acak(map, vMapUv), foto);
  #endif`, ACAK_N = `
  #ifdef USE_NORMALMAP_TANGENTSPACE
    { vec3 mn = acak(normalMap, vNormalMapUv).xyz * 2. - 1.; mn.xy *= normalScale * foto; normal = normalize(tbn * mn); }
  #endif`;
/** Pasang foto tanpa pola berulang pada bahan biasa. */
export function acak(mat) { const old = mat.onBeforeCompile, key = mat.customProgramCacheKey(); mat.onBeforeCompile = (s, r) => { old?.call(mat, s, r); s.uniforms.foto = FX.foto; s.uniforms.derau = DERAU; s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float foto;' + ACAK).replace('#include <map_fragment>', ACAK_MAP).replace('#include <normal_fragment_maps>', ACAK_N); }; mat.customProgramCacheKey = () => key.length + 'acak' + (mat.userData.kode || ''); return mat; }
/** Foto tembok kusam (Menganti) sebagai noda dan butiran cat, dipetakan menurut letaknya di dunia. */
export function plester(mat, k = 1, jendela = false) { // jendela: gorden, kaca, dan lampu tiap petak dinding dibuat berbeda
  mat.onBeforeCompile = s => { Object.assign(s.uniforms, { foto: FX.foto, tembok: FX.tembok, temK: { value: k } }); if (jendela) { s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float petak; varying float vPetak;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvPetak = petak;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vPetak;').replace('#include <map_fragment>', `#include <map_fragment>
        { float a = fract(vPetak * 7.3), g = dot(sampledDiffuseColor.rgb, vec3(.33)), k = smoothstep(.32, .12, g); vec3 gorden = a < .3 ? vec3(1.9, 1.7, 1.35) : a < .5 ? vec3(1.1, 1.35, 1.5) : a < .7 ? vec3(1.6, 1.1, .9) : vec3(.62); diffuseColor.rgb *= mix(vec3(1.), gorden, k * foto); diffuseColor.rgb *= .9 + .2 * fract(vPetak * 13.7); }`).replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n{ float a = fract(vPetak * 23.1); totalEmissiveRadiance *= a < .38 ? .04 : .6 + a * .9; totalEmissiveRadiance *= mix(vec3(1.), vec3(.75, .95, 1.25), step(.86, a)); }'); }
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 pW, pN;').replace('#include <project_vertex>', '#include <project_vertex>\n{ vec4 q = vec4(transformed, 1.); vec3 n = objectNormal;\n#ifdef USE_INSTANCING\nq = instanceMatrix * q; n = mat3(instanceMatrix) * n;\n#endif\npW = (modelMatrix * q).xyz; pN = mat3(modelMatrix) * n; }');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 pW, pN; uniform sampler2D tembok; uniform float foto, temK;').replace('#include <color_fragment>', `#include <color_fragment>
      { vec3 a = abs(pN); vec2 u = a.y > .8 ? pW.xz : a.x > a.z ? pW.zy : pW.xy; vec3 t = texture2D(tembok, u * .17).rgb / .32, w = texture2D(tembok, u.yx * .043 + .37).rgb / .32; t = clamp(t * mix(vec3(1.), w, .5), 0., 1.5); diffuseColor.rgb *= mix(vec3(1.), t, foto * temK * .7); }`); };
  mat.customProgramCacheKey = () => 'plester' + jendela; return mat;
}
/** Bayangan yang tepinya makin lembut bila makin jauh dari bendanya. shadowRadius: kebalikan lebar peta bayangan (meter); negatif berarti versi ringan. */
export function softShadows() {
  const c = T.ShaderChunk, k = 'shadowmap_pars_fragment'; if (c[k].includes('penumbra')) return; const q = c[k].lastIndexOf('float getShadow('), i = c[k].lastIndexOf('#else', q), j = c[k].indexOf('#endif', c[k].indexOf('return mix( 1.0, shadow', q)); if (q < 0 || i < 0 || j < 0) return;
  c[k] = c[k].slice(0, i) + `#else
    float getShadow( sampler2D m, vec2 size, float power, float bias, float radius, vec4 q ) {
      vec3 p = q.xyz / q.w; p.z += bias; if (p.x < 0. || p.x > 1. || p.y < 0. || p.y > 1. || p.z > 1.) return 1.;
      float a = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))) * 6.2832, s = 0.; vec2 edge = min(p.xy, 1. - p.xy);
      if (radius < 0.) { for (int i = 0; i < 4; i++) { vec2 o = vec2(cos(a), sin(a)) * (.5 + .4 * float(i)) / size; a += 1.5708; s += step(p.z, textureLod(m, p.xy + o, 0.).r); } s *= .25; }
      else { float b = 0., n = 0.; for (int i = 0; i < 6; i++) { float f = sqrt((float(i) + .5) / 6.); vec2 o = vec2(cos(a), sin(a)) * f * .85 * radius; a += 2.39996; float z = textureLod(m, p.xy + o, 0.).r; if (z < p.z) { b += z; n += 1.; } }
        if (n < .5) return 1.; float penumbra = clamp((p.z - b / n) * 410. * .024, .05, .7) * radius; if (n > 5.5 && penumbra < .1 * radius) return 1. - power;
        for (int i = 0; i < 10; i++) { float f = sqrt((float(i) + .5) / 10.); s += step(p.z, textureLod(m, p.xy + vec2(cos(a), sin(a)) * f * penumbra, 0.).r); a += 2.39996; } s *= .1; }
      return mix(1., mix(1., s, smoothstep(0., .05, min(edge.x, edge.y))), power);
    }
  ` + c[k].slice(j);
}
const SKY = `
  uniform sampler2D langit; uniform float hdri, malam;
  float hsh(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
  float nse(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(hsh(i), hsh(i + vec2(1,0)), f.x), mix(hsh(i + vec2(0,1)), hsh(i + vec2(1,1)), f.x), f.y); }
  float fbm(vec2 p){ float a = .5, s = 0.; for (int i = 0; i < 5; i++) { s += a * nse(p); p = p * 2.03 + 17.7; a *= .5; } return s; }
  const vec3 SUN = vec3(${SUN.toArray().map(v => v.toFixed(4)).join()});
  /* Langit tanpa awan, dipakai juga sebagai warna kabut supaya ujung jalan menyatu dengan langit. */
  vec3 air(vec3 d){
    if (malam > .5) return mix(vec3(.036, .034, .042), vec3(.010, .014, .025), smoothstep(0., .5, max(d.y, 0.)));
    float h = max(d.y, 0.), s = max(dot(normalize(vec3(d.x, max(d.y, 0.) * .6, d.z)), normalize(vec3(SUN.x, SUN.y * .6, SUN.z))), 0.);
    vec3 c = mix(vec3(.86, .56, .39), vec3(.56, .43, .42), smoothstep(0., .22, h)); c = mix(c, vec3(.27, .30, .41), smoothstep(.14, .85, h));
    return c * .86 + vec3(1., .52, .22) * pow(s, 5.) * .42 + vec3(1., .72, .4) * pow(s, 40.) * .8;
  }
  vec3 sky(vec3 d){
    vec3 c = air(d); if (malam > .5) { vec2 p = d.xz / (max(d.y, 0.) + .2); float n = fbm(p * 1.1 + fbm(p * .6) * 1.4); return c + vec3(.030, .030, .038) * smoothstep(.35, .8, n) * smoothstep(0., .25, d.y); }
    float s = max(dot(d, SUN), 0.);
    if (d.y > .0 && hdri > .5) { vec3 h = textureLod(langit, vec2(atan(d.z, d.x) / 6.28318 + ${HDRI_PUTAR}, asin(min(d.y, 1.)) / 1.5708), 0.).rgb; h *= h * 3.; float l = dot(h, vec3(.3, .5, .2)); h = mix(vec3(l), h, .62) * vec3(1.42, .98, .86); c = mix(c, h * .95 + c * .12, smoothstep(.02, .3, d.y) * .8); }
    if (d.y > .01) { vec2 p = d.xz / (d.y + .16); float n = fbm(p * vec2(.75, 1.9) + fbm(p * .6) * 1.6), k = smoothstep(.42, .78, n) * smoothstep(.01, .16, d.y), lit = smoothstep(.9, .45, fbm(p * vec2(.75, 1.9) + SUN.xz * .22 + fbm(p * .6) * 1.6));
      c = mix(c, mix(vec3(.40, .32, .36), vec3(1.25, .74, .52) + vec3(1., .5, .2) * pow(s, 6.), lit), k * .72); }
    return c + vec3(1., .8, .52) * (pow(s, 900.) * 22. + pow(s, 120.) * 1.2);
  }`;
const QUAD = 'varying vec2 v; void main(){ v = uv; gl_Position = vec4(position.xy, 0., 1.); }';

/** Kubah langit sore dan cahaya sekitarnya. */
export function sky(renderer, langit, gelap = false) {
  LANGIT.malam.value = gelap ? 1 : 0;
  if (langit) LANGIT.langit.value = langit; LANGIT.hdri.value = langit ? 1 : 0;
  const m = new T.ShaderMaterial({ side: T.BackSide, depthWrite: false, uniforms: LANGIT, vertexShader: 'varying vec3 d; void main(){ d = position; gl_Position = (projectionMatrix * vec4(mat3(modelViewMatrix) * position, 1.)).xyww; }', fragmentShader: `varying vec3 d; ${SKY} void main(){ gl_FragColor = vec4(sky(normalize(d)), 1.); }` });
  const dome = new T.Mesh(new T.SphereGeometry(10, 32, 24), m); dome.frustumCulled = false; dome.renderOrder = 50; dome.matrixAutoUpdate = false;
  const s = new T.Scene(), low = new T.Mesh(new T.SphereGeometry(20, 16, 8, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), new T.MeshBasicMaterial({ color: gelap ? new T.Color(.012, .012, .015) : new T.Color(.16, .135, .12), side: T.BackSide })); // tanah gelap di bawah cakrawala
  const envDome = new T.Mesh(new T.SphereGeometry(30, 32, 24), new T.ShaderMaterial({ side: T.BackSide, uniforms: LANGIT, vertexShader: 'varying vec3 d; void main(){ d = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: `varying vec3 d; ${SKY} void main(){ gl_FragColor = vec4(min(sky(normalize(d)), vec3(6.)), 1.); }` }));
  s.add(envDome, low); const p = new T.PMREMGenerator(renderer), env = p.fromScene(s, 0, .1, 100); p.dispose(); low.geometry.dispose(); low.material.dispose(); envDome.geometry.dispose(); envDome.material.dispose();
  // Awan dihitung sekali lalu disimpan sebagai gambar; tiap bingkai tinggal ditempel.
  const jadi = new T.WebGLRenderTarget(2048, 1024, { type: T.HalfFloatType, depthBuffer: false }); jadi.texture.wrapS = T.RepeatWrapping; { const S = new T.Scene(), q = new T.Mesh(new T.PlaneGeometry(2, 2), new T.ShaderMaterial({ uniforms: LANGIT, depthTest: false, toneMapped: false, vertexShader: QUAD, fragmentShader: `varying vec2 v; ${SKY} void main(){ float a = v.x * 6.28318, e = v.y * 1.5708; gl_FragColor = vec4(min(sky(vec3(cos(a) * cos(e), sin(e), sin(a) * cos(e))), vec3(40.)), 1.); }` })); q.frustumCulled = false; S.add(q); renderer.setRenderTarget(jadi); renderer.render(S, new T.PerspectiveCamera()); renderer.setRenderTarget(null); q.geometry.dispose(); q.material.dispose(); }
  m.uniforms = { jadi: { value: jadi.texture } }; m.fragmentShader = 'varying vec3 d; uniform sampler2D jadi; void main(){ vec3 n = normalize(d); gl_FragColor = vec4(textureLod(jadi, vec2(atan(n.z, n.x) / 6.28318, clamp(asin(clamp(n.y, -1., 1.)) / 1.5708, .001, .999)), 0.).rgb, 1.); }'; m.needsUpdate = true;
  return { dome, env: env.texture, dispose() { env.dispose(); jadi.dispose(); dome.geometry.dispose(); m.dispose(); } };
}

/** Pantulan jalan basah: dunia digambar sekali lagi dari bawah tanah. `wet` menambahkan genangan ke sebuah bahan. */
export function mirror() {
  const rt = new T.WebGLRenderTarget(4, 4, { type: T.HalfFloatType, generateMipmaps: true, minFilter: T.LinearMipmapLinearFilter }), cam = new T.PerspectiveCamera(), m = new T.Matrix4(), v = new T.Vector3(), q = new T.Vector3();
  const U = { mirrorMap: { value: rt.texture }, mirrorM: { value: m }, mirrorOn: { value: 1 }, mirrorY: { value: 0 }, wetT: { value: 0 }, hujan: { value: 0 } };
  return {
    U, rt,
    /** y0: tinggi permukaan air di sekitar pemain; pantulan hanya berlaku di sekitar ketinggian itu. */
    draw(renderer, scene, eye, hide, y0 = 0) { U.mirrorY.value = y0;
      cam.fov = eye.fov; cam.aspect = eye.aspect; cam.near = eye.near; cam.far = 150; cam.updateProjectionMatrix();
      cam.position.copy(eye.position); cam.position.y = 2 * y0 - cam.position.y; eye.getWorldDirection(v); q.copy(eye.position).add(v); q.y = 2 * y0 - q.y; cam.up.set(0, 1, 0).applyQuaternion(eye.quaternion); cam.up.y *= -1; cam.lookAt(q); cam.updateMatrixWorld();
      m.set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1).multiply(cam.projectionMatrix).multiply(cam.matrixWorldInverse);
      const was = hide.map(o => o.visible); hide.forEach(o => { o.visible = false; }); const auto = renderer.shadowMap.autoUpdate; renderer.shadowMap.autoUpdate = false;
      renderer.setRenderTarget(rt); renderer.clear(); renderer.render(scene, cam); renderer.setRenderTarget(null); renderer.shadowMap.autoUpdate = auto; hide.forEach((o, i) => { o.visible = was[i]; });
    },
    /** k: seberapa banyak genangan, 0 sampai 1. */
    wet(mat, k = 1, { ulang = false, pudar = 0 } = {}) {
      mat.onBeforeCompile = s => {
        Object.assign(s.uniforms, U, { wetK: { value: k }, foto: FX.foto, derau: DERAU });
        s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 wPos; varying float wRata;').replace('#include <project_vertex>', '#include <project_vertex>\nwPos = (modelMatrix * vec4(transformed, 1.)).xyz; wRata = 1. - smoothstep(.012, .04, length(normal.xz) / max(.2, normal.y));');
        s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
          varying vec3 wPos; varying float wRata; uniform float mirrorY; uniform sampler2D mirrorMap; uniform mat4 mirrorM; uniform float mirrorOn, wetK, wetT, foto, hujan; float gPud, gDamp; ${ACAK}`)
          .replace('#include <map_fragment>', `${ulang ? '#include <map_fragment>' : ACAK_MAP}
          { vec2 p = wPos.xz; ${pudar ? `if (an(p * 7.) * .45 + an(p * 1.9) * .55 < ${pudar.toFixed(2)}) discard;` : ''} float n = an(p * .13) * .55 + an(p * .37 + 9.) * .3 + an(p * 1.3) * .15; gPud = smoothstep(.56 - hujan * .1, .66 - hujan * .08, n) * wetK * foto * wRata; gDamp = smoothstep(.36 - hujan * .3, .56 - hujan * .3, n) * wetK * foto;
            diffuseColor.rgb *= .8 + .4 * an(p * .05 + 3.); diffuseColor.rgb *= mix(1., .5, max(gDamp * .8, gPud)); }`)
          .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, .42, gDamp); roughnessFactor = mix(roughnessFactor, .06, gPud);')
          .replace('#include <normal_fragment_maps>', (ulang ? '#include <normal_fragment_maps>' : ACAK_N) + '\nnormal = normalize(mix(normal, normalize((viewMatrix * vec4(0., 1., 0., 0.)).xyz), gPud * .95 + gDamp * .02));')
          .replace('#include <opaque_fragment>', `
          if (mirrorOn > .5) { vec3 V = normalize(cameraPosition - wPos); float c = max(V.y, 0.), F = .03 + .97 * pow(1. - c, 4.2); vec4 q = mirrorM * vec4(wPos.x, mirrorY, wPos.z, 1.); vec2 r = (an(wPos.xz * 2.6 + wetT) - .5) * vec2(.012, .02);
            float dekat = 1. - smoothstep(.12, .5, abs(wPos.y - mirrorY)); float damp = gDamp * (1. - gPud) * dekat; vec3 a = textureLod(mirrorMap, q.xy / q.w + r * gPud, gPud > .5 ? .6 : 1.4).rgb, b = textureLod(mirrorMap, q.xy / q.w + (an(wPos.xz * 9.) - .5) * .03, 3.4).rgb;
            outgoingLight = mix(outgoingLight, a, clamp(F * 1.25, 0., .92) * gPud * dekat); outgoingLight = mix(outgoingLight, b, F * .55 * damp); }
          #include <opaque_fragment>`);
      };
      mat.customProgramCacheKey = () => 'basah' + ulang + pudar; return mat;
    },
    dispose() { rt.dispose(); }
  };
}

/** Rangkaian efek kamera: kabut searah cahaya, bayangan sudut (AO), cahaya lampu melebar (bloom), blur kecepatan, dan warna film. */
export function film(renderer) {
  const opt = { type: T.HalfFloatType, depthBuffer: false }, dep = new T.DepthTexture(4, 4, T.UnsignedIntType), main = new T.WebGLRenderTarget(4, 4, { type: T.HalfFloatType, samples: 4, depthTexture: dep }), ao = new T.WebGLRenderTarget(4, 4, { ...opt, type: T.UnsignedByteType }), ao2 = ao.clone(), lit = new T.WebGLRenderTarget(4, 4, opt), down = Array.from({ length: 5 }, () => new T.WebGLRenderTarget(4, 4, opt)), up = down.map(() => new T.WebGLRenderTarget(4, 4, opt));
  const S = new T.Scene(), C = new T.PerspectiveCamera(), quad = new T.Mesh(new T.PlaneGeometry(2, 2)); quad.frustumCulled = false; S.add(quad);
  const mk = (fragmentShader, u, more) => new T.ShaderMaterial({ vertexShader: QUAD, fragmentShader: 'varying vec2 v; ' + fragmentShader, uniforms: Object.fromEntries(Object.entries(u).map(([k, value]) => [k, { value }]).concat(Object.entries(more || {}))), depthTest: false, depthWrite: false, toneMapped: false });
  const POS = 'uniform sampler2D dep; uniform mat4 iP; vec3 at(vec2 u){ vec4 p = iP * vec4(u * 2. - 1., texture2D(dep, u).r * 2. - 1., 1.); return p.xyz / p.w; }';
  const M = {
    ao: mk(`${POS} uniform vec2 px; uniform float sc; float r2(vec2 p){ return fract(52.9829189 * fract(dot(p, vec2(.06711056, .00583715)))); }
      void main(){ if (texture2D(dep, v).r >= 1.) { gl_FragColor = vec4(1.); return; } vec3 p = at(v), dx = at(v + vec2(px.x, 0.)) - p, ex = p - at(v - vec2(px.x, 0.)), dy = at(v + vec2(0., px.y)) - p, ey = p - at(v - vec2(0., px.y));
        vec3 n = normalize(cross(abs(dx.z) < abs(ex.z) ? dx : ex, abs(dy.z) < abs(ey.z) ? dy : ey)); float R = .85, a = r2(gl_FragCoord.xy) * 6.283, o = 0.; float rad = min(sc * R / -p.z, .12);
        for (int i = 0; i < 12; i++) { float f = (float(i) + .5) / 12.; vec2 u = v + vec2(cos(a), sin(a) * px.y / px.x) * rad * f; a += 2.39996; vec3 q = at(u) - p; float l = length(q); o += max(0., dot(q / l, n) - .12) * smoothstep(R * 2., R * .3, l); }
        gl_FragColor = vec4(vec3(clamp(1. - o / 12. * 2.3, 0., 1.)), 1.); }`, { dep, iP: new T.Matrix4(), px: new T.Vector2(), sc: 1 }),
    blur: mk(`uniform sampler2D t, dep; uniform vec2 px; void main(){ float d = texture2D(dep, v).r, s = 0., w = 0.; for (int x = -2; x <= 2; x++) for (int y = -2; y <= 2; y++) { vec2 u = v + vec2(x, y) * px; float k = exp(-abs((1.00001 - d) / (1.00001 - texture2D(dep, u).r) - 1.) * 24.); s += texture2D(t, u).r * k; w += k; } gl_FragColor = vec4(vec3(s / max(w, .001)), 1.); }`, { t: null, dep, px: new T.Vector2() }),
    lit: mk(`${POS} uniform sampler2D t, ao; uniform mat4 cam; uniform float aoK, haze, terang, langkah; uniform vec4 lP[${LAMPU_MAKS}], lC[${LAMPU_MAKS}], lD[${LAMPU_MAKS}]; uniform int lN; ${SKY}
      float corong(int i, vec3 u){ return lD[i].w < -1. ? smoothstep(-.35, .5, dot(-u, lD[i].xyz) + (lD[i].w < -1.9 ? 2. : 0.)) : smoothstep(lD[i].w, mix(lD[i].w, 1., .45), dot(-u, lD[i].xyz)); }
      /* Lampu malam: warna asli permukaan ditaksir dari cahaya sekitar yang rata, lalu diterangi lampu terdekat. Aspal basah memantulkannya memanjang. */
      vec3 lampuMalam(vec3 c, vec3 o, vec3 d, float l, bool ada){ vec3 sum = vec3(0.), kilau = vec3(0.), w = o + d * l, n = normalize(cross(dFdx(w), dFdy(w))); if (dot(n, d) > 0.) n = -n; vec3 nd = normalize(mix(n, -d, smoothstep(12., 40., l))); float basah = ada ? smoothstep(.9, .985, n.y) * (.45 + .75 * nse(w.xz * 1.7)) : 0., F = .06 + .94 * pow(1. - max(-d.y, 0.), 5.);
        if (ada) for (int i = 0; i < lN; i++) { vec3 L = lP[i].xyz - w; float r = length(L), R = lP[i].w; L /= r; if (r < R) { float f = r / R; f *= f; f = 1. - f * f; sum += lC[i].rgb * f * f / (r * r + .6) * corong(i, L) * max(dot(nd, L) * .6 + .4, 0.); }
          if (basah > .02 && r < 90.) { float h = max(normalize(L - d).y, 0.), m = max(lC[i].r, .001); kilau += lC[i].rgb / m * lC[i].w * (pow(h, 700.) * 1.7 + pow(h, 90.) * .3) * F * min(1., m) * (lD[i].w < -1.9 ? 1. : smoothstep(-.2, .7, dot(-L, lD[i].xyz))) * (1. - r / 90.); } }
        c += min(c * terang, vec3(.75)) * sum + kilau * basah * 2.6;
        float j = hsh(gl_FragCoord.xy * .013 + 3.7), T = min(l, 42.), D = T / langkah; vec3 u = vec3(0.);
        for (float s = 0.; s < langkah; s++) { float t = (s + j) / langkah; t *= t; vec3 q = o + d * T * t; float berat = 2. * sqrt(t) * T / langkah; for (int i = 0; i < min(lN, 8); i++) { if (lD[i].w < -1.) continue; vec3 L = lP[i].xyz - q; float r = length(L); if (r > lP[i].w) continue; float f = 1. - r / lP[i].w; u += lC[i].rgb * corong(i, L / r) * (lD[i].y < -.9 ? .3 : 1.) * f * f / (r * r + 9.) * berat; } }
        return c + u * .005; }
      void main(){ vec3 c = max(texture2D(t, v).rgb, 0.); float z = texture2D(dep, v).r, solid = 1.; if (z >= 1.) solid = .12; if (z < 1.) { c *= mix(1., texture2D(ao, v).r, aoK); vec3 p = at(v), d = mat3(cam) * p; float l = length(d); d /= l; float y0 = cam[3].y, f = 1. - exp(-pow(l * haze, 1.25) * mix(1., .55, clamp((y0 + d.y * l) / 60., 0., 1.))); vec3 g = air(vec3(d.x, max(d.y, .02), d.z)); if (malam > .5) c = lampuMalam(c, cam[3].xyz, d, l, true); c = mix(c, g * .84, f); } else if (malam > .5) c = lampuMalam(c, cam[3].xyz, normalize(mat3(cam) * at(v)), 60., false);
        gl_FragColor = vec4(min(c, vec3(60.)), solid); }`, { t: main.texture, dep, ao: ao2.texture, iP: M4(), cam: M4(), aoK: 1, haze: .0036, terang: 1, langkah: 6, lP: Array.from({ length: LAMPU_MAKS }, () => new T.Vector4()), lC: Array.from({ length: LAMPU_MAKS }, () => new T.Vector4()), lD: Array.from({ length: LAMPU_MAKS }, () => new T.Vector4()), lN: 0 }, LANGIT),
    down: mk(`uniform sampler2D t; uniform vec2 px; uniform float first; vec3 g(vec2 o){ vec4 q = texture2D(t, v + o * px); vec3 c = q.rgb; if (first > .5) { c *= q.a; float l = max(c.r, max(c.g, c.b)); c *= smoothstep(1.05, 2.6, l) / (1. + l * .06); } return c; }
      void main(){ gl_FragColor = vec4(g(vec2(0.)) * .25 + (g(vec2(1.)) + g(vec2(-1.)) + g(vec2(1., -1.)) + g(vec2(-1., 1.))) * .125 + (g(vec2(2., 0.)) + g(vec2(-2., 0.)) + g(vec2(0., 2.)) + g(vec2(0., -2.))) * .0625, 1.); }`, { t: null, px: new T.Vector2(), first: 0 }),
    up: mk(`uniform sampler2D t, b; uniform vec2 px; void main(){ vec3 c = vec3(0.); for (int x = -1; x <= 1; x++) for (int y = -1; y <= 1; y++) c += texture2D(t, v + vec2(x, y) * px).rgb * (2. - abs(float(x))) * (2. - abs(float(y))) / 16.; gl_FragColor = vec4(c + texture2D(b, v).rgb, 1.); }`, { t: null, b: null, px: new T.Vector2() }),
    out: mk(`${POS} uniform sampler2D t, bl; uniform mat4 cam, old; uniform float mb, bloom, time, asp, boost, warna; uniform vec4 me;
      vec3 aces(vec3 x){ return clamp((x * (2.51 * x + .03)) / (x * (2.43 * x + .59) + .14), 0., 1.); }
      void main(){ vec2 u = v; vec3 c = texture2D(t, u).rgb; float j = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715))));
        if (mb > 0.) { vec4 w = cam * vec4(at(u), 1.), q = old * w; vec2 dv = (u - (q.xy / q.w * .5 + .5)) * mb; float l = length(dv); if (l > .06) dv *= .06 / l;
          vec2 e = (u - me.xy) / me.zw; float keep = smoothstep(.75, 1.35, length(e)); dv *= keep; vec3 s = c; float n = 1.; if (l > .0008) for (int i = 1; i < 9; i++) { vec2 o = u + dv * ((float(i) + j) / 9. - .5); vec2 g = (o - me.xy) / me.zw; float k = smoothstep(.6, 1., length(g)); s += texture2D(t, o).rgb * k; n += k; } c = s / n; }
        c += texture2D(bl, u).rgb * bloom; c *= .8; c = aces(c); vec3 polos = c;
        float l = dot(c, vec3(.2126, .7152, .0722)); c = mix(vec3(l), c, 1.12 + boost * .15); c *= mix(vec3(.86, .98, 1.2), vec3(1.07, 1., .9), smoothstep(.02, .5, l)); c = mix(c, sqrt(max(c, 0.)), .055 * (1. - l) * (1. - l)); c = mix(polos, c, warna);
        vec2 q = (u - .5) * vec2(min(asp, 1.2), 1.); c *= 1. - smoothstep(.32, 1.1, length(q)) * (.5 + boost * .2) * warna; c = pow(max(c, 0.), vec3(1. / 2.2)); c += (fract(sin(dot(gl_FragCoord.xy + time * 61., vec2(12.9898, 78.233))) * 43758.5453) - .5) * .018; gl_FragColor = vec4(c, 1.); }`, { t: lit.texture, dep, bl: up[0].texture, iP: M4(), cam: M4(), old: M4(), mb: 1, bloom: .85, time: 0, asp: 1, boost: 0, warna: 1, me: new T.Vector4(.5, .3, .12, .3) })
  };
  function M4() { return new T.Matrix4(); }
  const run = (m, t) => { quad.material = m; renderer.setRenderTarget(t); renderer.render(S, C); }, old = M4(), now = M4(); let first = true, W = 4, H = 4;
  return {
    M, main, q: { ao: true, blur: true, bloom: true },
    size(w, h, samples) { W = w; H = h; if (main.samples !== samples) { main.samples = samples; main.dispose(); } main.setSize(w, h); lit.setSize(w, h); const a = w >> 1, b = h >> 1; ao.setSize(a, b); ao2.setSize(a, b); down.forEach((r, i) => { const x = Math.max(2, w >> i + 1), y = Math.max(2, h >> i + 1); r.setSize(x, y); up[i].setSize(x, y); }); first = true; },
    render(scene, cam, dt, time) {
      renderer.setRenderTarget(main); renderer.clear(); renderer.render(scene, cam);
      const iP = cam.projectionMatrixInverse; now.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse); if (first) { old.copy(now); first = false; }
      if (this.q.ao) { M.ao.uniforms.iP.value.copy(iP); M.ao.uniforms.px.value.set(1 / W, 1 / H); M.ao.uniforms.sc.value = cam.projectionMatrix.elements[0] / 2; run(M.ao, ao); M.blur.uniforms.t.value = ao.texture; M.blur.uniforms.px.value.set(2 / W, 2 / H); run(M.blur, ao2); }
      const l = M.lit.uniforms; l.iP.value.copy(iP); l.cam.value.copy(cam.matrixWorld); l.aoK.value = this.q.ao ? 1 : 0; run(M.lit, lit);
      let src = lit; if (this.q.bloom) down.forEach((r, i) => { M.down.uniforms.t.value = src.texture; M.down.uniforms.px.value.set(1 / src.width, 1 / src.height); M.down.uniforms.first.value = i ? 0 : 1; run(M.down, r); src = r; });
      if (this.q.bloom) for (let i = down.length - 1; i > 0; i--) { M.up.uniforms.t.value = i === down.length - 1 ? down[i].texture : up[i].texture; M.up.uniforms.b.value = down[i - 1].texture; M.up.uniforms.px.value.set(1 / down[i].width, 1 / down[i].height); run(M.up, up[i - 1]); }
      const o = M.out.uniforms; o.bloom.value = this.q.bloom ? .17 : 0; o.iP.value.copy(iP); o.cam.value.copy(cam.matrixWorld); o.old.value.copy(old); o.mb.value = this.q.blur ? Math.min(2, .5 / 60 / Math.max(dt, .004)) : 0; o.time.value = time % 10; o.asp.value = W / H; run(M.out, null); old.copy(now);
    },
    dispose() { [main, ao, ao2, lit, ...down, ...up, dep].forEach(r => r.dispose()); Object.values(M).forEach(m => m.dispose()); quad.geometry.dispose(); }
  };
}
