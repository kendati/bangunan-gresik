import * as T from '../../vendor/three.min.js';
import { missile } from './jet.js';
const MAX = 1400, rnd = (a, b) => a + Math.random() * (b - a), clamp = (v, a, b) => Math.max(a, Math.min(b, v));
/** Rudal, ledakan, dan sasaran latihan. Semuanya terjadi di udara: rudal tidak pernah sampai ke tanah, jadi tempat di foto tidak tampak rusak. `hear(kuat)` dipanggil saat dentumannya sampai ke penerbang. */
export function strike(scene, sound, hear) {
  const pos = new Float32Array(MAX * 3), dat = new Float32Array(MAX * 4), seed = new Float32Array(MAX).map(Math.random), P = Array.from({ length: MAX }, () => ({ life: 0 }));
  const g = new T.BufferGeometry(), attr = (n, a, k) => { const b = new T.BufferAttribute(a, k); b.usage = 35048; g.setAttribute(n, b); return b; }, bufs = [attr('position', pos, 3), attr('d', dat, 4)]; attr('seed', seed, 1);
  // d: besar, umur 0..1, panas, jenis (0 api dan asap, 1 percikan, 2 kilat). Panas di bawah nol berarti asap putih.
  const mat = new T.ShaderMaterial({ transparent: true, premultipliedAlpha: true, depthWrite: false, uniforms: { px: { value: 600 } },
    vertexShader: 'attribute vec4 d; attribute float seed; uniform float px; varying vec4 v; varying float q; void main(){ v = d; q = seed; vec4 m = modelViewMatrix * vec4(position, 1.); gl_Position = projectionMatrix * m; gl_PointSize = d.x <= 0. ? 0. : clamp(d.x * px / max(1., -m.z), 1., 900.); }',
    fragmentShader: `varying vec4 v; varying float q;
      float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + 1.), f.x), f.y); }
      void main(){ if (v.x <= 0.) discard; vec2 p = gl_PointCoord - .5; float r = length(p) * 2., a; if (r > 1.) discard;
        if (v.w > 1.5) { a = pow(1. - r, 2.) * (1. - v.y); gl_FragColor = vec4(vec3(1., .93, .75) * a * 1.6, a * .3); return; }
        if (v.w > .5) { a = (1. - r) * (1. - v.y); gl_FragColor = vec4(mix(vec3(1., .85, .5), vec3(1., .35, .08), v.y) * a * 1.5, 0.); return; }
        float c = cos(q * 6.28 + v.y), s = sin(q * 6.28 + v.y); vec2 u = mat2(c, -s, s, c) * p * 4. + q * 37.; float f = n(u) * .55 + n(u * 2.1) * .3 + n(u * 4.3) * .15;
        a = smoothstep(1., .3, r + (f - .5) * 1.2) * smoothstep(0., .05, v.y) * pow(1. - v.y, .9);
        if (v.z < 0.) { gl_FragColor = vec4(vec3(.72 + f * .25) * a * .55, a * .55); return; }
        float k = clamp(v.z * (1.25 - v.y * 1.9) + (f - .5) * 1.3 * v.z, 0., 1.);
        vec3 fire = mix(vec3(.75, .13, .02), vec3(1., .55, .1), smoothstep(.1, .55, k)); fire = mix(fire, vec3(1., .95, .7), smoothstep(.6, 1., k)); vec3 col = mix(vec3(.07 + f * .2), fire, smoothstep(.02, .3, k)); a *= .9;
        gl_FragColor = vec4(col * a, a * (1. - k * .45)); }` });
  const cloud = new T.Points(g, mat); cloud.frustumCulled = false; cloud.renderOrder = 5; scene.add(cloud);
  let next = 0, turn = 0, H = 60, S = 1, X = 0, Z = 0, on = false, hits = 0, wait = 0;
  const flying = [], waves = [], bits = [];
  const put = (x, y, z, vx, vy, vz, life, s0, s1, heat, drag, fall, kind = 0) => { Object.assign(P[next], { x, y, z, vx, vy, vz, life, max: life, s0, s1, heat, drag, fall, kind }); next = (next + 1) % MAX; };
  const ball = v => { const u = rnd(-1, 1), a = rnd(0, Math.PI * 2), q = Math.sqrt(1 - u * u); return [Math.cos(a) * q * v, u * v, Math.sin(a) * q * v]; };
  const rings = Array.from({ length: 3 }, () => { const m = new T.Mesh(new T.RingGeometry(.955, 1, 64), new T.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, depthWrite: false, side: T.DoubleSide })); m.visible = false; scene.add(m); return m; });
  const targets = Array.from({ length: 4 }, () => {
    const o = new T.Group(), red = new T.MeshLambertMaterial({ color: 0xff5a1f }), white = new T.MeshLambertMaterial({ color: 0xffffff });
    for (let i = 0; i < 8; i++) o.add(new T.Mesh(new T.SphereGeometry(1, 4, 14, i * Math.PI / 4, Math.PI / 4), i % 2 ? white : red));
    const tail = new T.Mesh(new T.CylinderGeometry(.28, .12, .5, 10), red); tail.position.y = -1.15; o.add(tail); o.visible = false; scene.add(o); return { o, wait: 0, t: rnd(0, 9) };
  });
  function place(t, near = false) { const a = rnd(0, Math.PI * 2), r = H * rnd(near ? .8 : .7, 1.9); Object.assign(t, { x: X + Math.sin(a) * r, y: H * rnd(.75, 1.15), z: Z - Math.cos(a) * r, wait: 0 }); t.o.scale.setScalar(2.2 * S); t.o.visible = true; }
  function blast(x, y, z, k, eye) {
    const s = S * k * 1.6; put(x, y, z, 0, 0, 0, .22, 46 * s, 30 * s, 1, 0, 0, 2); put(x, y, z, 0, 0, 0, .7, 26 * s, 12 * s, 1, 0, 0, 2);
    for (let i = 0; i < 46; i++) { const v = ball(rnd(3, 17) * s); put(x, y, z, v[0], v[1] + 2 * s, v[2], rnd(1.4, 3.6), rnd(3, 5) * s, rnd(9, 15) * s, rnd(.35, .8), 2.4, -1.1 * s); }
    for (let i = 0; i < 60; i++) { const v = ball(rnd(2, 15) * s); put(x, y, z, v[0], v[1] + 2 * s, v[2], rnd(.6, 1.5), rnd(3, 5) * s, rnd(7, 11) * s, rnd(1, 1.4), 2.8, -1.5 * s); }
    for (let i = 0; i < 130; i++) { const v = ball(rnd(14, 46) * s); put(x, y, z, ...v, rnd(.5, 1.7), rnd(.3, .7) * s, .1, 1, 1.1, 9.8, 1); }
    for (let i = 0; i < 9; i++) { const v = ball(rnd(16, 30) * s); bits.push({ x, y, z, vx: v[0], vy: v[1] + 6 * s, vz: v[2], t: rnd(.7, 1.4), s }); }
    const m = rings[turn = (turn + 1) % 3]; m.position.set(x, y, z); m.userData = { t: 0, s }; m.visible = true;
    const d = Math.hypot(x - eye.x, y - eye.y, z - eye.z); waves.push({ t: Math.min(1.2, d / 343), k: clamp(k * 90 * S / (d + 30), .18, 1.3) });
  }
  return {
    /** Uap tipis dari ujung sayap saat menikung tajam. */
    vapor(x, y, z, a) { put(x, y, z, 0, 0, 0, .35 + a * .5, .14, .5, -1, 0, 0); },
    set px(v) { mat.uniforms.px.value = v; }, get hits() { return hits; }, blast,
    /** Siapkan sasaran di sekitar foto udara setinggi `h`; null menyembunyikannya. */
    field(z) { on = !!z; if (!z) { targets.forEach(t => { t.o.visible = false; }); return; } ({ x: X, z: Z, H } = z); S = clamp(H / 55, .7, 2.4); hits = 0; targets.forEach(t => place(t, true)); },
    /** Sasaran yang paling dekat dengan arah bidik `d`, paling jauh 22 derajat. */
    lock(o, d) { let best = null, c = .927; if (on) targets.forEach(t => { if (!t.o.visible) return; const x = t.x - o.x, y = t.y - o.y, z = t.z - o.z, k = (x * d.x + y * d.y + z * d.z) / Math.hypot(x, y, z); if (k > c) { c = k; best = t; } }); return best; },
    /** Lepaskan rudal dari `o`; `v` laju pesawat, `f` arah hidungnya, `d` arah bidik. */
    fire(o, v, f, d, target) {
      const m = missile(); m.scale.setScalar(1.5); m.rotation.order = 'YXZ'; scene.add(m); sound.play('missile');
      flying.push({ m, x: o.x, y: o.y, z: o.z, d: { ...f }, v, top: v * 1.6 + 70 * S, t: 0, trail: 0, target, ax: o.x + d.x * 900, ay: o.y + d.y * 900, az: o.z + d.z * 900 });
    },
    step(dt, eye, cam) {
      for (let i = flying.length - 1; i >= 0; i--) {
        const r = flying[i]; r.t += dt; if (r.target && !r.target.o.visible) r.target = null;
        const burn = r.t > .22, g = r.target || { x: r.ax, y: r.ay, z: r.az }; let x = g.x - r.x, y = g.y - r.y, z = g.z - r.z; const far = Math.hypot(x, y, z) || 1; x /= far; y /= far; z /= far;
        if (r.y < H * .45 && !r.target) y = Math.max(y, .12);
        if (burn) { const k = Math.min(1, dt * (r.target ? 2.5 + r.t * 2.5 : 3)); r.d.x += (x - r.d.x) * k; r.d.y += (y - r.d.y) * k; r.d.z += (z - r.d.z) * k; const l = Math.hypot(r.d.x, r.d.y, r.d.z) || 1; r.d.x /= l; r.d.y /= l; r.d.z /= l; r.v += (r.top - r.v) * Math.min(1, dt * 2.2); }
        const go = r.v * dt; r.x += r.d.x * go; r.y += r.d.y * go - (burn ? 0 : 5 * dt); r.z += r.d.z * go; r.y = Math.max(H * .22, r.y); r.m.position.set(r.x, r.y, r.z); r.m.rotation.set(Math.asin(clamp(r.d.y, -1, 1)), Math.atan2(-r.d.x, -r.d.z), 0);
        if (burn) { for (r.trail += go; r.trail > 0; r.trail -= 1.5 * S) put(r.x - r.d.x * (2 + r.trail), r.y - r.d.y * (2 + r.trail), r.z - r.d.z * (2 + r.trail), rnd(-.5, .5), rnd(-.3, .5), rnd(-.5, .5), rnd(1.2, 2.2), .8 * S, 3.4 * S, -1, .5, 0); put(r.x - r.d.x * 2, r.y - r.d.y * 2, r.z - r.d.z * 2, 0, 0, 0, .05, 3.2 * S, 2 * S, 1, 0, 0, 2); }
        const hit = r.target && far < Math.max(4 * S, go * 1.2);
        if (!hit && r.t < (r.target ? 7 : 1.8)) continue;
        if (hit) { hits++; r.target.o.visible = false; r.target.wait = 3; blast(r.target.x, r.target.y, r.target.z, 1.15, eye); } else blast(r.x, r.y, r.z, .9, eye);
        scene.remove(r.m); flying.splice(i, 1);
      }
      for (let i = bits.length - 1; i >= 0; i--) { const b = bits[i]; b.t -= dt; b.vy -= 9.8 * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt; put(b.x, b.y, b.z, 0, .4, 0, rnd(.7, 1.3), .7 * b.s, 2.2 * b.s, .7, .5, 0); if (b.t <= 0) bits.splice(i, 1); }
      for (let i = waves.length - 1; i >= 0; i--) { const w = waves[i]; if ((w.t -= dt) > 0) continue; sound.play('blast', w.k); hear(w.k); waves.splice(i, 1); }
      if (on) targets.forEach(t => { if (!t.o.visible) { if ((t.wait -= dt) <= 0) place(t); return; } t.t += dt; if (Math.hypot(t.x - eye.x, t.y - eye.y, t.z - eye.z) < 4.5 * S) { t.o.visible = false; t.wait = 3; blast(t.x, t.y, t.z, .8, eye); return; } t.o.position.set(t.x, t.y + Math.sin(t.t) * S, t.z); t.o.rotation.y = t.t * .4; });
      rings.forEach(m => { if (!m.visible) return; const u = m.userData; u.t += dt; const k = u.t / .5; if (k >= 1) { m.visible = false; return; } m.quaternion.copy(cam.quaternion); m.scale.setScalar(u.s * (3 + 34 * Math.sqrt(k))); m.material.opacity = .35 * (1 - k) ** 2; });
      P.forEach((q, i) => { const k = i * 4; if (q.life <= 0) { dat[k] = 0; return; } q.life -= dt; const f = Math.max(0, 1 - q.drag * dt), a = 1 - Math.max(0, q.life) / q.max; q.vx *= f; q.vy = q.vy * f - q.fall * dt; q.vz *= f; q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt; pos[i * 3] = q.x; pos[i * 3 + 1] = q.y; pos[i * 3 + 2] = q.z; dat[k] = q.life > 0 ? q.s0 + (q.s1 - q.s0) * Math.sqrt(a) : 0; dat[k + 1] = a; dat[k + 2] = q.heat; dat[k + 3] = q.kind; });
      bufs.forEach(b => { b.needsUpdate = true; });
    }
  };
}
