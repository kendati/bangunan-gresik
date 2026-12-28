import * as T from '../../vendor/three3d.min.js';
/** Arah matahari sore: rendah di barat, sedikit ke utara. */
export const SUN = new T.Vector3(-.78, .36, -.5).normalize();
const SKY = `
  float hsh(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
  float nse(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(hsh(i), hsh(i + vec2(1,0)), f.x), mix(hsh(i + vec2(0,1)), hsh(i + vec2(1,1)), f.x), f.y); }
  float fbm(vec2 p){ float a = .5, s = 0.; for (int i = 0; i < 5; i++) { s += a * nse(p); p = p * 2.03 + 17.7; a *= .5; } return s; }
  const vec3 SUN = vec3(${SUN.toArray().map(v => v.toFixed(4)).join()});
  /* Langit tanpa awan, dipakai juga sebagai warna kabut supaya ujung jalan menyatu dengan langit. */
  vec3 air(vec3 d){
    float h = max(d.y, 0.), s = max(dot(normalize(vec3(d.x, max(d.y, 0.) * .6, d.z)), normalize(vec3(SUN.x, SUN.y * .6, SUN.z))), 0.);
    vec3 c = mix(vec3(.86, .56, .39), vec3(.56, .43, .42), smoothstep(0., .22, h)); c = mix(c, vec3(.27, .30, .41), smoothstep(.14, .85, h));
    return c * .86 + vec3(1., .52, .22) * pow(s, 5.) * .42 + vec3(1., .72, .4) * pow(s, 40.) * .8;
  }
  vec3 sky(vec3 d){
    vec3 c = air(d); float s = max(dot(d, SUN), 0.);
    if (d.y > .01) { vec2 p = d.xz / (d.y + .16); float n = fbm(p * vec2(.75, 1.9) + fbm(p * .6) * 1.6), k = smoothstep(.42, .78, n) * smoothstep(.01, .16, d.y), lit = smoothstep(.9, .45, fbm(p * vec2(.75, 1.9) + SUN.xz * .22 + fbm(p * .6) * 1.6));
      c = mix(c, mix(vec3(.40, .32, .36), vec3(1.25, .74, .52) + vec3(1., .5, .2) * pow(s, 6.), lit), k * .72); }
    return c + vec3(1., .8, .52) * (pow(s, 900.) * 22. + pow(s, 120.) * 1.2);
  }`;
const QUAD = 'varying vec2 v; void main(){ v = uv; gl_Position = vec4(position.xy, 0., 1.); }';

