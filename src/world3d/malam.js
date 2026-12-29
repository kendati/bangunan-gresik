import * as T from '../../vendor/three3d.min.js';
import { random } from './tex.js';
import { LAMPU_MAKS } from './gfx.js';
const { hypot, sin, cos } = Math;

/** Malam hujan: rintik bergaris, percikan di tanah, dan daftar lampu terdekat yang menerangi sekitarnya. */
export function malam(scene, { lite = false, G, lampuJalan = [] } = {}) {
  const r = random(41), U = { t: { value: 0 }, mata: { value: new T.Vector3() }, tanah: { value: new T.Vector3() } }, root = new T.Group(), own = []; root.visible = false; scene.add(root);
  const banyak = (n, geo, vertexShader, fragmentShader) => { const g = new T.InstancedBufferGeometry(); g.index = geo.index; g.attributes.position = geo.attributes.position; const s = new Float32Array(n * 4); for (let i = 0; i < s.length; i++) s[i] = r(); g.setAttribute('acak', new T.InstancedBufferAttribute(s, 4)); g.instanceCount = n; const m = new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, uniforms: U, vertexShader: 'attribute vec4 acak; uniform float t; uniform vec3 mata, tanah; varying float k; varying vec2 q; ' + vertexShader, fragmentShader: 'varying float k; varying vec2 q; ' + fragmentShader }), o = new T.Mesh(g, m); o.frustumCulled = false; o.renderOrder = 70; root.add(o); own.push(g, m, geo); return o; };
  // Garis hujan menempati kotak yang ikut bergerak bersama kamera, tetapi letaknya tetap terhadap dunia.
  banyak(lite ? 700 : 2600, new T.PlaneGeometry(1, 1), `void main(){ vec3 kotak = vec3(26., 15., 26.), jatuh = normalize(vec3(.13, -1., .06)); float laju = 9. + acak.w * 3.;
      vec3 p = mod(acak.xyz * kotak + jatuh * laju * t - mata, kotak) - kotak * .5 + mata, v = p - mata, s = normalize(cross(jatuh, v)); float d = length(v); q = position.xy + .5;
      k = smoothstep(.8, 2.5, d) * (1. - smoothstep(9., 13., d)); gl_Position = projectionMatrix * viewMatrix * vec4(p + jatuh * position.y * (.35 + acak.w * .4) + s * position.x * (.004 + d * .0011), 1.); }`,
    'void main(){ float a = k * smoothstep(0., .4, q.y) * smoothstep(1., .8, q.y) * .3; if (a < .003) discard; gl_FragColor = vec4(vec3(.12, .135, .16), a); }');
  // Percikan: lingkaran kecil yang melebar di tanah, berpindah letak pada setiap putaran.
  banyak(lite ? 160 : 620, new T.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), `float h(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
      void main(){ float u = t * (2.2 + acak.z) + acak.w * 9., n = floor(u), f = fract(u); vec2 c = vec2(h(acak.xy + n * .013), h(acak.yx + n * .017)) * 24.; c = mod(c - mata.xz, 24.) - 12. + mata.xz; vec2 e = c - mata.xz; k = (1. - f) * (1. - smoothstep(7., 12., length(e))); q = position.xz * 2.;
      vec3 p = vec3(c.x, tanah.x + dot(tanah.yz, e) + .025, c.y); p.xz += position.xz * (.03 + f * .15); gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.); }`,
    'void main(){ float d = length(q), a = k * smoothstep(.55, .8, d) * smoothstep(1., .85, d) * .55; if (a < .004) discard; gl_FragColor = vec4(vec3(.16, .175, .2), a); }');

  const N = LAMPU_MAKS, pos = Array.from({ length: N }, () => new T.Vector4()), arah = pos.map(() => new T.Vector4()), warna = pos.map(() => new T.Vector4()), daftar = [];
  const tambah = (x, y, z, w, kuat, jarak, kilau, d = null, sudut = -2, dulu = 0) => daftar.push({ x, y, z, w, kuat, jarak, kilau, d, sudut, dulu });
  const DEPAN = [1, .84, .58], REM = [1, .045, .03], JALAN = [1, .62, .28], tiang = lampuJalan.map(l => ({ x: l.x - sin(l.r) * 2.1, z: l.z - cos(l.r) * 2.1 }));
  const kendaraan = (c, dulu = 0) => { if (c.off) return; const fx = sin(c.yaw), fz = -cos(c.yaw), motor = c.len < 2.5, y = G.h(c.x, c.z), L = c.len / 2, mati = c.kosong && !c.mine; if (mati) return; tambah(c.x + fx * L, y + (motor ? .95 : .78), c.z + fz * L, DEPAN, motor ? 95 : 140, 46, 1, [fx * .985, -.1, fz * .985], motor ? .86 : .8, dulu); tambah(c.x - fx * (L + .12), y + .75, c.z - fz * (L + .12), REM, c.brake > .5 || c.rem ? 3.2 : .8, 7, c.brake > .5 ? 1.1 : .55, [-fx, 0, -fz], -1.5, dulu); };
  return {
    root, U: { lP: { value: pos }, lC: { value: warna }, lD: { value: arah }, lN: { value: 0 } }, kendaraan, tambah,
    mulai() { daftar.length = 0; },
    /** Pilih lampu terdekat dari titik di depan kamera, lalu kirim ke efek kamera. */
    pasang(P, fx, fz) {
      for (const l of tiang) if (Math.abs(l.x - P.x) + Math.abs(l.z - P.z) < 110) tambah(l.x, G.h(l.x, l.z) + 7.8, l.z, JALAN, 70, 24, .8, [0, -1, 0], .42);
      const cx = P.x + fx * 14, cz = P.z + fz * 14; for (const l of daftar) l.j = hypot(l.x - cx, l.z - cz) - l.dulu * 99 + (l.w === REM ? 6 : 0) + ((l.x - P.x) * fx + (l.z - P.z) * fz < -9 ? 30 : 0); daftar.sort((a, b) => a.j - b.j);
      const n = Math.min(this.batas || N, daftar.length); for (let i = 0; i < n; i++) { const l = daftar[i], s = l.kuat * (l.dulu ? 1 : Math.min(1, Math.max(0, (75 - l.j) / 15))); pos[i].set(l.x, l.y, l.z, l.jarak); warna[i].set(l.w[0] * s, l.w[1] * s, l.w[2] * s, l.kilau); arah[i].set(...(l.d || [0, 1, 0]), l.sudut); } this.U.lN.value = n;
    },
    step(dt, cam, P) { U.t.value = (U.t.value + dt) % 3600; U.mata.value.copy(cam.position); const h = G.h(cam.position.x, cam.position.z), s = G.slope(cam.position.x, cam.position.z); U.tanah.value.set(h, s[0], s[1]); },
    dispose() { own.forEach(o => o.dispose()); }
  };
}