/** Kubah langit sore dan cahaya sekitarnya. */
export function sky(renderer) {
  const m = new T.ShaderMaterial({ side: T.BackSide, depthWrite: false, vertexShader: 'varying vec3 d; void main(){ d = position; gl_Position = (projectionMatrix * vec4(mat3(modelViewMatrix) * position, 1.)).xyww; }', fragmentShader: `varying vec3 d; ${SKY} void main(){ gl_FragColor = vec4(sky(normalize(d)), 1.); }` });
  const dome = new T.Mesh(new T.SphereGeometry(10, 32, 24), m); dome.frustumCulled = false; dome.renderOrder = 50; dome.matrixAutoUpdate = false;
  const s = new T.Scene(), low = new T.Mesh(new T.SphereGeometry(20, 16, 8, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), new T.MeshBasicMaterial({ color: new T.Color(.16, .135, .12), side: T.BackSide })); // tanah gelap di bawah cakrawala
  const envDome = new T.Mesh(new T.SphereGeometry(30, 32, 24), new T.ShaderMaterial({ side: T.BackSide, vertexShader: 'varying vec3 d; void main(){ d = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: `varying vec3 d; ${SKY} void main(){ gl_FragColor = vec4(min(sky(normalize(d)), vec3(6.)), 1.); }` }));
  s.add(envDome, low); const p = new T.PMREMGenerator(renderer), env = p.fromScene(s, 0, .1, 100); p.dispose(); low.geometry.dispose(); low.material.dispose(); envDome.geometry.dispose(); envDome.material.dispose();
  return { dome, env: env.texture, dispose() { env.dispose(); dome.geometry.dispose(); m.dispose(); } };
}

/** Pantulan jalan basah: dunia digambar sekali lagi dari bawah tanah. `wet` menambahkan genangan ke sebuah bahan. */
export function mirror() {
  const rt = new T.WebGLRenderTarget(4, 4, { type: T.HalfFloatType, generateMipmaps: true, minFilter: T.LinearMipmapLinearFilter }), cam = new T.PerspectiveCamera(), m = new T.Matrix4(), v = new T.Vector3(), q = new T.Vector3();
  const U = { mirrorMap: { value: rt.texture }, mirrorM: { value: m }, mirrorOn: { value: 1 }, wetT: { value: 0 } };
  return {
    U, rt,
    draw(renderer, scene, eye, hide) {
      cam.fov = eye.fov; cam.aspect = eye.aspect; cam.near = eye.near; cam.far = 420; cam.updateProjectionMatrix();
      cam.position.copy(eye.position); cam.position.y *= -1; eye.getWorldDirection(v); q.copy(eye.position).add(v); q.y *= -1; cam.up.set(0, 1, 0).applyQuaternion(eye.quaternion); cam.up.y *= -1; cam.lookAt(q); cam.updateMatrixWorld();
      m.set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1).multiply(cam.projectionMatrix).multiply(cam.matrixWorldInverse);
      const was = hide.map(o => o.visible); hide.forEach(o => { o.visible = false; }); const auto = renderer.shadowMap.autoUpdate; renderer.shadowMap.autoUpdate = false;
      renderer.setRenderTarget(rt); renderer.clear(); renderer.render(scene, cam); renderer.setRenderTarget(null); renderer.shadowMap.autoUpdate = auto; hide.forEach((o, i) => { o.visible = was[i]; });
    },
    /** k: seberapa banyak genangan, 0 sampai 1. */
    wet(mat, k = 1) {
      mat.onBeforeCompile = s => {
        Object.assign(s.uniforms, U, { wetK: { value: k } });
        s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 wPos;').replace('#include <project_vertex>', '#include <project_vertex>\nwPos = (modelMatrix * vec4(transformed, 1.)).xyz;');
        s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
          varying vec3 wPos; uniform sampler2D mirrorMap; uniform mat4 mirrorM; uniform float mirrorOn, wetK, wetT; float gPud, gDamp;
          float wh(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
          float wn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(wh(i), wh(i + vec2(1,0)), f.x), mix(wh(i + vec2(0,1)), wh(i + vec2(1,1)), f.x), f.y); }`)
          .replace('#include <map_fragment>', `#include <map_fragment>
          { vec2 p = wPos.xz; float n = wn(p * .13) * .55 + wn(p * .37 + 9.) * .3 + wn(p * 1.3) * .15; gPud = smoothstep(.56, .66, n) * wetK; gDamp = smoothstep(.36, .56, n) * wetK;
            diffuseColor.rgb *= .8 + .4 * wn(p * .05 + 3.); diffuseColor.rgb *= mix(1., .5, max(gDamp * .8, gPud)); }`)
          .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, .42, gDamp); roughnessFactor = mix(roughnessFactor, .06, gPud);')
          .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nnormal = normalize(mix(normal, normalize((viewMatrix * vec4(0., 1., 0., 0.)).xyz), gPud * .95 + gDamp * .02));')
          .replace('#include <opaque_fragment>', `
          if (mirrorOn > .5) { vec3 V = normalize(cameraPosition - wPos); float c = max(V.y, 0.), F = .03 + .97 * pow(1. - c, 4.2); vec4 q = mirrorM * vec4(wPos.x, 0., wPos.z, 1.); vec2 r = (wn(wPos.xz * 2.6 + wetT) - .5) * vec2(.012, .02);
            float damp = gDamp * (1. - gPud); vec3 a = textureLod(mirrorMap, q.xy / q.w + r * gPud, gPud > .5 ? .6 : 1.4).rgb, b = textureLod(mirrorMap, q.xy / q.w + (wn(wPos.xz * 9.) - .5) * .03, 3.4).rgb;
            outgoingLight = mix(outgoingLight, a, clamp(F * 1.25, 0., .92) * gPud); outgoingLight = mix(outgoingLight, b, F * .55 * damp); }
          #include <opaque_fragment>`);
      };
      mat.customProgramCacheKey = () => 'basah'; return mat;
    },
    dispose() { rt.dispose(); }
  };
}

/** Rangkaian efek kamera: kabut searah cahaya, bayangan sudut (AO), cahaya lampu melebar (bloom), blur kecepatan, dan warna film. */
export function film(renderer) {
  const opt = { type: T.HalfFloatType, depthBuffer: false }, dep = new T.DepthTexture(4, 4, T.UnsignedIntType), main = new T.WebGLRenderTarget(4, 4, { type: T.HalfFloatType, samples: 4, depthTexture: dep }), ao = new T.WebGLRenderTarget(4, 4, { ...opt, type: T.UnsignedByteType }), ao2 = ao.clone(), lit = new T.WebGLRenderTarget(4, 4, opt), down = Array.from({ length: 5 }, () => new T.WebGLRenderTarget(4, 4, opt)), up = down.map(() => new T.WebGLRenderTarget(4, 4, opt));
  const S = new T.Scene(), C = new T.PerspectiveCamera(), quad = new T.Mesh(new T.PlaneGeometry(2, 2)); quad.frustumCulled = false; S.add(quad);
  const mk = (fragmentShader, u) => new T.ShaderMaterial({ vertexShader: QUAD, fragmentShader: 'varying vec2 v; ' + fragmentShader, uniforms: Object.fromEntries(Object.entries(u).map(([k, value]) => [k, { value }])), depthTest: false, depthWrite: false, toneMapped: false });
  const POS = 'uniform sampler2D dep; uniform mat4 iP; vec3 at(vec2 u){ vec4 p = iP * vec4(u * 2. - 1., texture2D(dep, u).r * 2. - 1., 1.); return p.xyz / p.w; }';
  const M = {
    ao: mk(`${POS} uniform vec2 px; uniform float sc; float r2(vec2 p){ return fract(52.9829189 * fract(dot(p, vec2(.06711056, .00583715)))); }
      void main(){ if (texture2D(dep, v).r >= 1.) { gl_FragColor = vec4(1.); return; } vec3 p = at(v), dx = at(v + vec2(px.x, 0.)) - p, ex = p - at(v - vec2(px.x, 0.)), dy = at(v + vec2(0., px.y)) - p, ey = p - at(v - vec2(0., px.y));
        vec3 n = normalize(cross(abs(dx.z) < abs(ex.z) ? dx : ex, abs(dy.z) < abs(ey.z) ? dy : ey)); float R = .85, a = r2(gl_FragCoord.xy) * 6.283, o = 0.; float rad = min(sc * R / -p.z, .12);
        for (int i = 0; i < 12; i++) { float f = (float(i) + .5) / 12.; vec2 u = v + vec2(cos(a), sin(a) * px.y / px.x) * rad * f; a += 2.39996; vec3 q = at(u) - p; float l = length(q); o += max(0., dot(q / l, n) - .12) * smoothstep(R * 2., R * .3, l); }
        gl_FragColor = vec4(vec3(clamp(1. - o / 12. * 2.3, 0., 1.)), 1.); }`, { dep, iP: new T.Matrix4(), px: new T.Vector2(), sc: 1 }),
    blur: mk(`uniform sampler2D t, dep; uniform vec2 px; void main(){ float d = texture2D(dep, v).r, s = 0., w = 0.; for (int x = -2; x <= 2; x++) for (int y = -2; y <= 2; y++) { vec2 u = v + vec2(x, y) * px; float k = exp(-abs((1.00001 - d) / (1.00001 - texture2D(dep, u).r) - 1.) * 24.); s += texture2D(t, u).r * k; w += k; } gl_FragColor = vec4(vec3(s / max(w, .001)), 1.); }`, { t: null, dep, px: new T.Vector2() }),
    lit: mk(`${POS} uniform sampler2D t, ao; uniform mat4 cam; uniform float aoK, haze; ${SKY}
      void main(){ vec3 c = max(texture2D(t, v).rgb, 0.); float z = texture2D(dep, v).r; if (z < 1.) { c *= mix(1., texture2D(ao, v).r, aoK); vec3 p = at(v), d = mat3(cam) * p; float l = length(d); d /= l; float y0 = cam[3].y, f = 1. - exp(-pow(l * haze, 1.25) * mix(1., .55, clamp((y0 + d.y * l) / 60., 0., 1.))); vec3 g = air(vec3(d.x, max(d.y, .02), d.z)); c = mix(c, g * .84, f); }
        gl_FragColor = vec4(min(c, vec3(60.)), 1.); }`, { t: main.texture, dep, ao: ao2.texture, iP: M4(), cam: M4(), aoK: 1, haze: .0036 }),
    down: mk(`uniform sampler2D t; uniform vec2 px; uniform float first; vec3 g(vec2 o){ vec3 c = texture2D(t, v + o * px).rgb; if (first > .5) { float l = max(c.r, max(c.g, c.b)); c *= smoothstep(.95, 2.4, l) / (1. + l * .06); } return c; }
      void main(){ gl_FragColor = vec4(g(vec2(0.)) * .25 + (g(vec2(1.)) + g(vec2(-1.)) + g(vec2(1., -1.)) + g(vec2(-1., 1.))) * .125 + (g(vec2(2., 0.)) + g(vec2(-2., 0.)) + g(vec2(0., 2.)) + g(vec2(0., -2.))) * .0625, 1.); }`, { t: null, px: new T.Vector2(), first: 0 }),
    up: mk(`uniform sampler2D t, b; uniform vec2 px; void main(){ vec3 c = vec3(0.); for (int x = -1; x <= 1; x++) for (int y = -1; y <= 1; y++) c += texture2D(t, v + vec2(x, y) * px).rgb * (2. - abs(float(x))) * (2. - abs(float(y))) / 16.; gl_FragColor = vec4(c + texture2D(b, v).rgb, 1.); }`, { t: null, b: null, px: new T.Vector2() }),
    out: mk(`${POS} uniform sampler2D t, bl; uniform mat4 cam, old; uniform float mb, bloom, time, asp, boost; uniform vec4 me;
      vec3 aces(vec3 x){ return clamp((x * (2.51 * x + .03)) / (x * (2.43 * x + .59) + .14), 0., 1.); }
      void main(){ vec2 u = v; vec3 c = texture2D(t, u).rgb; float j = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715))));
        if (mb > 0.) { vec4 w = cam * vec4(at(u), 1.), q = old * w; vec2 dv = (u - (q.xy / q.w * .5 + .5)) * mb; float l = length(dv); if (l > .06) dv *= .06 / l;
          vec2 e = (u - me.xy) / me.zw; float keep = smoothstep(.75, 1.35, length(e)); dv *= keep; vec3 s = c; float n = 1.; if (l > .0008) for (int i = 1; i < 9; i++) { vec2 o = u + dv * ((float(i) + j) / 9. - .5); vec2 g = (o - me.xy) / me.zw; float k = smoothstep(.6, 1., length(g)); s += texture2D(t, o).rgb * k; n += k; } c = s / n; }
        c += texture2D(bl, u).rgb * bloom; c *= .8; c = aces(c);
        float l = dot(c, vec3(.2126, .7152, .0722)); c = mix(vec3(l), c, 1.1 + boost * .15); c = pow(c, mix(vec3(1.06, 1., .95), vec3(.96, 1., 1.05), l)); c += (1. - l) * (1. - l) * vec3(-.006, .002, .014);
        vec2 q = (u - .5) * vec2(min(asp, 1.2), 1.); c *= 1. - smoothstep(.28, 1.05, length(q)) * (.62 + boost * .2); c = pow(max(c, 0.), vec3(1. / 2.2)); c += (fract(sin(dot(gl_FragCoord.xy + time * 61., vec2(12.9898, 78.233))) * 43758.5453) - .5) * .018; gl_FragColor = vec4(c, 1.); }`, { t: lit.texture, dep, bl: up[0].texture, iP: M4(), cam: M4(), old: M4(), mb: 1, bloom: .85, time: 0, asp: 1, boost: 0, me: new T.Vector4(.5, .3, .12, .3) })
  };
  function M4() { return new T.Matrix4(); }
  const run = (m, t) => { quad.material = m; renderer.setRenderTarget(t); renderer.render(S, C); }, old = M4(), now = M4(); let first = true, W = 4, H = 4;
  return {
    M, main, q: { ao: true, blur: true },
    size(w, h, samples) { W = w; H = h; if (main.samples !== samples) { main.samples = samples; main.dispose(); } main.setSize(w, h); lit.setSize(w, h); const a = w >> 1, b = h >> 1; ao.setSize(a, b); ao2.setSize(a, b); down.forEach((r, i) => { const x = Math.max(2, w >> i + 1), y = Math.max(2, h >> i + 1); r.setSize(x, y); up[i].setSize(x, y); }); first = true; },
    render(scene, cam, dt, time) {
      renderer.setRenderTarget(main); renderer.clear(); renderer.render(scene, cam);
      const iP = cam.projectionMatrixInverse; now.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse); if (first) { old.copy(now); first = false; }
      if (this.q.ao) { M.ao.uniforms.iP.value.copy(iP); M.ao.uniforms.px.value.set(1 / W, 1 / H); M.ao.uniforms.sc.value = cam.projectionMatrix.elements[0] / 2; run(M.ao, ao); M.blur.uniforms.t.value = ao.texture; M.blur.uniforms.px.value.set(2 / W, 2 / H); run(M.blur, ao2); }
      const l = M.lit.uniforms; l.iP.value.copy(iP); l.cam.value.copy(cam.matrixWorld); l.aoK.value = this.q.ao ? 1 : 0; run(M.lit, lit);
      let src = lit; down.forEach((r, i) => { M.down.uniforms.t.value = src.texture; M.down.uniforms.px.value.set(1 / src.width, 1 / src.height); M.down.uniforms.first.value = i ? 0 : 1; run(M.down, r); src = r; });
      for (let i = down.length - 1; i > 0; i--) { M.up.uniforms.t.value = i === down.length - 1 ? down[i].texture : up[i].texture; M.up.uniforms.b.value = down[i - 1].texture; M.up.uniforms.px.value.set(1 / down[i].width, 1 / down[i].height); run(M.up, up[i - 1]); }
      const o = M.out.uniforms; o.bloom.value = .16; o.iP.value.copy(iP); o.cam.value.copy(cam.matrixWorld); o.old.value.copy(old); o.mb.value = this.q.blur ? Math.min(2, .5 / 60 / Math.max(dt, .004)) : 0; o.time.value = time % 10; o.asp.value = W / H; run(M.out, null); old.copy(now);
    },
    dispose() { [main, ao, ao2, lit, ...down, ...up, dep].forEach(r => r.dispose()); Object.values(M).forEach(m => m.dispose()); quad.geometry.dispose(); }
  };
}
