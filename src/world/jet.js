import * as T from '../../vendor/three.min.js';
const LEN = 15.6, WIDE = 11, TALL = 5.5, S2 = { side: T.DoubleSide }, M = (c, o) => new T.MeshLambertMaterial({ color: c, ...o });

// ------------------------------------------------------------ cahaya
/** Cahaya dan pantulan diambil dari foto 360 yang sedang diterbangi, supaya pesawat menyatu dengan tempatnya. */
export const sky = { env: { value: null }, rot: { value: 0 }, sun: { value: new T.Vector3(.5, .8, .3) }, power: { value: 1 }, top: { value: null }, sideMap: { value: null }, heat: { value: 0 } };
function canvas(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d', { willReadFrequently: w < 100 })]; }
const paint = c => { const t = new T.Texture(c); t.wrapS = T.RepeatWrapping; t.anisotropy = 8; t.needsUpdate = true; return t; };
export function light(img, heading = 0) {
  const [c, x] = canvas(512, 256);
  if (img) x.drawImage(img, 0, 0, 512, 256); else { const g = x.createLinearGradient(0, 0, 0, 256); [[0, '#7fa6cf'], [.42, '#c9d8e4'], [.5, '#dfe4e4'], [.52, '#8d9284'], [1, '#5d6353']].forEach(s => g.addColorStop(...s)); x.fillStyle = g; x.fillRect(0, 0, 512, 256); }
  sky.env.value?.dispose(); sky.env.value = paint(c); sky.rot.value = heading * Math.PI / 180; sky.sun.value.set(.5, .8, .3).normalize(); sky.power.value = 1;
  try { // letak matahari: bagian langit yang paling terang
    const [s, y] = canvas(64, 32); y.drawImage(c, 0, 0, 64, 32); const d = y.getImageData(0, 0, 64, 14).data; let best = 0, at = 0, sum = 0;
    for (let i = 0; i < 64 * 14; i++) { const l = (d[i * 4] * .3 + d[i * 4 + 1] * .59 + d[i * 4 + 2] * .11) / 255; sum += l; if (l > best) { best = l; at = i; } }
    const mean = sum / 896, a = ((at % 64 + .5) / 64 - .5) * Math.PI * 2 + sky.rot.value, e = Math.max(.45, (.5 - (Math.floor(at / 64) + .5) / 32) * Math.PI); if (img) { sky.sun.value.set(Math.sin(a) * Math.cos(e), Math.sin(e), -Math.cos(a) * Math.cos(e)); if (mean < .25) sky.sun.value.set(.35, .8, .45).normalize(); sky.power.value = mean < .25 ? .16 : Math.min(1.5, .35 + (best - mean) * 2.6); }
  } catch { /* cahaya bawaan dipakai */ }
}
/** Bahan pesawat. `kasar` 0 mengilap sampai 1 kusam; `peta` memakai lukisan panel; `ao` meredupkan pangkal sayap. */
function skin(color, kasar, { logam = 0, peta = 0, ao = 0, kaca = 0, nosel = 0 } = {}) {
  const f = v => v.toFixed(3), c = [16, 8, 0].map(s => f((color >> s & 255) / 255));
  return new T.ShaderMaterial({ side: T.DoubleSide, transparent: !!kaca, premultipliedAlpha: !!kaca, depthWrite: !kaca, uniforms: sky,
    vertexShader: 'varying vec3 p, n, w; void main(){ p = position; n = mat3(modelMatrix) * normal; vec4 q = modelMatrix * vec4(position, 1.); w = q.xyz; gl_Position = projectionMatrix * viewMatrix * q; }',
    fragmentShader: `uniform sampler2D env, top, sideMap; uniform float rot, power, heat; uniform vec3 sun; varying vec3 p, n, w;
      vec3 at(vec3 d, float l){ vec3 c = textureLod(env, vec2((atan(d.x, -d.z) - rot) / 6.2831853 + .5, asin(clamp(d.y, -1., 1.)) / 3.1415927 + .5), l).rgb; c *= c; return c * (1. + 1.6 * pow(dot(c, vec3(.33)), 2.)); }
      void main(){
        vec3 N = normalize(n), V = normalize(cameraPosition - w), base = vec3(${c}), O = normalize(cross(dFdx(p), dFdy(p))); if (dot(N, V) < 0.) N = -N; base *= base; float r = ${f(kasar)}, shade = 1.;
        ${peta ? `float zz = p.x > 0. && abs(p.z - 5.05) < .56 && p.y > 1.55 && p.y < 2.2 ? 10.1 - p.z : p.z; vec3 m = abs(O.y) > .5 ? texture2D(top, vec2(p.z / ${f(LEN)} + .5, p.x / ${f(WIDE)} + .5)).rgb : texture2D(sideMap, vec2(zz / ${f(LEN)} + .5, (p.y + 1.5) / ${f(TALL)})).rgb; m *= 1.32; base *= m * m; r = clamp(r + (.75 - m.g) * .35, .2, .95);` : ''}
        ${ao ? 'shade *= mix(.5, 1., smoothstep(.95, 2.1, abs(p.x)));' : ''}
        ${nosel ? 'float z = clamp((p.z - 6.3) / 1.35, 0., 1.); base = mix(base, mix(vec3(.12, .095, .08), vec3(.06, .065, .08), z), .8); base *= .75 + .25 * sin(atan(p.y - .04, abs(p.x) - .56) * 24.);' : ''}
        float nv = max(.02, dot(N, V)), nl = max(0., dot(N, sun)); vec3 F0 = mix(vec3(.04), base, ${f(logam)}), F = F0 + (max(vec3(1. - r), F0) - F0) * pow(1. - nv, 5.), H = normalize(sun + V);
        vec3 dif = at(N, 5.5) * .5 + at(normalize(N + vec3(0., .8, 0.)), 6.) * .3 + at(normalize(N + vec3(.6, 0., .6)), 6.) * .1 + at(normalize(N - vec3(.6, 0., .6)), 6.) * .1 + vec3(.03, .034, .042);
        vec3 ref = at(reflect(-V, N), r * 7.); float a = r * r, h = max(0., dot(N, H)), k = h * h * (a * a - 1.) + 1., g = a * a / (3.1416 * k * k) * .25 / max(.15, nv);
        vec3 warm = vec3(1., .95, .86) * power * nl, col = dif * base * ${f(1 - logam)} * shade + ref * F * mix(.6, 1., shade) + warm * (base * ${f(1 - logam)} * .75 * shade + F * min(g, 6.) * .8);
        ${nosel ? 'col += vec3(1., .3, .06) * heat * heat * .16 * (1. - z);' : ''}
        col = sqrt(col / (1. + col * .18));
        ${kaca ? 'float o = clamp(.34 + F.g * 1.6 + min(g, 3.) * power * nl * .2, 0., 1.); gl_FragColor = vec4(col * vec3(1., .96, .86) * mix(.55, 1., o), o);' : 'gl_FragColor = vec4(col, 1.);'} }` });
}

// ------------------------------------------------------------ lukisan panel
let painted = false;
function panels() {
  if (painted) return; painted = true; let s = 7; const R = () => (s = s * 16807 % 2147483647) / 2147483647, K = 2048 / LEN;
  const work = (h, y0, draw) => {
    const [c, x] = canvas(2048, Math.round(h * K)), X = z => (z + LEN / 2) * K, Y = v => c.height - (v + y0) * K; x.fillStyle = '#c1c1c1'; x.fillRect(0, 0, c.width, c.height);
    for (let i = 0; i < 900; i++) { x.fillStyle = `rgba(${R() < .5 ? '60,58,54' : '235,238,240'},${R() * .035})`; const a = 20 + R() * 150; x.beginPath(); x.ellipse(R() * 2048, R() * c.height, a * 1.8, a * .5, 0, 0, 7); x.fill(); }
    const line = (pts, w = 1.5, dark = .5) => { for (const [o, col] of [[1.4, `rgba(255,255,255,${dark * .35})`], [0, `rgba(20,22,26,${dark})`]]) { x.strokeStyle = col; x.lineWidth = w; x.beginPath(); pts.forEach(([z, v], i) => x[i ? 'lineTo' : 'moveTo'](X(z) + o, Y(v) + o)); x.stroke(); } };
    const rivets = (a, b) => { const n = Math.hypot(b[0] - a[0], b[1] - a[1]) / .07; x.fillStyle = 'rgba(30,32,36,.3)'; for (let i = 0; i < n; i++) x.fillRect(X(a[0] + (b[0] - a[0]) * i / n), Y(a[1] + (b[1] - a[1]) * i / n) + 4, 1.4, 1.4); };
    const seam = (a, b, w, d) => { line([a, b], w, d); rivets(a, b); };
    const hatch = (z, v, w, t) => { x.strokeStyle = 'rgba(20,22,26,.42)'; x.lineWidth = 1.3; x.beginPath(); x.roundRect(X(z), Y(v), w * K, t * K, 5); x.stroke(); if (R() < .4) { x.fillStyle = `rgba(${R() < .5 ? 0 : 255},${R() < .5 ? 0 : 255},255,.03)`; x.fill(); } };
    const stain = (z, v, l, t, a = .2) => { const g = x.createLinearGradient(X(z), 0, X(z + l), 0); g.addColorStop(0, `rgba(35,30,26,${a})`); g.addColorStop(1, 'rgba(35,30,26,0)'); x.fillStyle = g; x.fillRect(X(z), Y(v), l * K, t * K); };
    draw({ seam, line, hatch, stain, x, X, Y }); return paint(c);
  };
  sky.top.value = work(WIDE, WIDE / 2, ({ seam, hatch, stain, x, X, Y }) => {
    [-5.9, -5.1, -1.5, -.5, .6, 1.7, 2.7, 3.8, 4.9, 5.8].forEach(z => seam([z, -1.05], [z, 1.05])); [-.42, .42, -.8, .8].forEach(v => seam([-3, v], [6.3, v], 1.2, .38));
    for (const q of [-1, 1]) {
      for (const f of [.16, .34, .52, .68]) seam([-1.9 + 6.25 * f, q * 1.05], [3.5 + .8 * f, q * 4.95], 1.4, .42); [1.75, 2.55, 3.35, 4.2].forEach(v => seam([-1.9 + (v - 1) * 1.345 + .25, q * v], [4.35, q * v], 1.4, .42));
      x.strokeStyle = 'rgba(70,74,80,.35)'; x.lineWidth = 13; x.beginPath(); x.moveTo(X(-1.75), Y(q)); x.lineTo(X(3.62), Y(q * 5)); x.stroke(); // tepi depan sayap
      for (let i = 0; i < 15; i++) { const v = 1.2 + R() * 3.4; hatch(Math.min(3.9, -1.2 + (v - 1) * 1.4 + R() * 2.6), q * v, .12 + R() * .3, .1 + R() * .16); stain(4.3 - R() * 3 * (1 - v / 5), q * v, .7 + R() * 1.6, .02 + R() * .06, .1 + R() * .16); }
      for (let i = 0; i < 9; i++) hatch(-1.4 + R() * 7, q * (.1 + R() * .7), .15 + R() * .35, .1 + R() * .12);
      stain(-.4, q * .95, 5, .16, .22); stain(5.2, q * .6, 1.4, .5, .35);
    }
  });
  sky.sideMap.value = work(TALL, 1.5, ({ seam, hatch, stain, x, X, Y }) => {
    [-6.5, -5.75, -5, -4, -3, -2, -.9, .3, 1.5, 2.7, 3.9, 5, 5.9].forEach(z => seam([z, -.95], [z, .85])); [-.45, .05, .42].forEach(v => seam([-5.6, v], [6.2, v], 1.2, .4));
    for (let i = 0; i < 34; i++) hatch(-5.5 + R() * 11, -.7 + R() * 1.4, .12 + R() * .4, .08 + R() * .16); for (let i = 0; i < 26; i++) stain(-5 + R() * 10, -.7 + R() * 1.4, .5 + R() * 1.4, .02 + R() * .05, .1 + R() * .15);
    seam([3.75, 1.5], [6.35, 1.5]); seam([4.55, 2.2], [6.45, 2.2]); seam([5.72, .8], [6.15, 3.1], 2, .6); for (let i = 0; i < 5; i++) hatch(4.6 + R() * .9, 1.2 + R() * 1.2, .2 + R() * .2, .14);
    x.fillStyle = 'rgba(40,46,54,.62)'; x.font = `700 ${.42 * K}px Arial, sans-serif`; x.textAlign = 'center'; x.save(); x.translate(X(5.05), Y(1.72)); x.fillText('360', 0, 0); x.restore();
  });
}

// ------------------------------------------------------------ bentuk
const geo = (P, I) => { const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals(); return g; };
/** Badan dari potongan melintang [z, setengah lebar, setengah tinggi, tengah y, kekotakan], dihaluskan dengan kurva di antara potongannya. */
function loft(rows, mat, { n = 40, x0 = 0, fine = 6 } = {}) {
  const P = [], I = [], full = rows.map(r => [...r, 2].slice(0, 5)), all = [];
  for (let i = 0; i < full.length - 1; i++) for (let j = 0; j < fine; j++) { const t = j / fine, a = full[Math.max(0, i - 1)], b = full[i], c = full[i + 1], d = full[Math.min(full.length - 1, i + 2)]; all.push(b.map((_, k) => { const v = .5 * (2 * b[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t * t + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t ** 3); return k === 1 || k === 2 ? Math.max(.004, v) : k === 0 ? b[0] + (c[0] - b[0]) * t : v; })); }
  all.push(full.at(-1));
  all.forEach(([z, w, h, y, k]) => { for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2, c = Math.cos(a), s = Math.sin(a); P.push(x0 + Math.sign(c) * Math.abs(c) ** (2 / k) * w, y + Math.sign(s) * Math.abs(s) ** (2 / k) * h, z); } });
  for (let r = 0; r < all.length - 1; r++) for (let i = 0; i < n; i++) { const a = r * n + i, b = r * n + (i + 1) % n; I.push(a, b, a + n, b, b + n, a + n); }
  return new T.Mesh(geo(P, I), mat);
}
/** Sayap dengan penampang aerofoil. Tiap potongan: [x, y, z depan, z belakang, tebal]; c0 sampai c1 bagian lebarnya. Sirip tegak menebal ke samping. */
function foil(secs, mat, { c0 = 0, c1 = 1, tegak = false, n = 12 } = {}) {
  const P = [], I = [], h = c => Math.max(0, 2.97 * Math.sqrt(c) - 1.26 * c - 3.516 * c * c + 2.843 * c ** 3 - 1.036 * c ** 4), cs = Array.from({ length: n + 1 }, (_, i) => c0 + (c1 - c0) * (1 - Math.cos(i / n * Math.PI / 2))), loop = [...cs.slice().reverse().map(c => [c, 1]), ...cs.map(c => [c, -1])], m = loop.length;
  secs.forEach(([x, y, a, b, t]) => loop.forEach(([c, s]) => { const v = h(c) * t / 2 * s, z = a + (b - a) * c; P.push(...(tegak ? [x + v, y, z] : [x, y + v, z])); }));
  for (let r = 0; r < secs.length - 1; r++) for (let i = 0; i < m - 1; i++) { const a = r * m + i; I.push(a, a + 1, a + m, a + 1, a + m + 1, a + m); }
  const e = (secs.length - 1) * m; for (let i = 0; i < n; i++) I.push(e + i, e + i + 1, e + m - 1 - i, e + i + 1, e + m - 2 - i, e + m - 1 - i); // tutup ujung
  return new T.Mesh(geo(P, I), mat);
}
let parts;
const stuff = () => parts ||= { grey: skin(0x7f898f, .46, { peta: 1 }), wing: skin(0x838d93, .46, { peta: 1, ao: 1 }), radome: skin(0x4a5156, .55), dark: skin(0x2c3135, .6), black: skin(0x030303, .99), metal: skin(0x8a8078, .34, { logam: .85, nosel: 1 }), steel: skin(0xa7abae, .3, { logam: .8 }), glass: skin(0x10161a, .06, { kaca: 1 }), white: skin(0xcfd3d2, .38), band: skin(0x9a7b1e, .5), suit: skin(0x4d5740, .85), visor: skin(0x0c0f14, .08), tank: skin(0x7f898f, .42) };
let missileGeo;
/** Rudal pendek dengan empat sirip, menghadap -z. */
export function missile() {
  const g = new T.Group(), m = stuff();
  missileGeo ||= [[loft([[-1.76, .004, .004, 0], [-1.62, .045, .045, 0], [-1.38, .08, .08, 0], [-1.2, .09, .09, 0]], 0, { n: 16 }).geometry, 'dark'], [loft([[-1.2, .09, .09, 0], [0, .09, .09, 0], [1.25, .09, .09, 0], [1.3, .07, .07, 0]], 0, { n: 16, fine: 2 }).geometry, 'white'], ...[-.95, .55].map(z => [loft([[z, .0925, .0925, 0], [z + .07, .0925, .0925, 0]], 0, { n: 16, fine: 1 }).geometry, 'band']), [loft([[1.29, .066, .066, 0], [1.1, .02, .02, 0]], 0, { n: 12, fine: 1 }).geometry, 'black'],
    ...[[-.35, .75, .17], [.95, 1.28, .24]].flatMap(([a, b, r]) => [0, 1, 2, 3].map(i => { const f = foil([[.06, 0, a, b, .016], [r, 0, a + (b - a) * .55, b, .01]], 0, { n: 4 }).geometry; return [f, 'steel', i * Math.PI / 2 + Math.PI / 4]; }))];
  missileGeo.forEach(([q, k, r = 0]) => { const o = new T.Mesh(q, m[k]); o.rotation.z = r; g.add(o); }); return g;
}
/** Jet tempur bergaya Dassault Rafale: sayap delta, kanard di depannya, satu sirip tegak, dua mesin. Panjang 15,3 m, bentang 10,9 m, menghadap -z. */
export function jet() {
  panels(); if (!sky.env.value) light();
  const g = new T.Group(), m = stuff(), moving = [], add = (...o) => g.add(...o);
  /** Bidang kendali yang berputar pada engselnya. */
  const hinge = (mesh, x, y, z, kind, s) => { const h = new T.Group(); h.position.set(x, y, z); mesh.position.set(-x, -y, -z); h.add(mesh); g.add(h); moving.push({ h, kind, s }); };
  add(loft([[-7.62, .006, .006, -.24], [-7.35, .1, .095, -.225], [-6.8, .25, .235, -.18], [-6.1, .4, .375, -.11]], m.radome));
  add(loft([[-6.1, .4, .375, -.11], [-5.3, .52, .5, -.04], [-4.4, .62, .62, .02, 2.05], [-3.4, .7, .71, .05, 2.15], [-2.3, .82, .75, .05, 2.35], [-1.1, .98, .76, .03, 2.7], [.4, 1.12, .74, .02, 3], [2.2, 1.2, .7, .03, 3.1], [4, 1.18, .63, .05, 3], [5.4, 1.08, .55, .05, 2.8], [6.45, .98, .47, .04, 2.6], [6.5, .5, .3, .04, 2.4]], m.grey, { n: 64, fine: 8 }));
  add(loft([[-7.95, .012, .012, -.25], [-7.55, .016, .016, -.25]], m.steel, { n: 8, fine: 1 }));
  // Punggung di belakang kokpit sampai pangkal sirip.
  add(loft([[-2.7, .3, .3, .62], [-1.8, .4, .34, .66], [-.4, .42, .31, .64], [1.4, .36, .26, .6], [3.4, .25, .2, .56], [5, .16, .14, .52]], m.grey, { n: 36 }));
  // Kokpit: ruang gelap, kursi, penerbang, lalu kaca yang memantulkan langit.
  add(loft([[-5.1, .1, .05, .42], [-4.4, .36, .12, .52], [-3.2, .4, .13, .6], [-2.6, .3, .1, .62]], m.black, { n: 20 }));
  const ball = (r, x, y, z, k) => { const o = new T.Mesh(new T.SphereGeometry(r, 20, 14), m[k]); o.position.set(x, y, z); g.add(o); return o; }; ball(.16, 0, .9, -3.75, 'white'); ball(.145, 0, .885, -3.8, 'visor'); ball(.24, 0, .6, -3.7, 'suit'); const seat = new T.Mesh(new T.BoxGeometry(.36, .75, .14), m.dark); seat.position.set(0, .72, -3.38); seat.rotation.x = .3; add(seat);
  add(loft([[-5.35, .02, .02, .4], [-5, .2, .16, .47], [-4.4, .35, .38, .57], [-3.7, .41, .5, .63], [-3, .4, .46, .66], [-2.4, .34, .34, .66], [-1.95, .24, .2, .7]], m.glass, { n: 36 }));
  const bow = new T.Mesh(new T.RingGeometry(.365, .4, 40, 1, 0, Math.PI), m.dark); bow.position.set(0, .57, -4.42); bow.scale.set(.93, 1.02, 1); bow.rotation.x = -.38; add(bow);
  for (const s of [-1, 1]) {
    // Lubang udara di bawah bahu badan.
    add(loft([[-2.95, .3, .37, -.4, 2.6], [-2.9, .325, .395, -.4, 2.6], [-2, .39, .43, -.4, 2.8], [-.6, .44, .42, -.36, 3], [1, .44, .36, -.3, 3], [2.8, .34, .24, -.22, 2.6], [3.8, .15, .1, -.18]], m.grey, { x0: s * .78 }), loft([[-2.95, .3, .37, -.4, 2.6], [-2.6, .27, .34, -.4, 2.5], [-1.6, .16, .2, -.36], [-1.5, .01, .01, -.36]], m.black, { x0: s * .78, fine: 2 }));
    // Mesin: selongsong, kelopak nosel, dan ruang bakar yang dalam.
    add(loft([[5.6, .4, .4, .04], [6.35, .43, .43, .04], [6.42, .425, .425, .04]], m.dark, { x0: s * .56 }), loft([[6.4, .43, .43, .04], [6.7, .43, .43, .04], [7.1, .4, .4, .04], [7.55, .345, .345, .04], [7.62, .335, .335, .04]], m.metal, { x0: s * .56, n: 48 }), loft([[7.62, .335, .335, .04], [7.3, .32, .32, .04], [6.7, .3, .3, .04], [6.3, .28, .28, .04]], m.black, { x0: s * .56 }));
    const root = [[.62, .1, -2.75, 5.15, .5], [1.02, .02, -1.95, 5.18, .34], [1.35, -.03, -1.45, 5.18, .25], [2.4, -.06, -.03, 5.1, .19], [3.7, -.09, 1.72, 5, .13], [4.95, -.12, 3.4, 4.9, .075], [5.06, -.12, 3.62, 4.88, .02]].map(([x, ...r]) => [s * x, ...r]);
    add(foil(root, m.wing, { c1: .845, n: 14 }));
    const cut = (a, b) => { const at = x => { const i = Math.max(1, root.findIndex(r => Math.abs(r[0]) >= x)), p = root[i - 1], q = root[i], t = (x - Math.abs(p[0])) / (Math.abs(q[0]) - Math.abs(p[0])); return p.map((v, k) => v + (q[k] - v) * t); }; return [a, (a + b) / 2, b].map(at); };
    for (const [a, b] of [[1.16, 2.95], [3, 4.93]]) { const q = cut(a, b), c = q[1]; hinge(foil(q, m.wing, { c0: .86, n: 5 }), c[0], c[1], c[2] + (c[3] - c[2]) * .86, 'elevon', s); }
    hinge(foil([[.66, .36, -3.65, -1.95, .13], [.95, .38, -3.35, -1.8, .1], [2.45, .44, -1.98, -1.3, .045], [2.52, .44, -1.8, -1.28, .012]].map(([x, ...r]) => [s * x, ...r]), m.wing), s * .8, .37, -2.55, 'kanard', s);
    add(loft([[2.9, .02, .02, -.12], [3.2, .055, .055, -.12], [5.05, .055, .055, -.12], [5.2, .02, .02, -.12]], m.dark, { x0: s * 5.1, n: 12, fine: 3 })); const tip = missile(); tip.position.set(s * 5.27, -.12, 4); add(tip);
    const lamp = new T.Mesh(new T.SphereGeometry(.045, 10, 8), new T.MeshBasicMaterial({ color: s < 0 ? 0xff4136 : 0x3ddc6a })); lamp.position.set(s * 5.1, -.06, 3.1); add(lamp);
    // Tangki cadangan di bawah sayap.
    add(loft([[-1.3, .006, .006, -.98], [-.7, .16, .16, -.98], [.3, .25, .25, -.98], [2, .26, .26, -.98], [3.2, .17, .17, -.98], [4, .01, .01, -.98]], m.tank, { x0: s * 1.95, n: 28 }), foil([[s * 1.95, -.08, .3, 3, .09], [s * 1.95, -.8, .6, 2.9, .09]], m.tank, { tegak: true, n: 6 }));
  }
  const fin = [[0, .5, 1.9, 6.35, .3], [0, .8, 2.95, 6.4, .2], [0, 1.5, 3.9, 6.5, .16], [0, 2.9, 5.15, 6.72, .09], [0, 3.32, 5.62, 6.76, .06]];
  add(foil(fin, m.grey, { tegak: true, c1: .8, n: 12 })); const back = [fin[1], fin[2], fin[3]]; hinge(foil(back, m.grey, { tegak: true, c0: .803, n: 5 }), 0, 1.7, 5.95, 'kemudi', 1);
  add(loft([[5.2, .02, .02, 3.36], [5.6, .085, .1, 3.36], [6.7, .085, .1, 3.36], [6.95, .03, .03, 3.36]], m.radome, { n: 18 }), loft([[5.6, .03, .02, 1.05], [6, .1, .1, 1.05], [7, .09, .09, 1.05], [7.15, .03, .03, 1.05]], m.radome, { n: 18 }));
  add(loft([[-6.15, .012, .012, .62], [-6.05, .04, .04, .62], [-5.7, .045, .045, .6], [-5.1, .05, .05, .5], [-4.6, .06, .06, .34]], m.grey, { x0: .4, n: 14 }));
  const racks = [-1, 1].flatMap(s => [2.95, 3.95].map(x => { const o = missile(); o.position.set(s * x, -.46, 2.9); add(foil([[s * x, -.08, 2.1, 4, .07], [s * x, -.4, 2.2, 3.8, .07]], m.tank, { tegak: true, n: 5 }), o); return o; }));
  // Nyala: cakram redup di dalam nosel, dan semburan yang hanya muncul saat tenaga penuh.
  const glow = [], flames = [-1, 1].map(s => {
    const d = new T.Mesh(new T.CircleGeometry(.31, 28), new T.ShaderMaterial({ transparent: true, premultipliedAlpha: true, depthWrite: false, side: T.DoubleSide, uniforms: { k: { value: 0 } }, vertexShader: 'varying vec2 q; void main(){ q = position.xy / .31; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: 'uniform float k; varying vec2 q; void main(){ float r = length(q), a = (.1 + .9 * k) * (smoothstep(1., .55, r) * .8 + .4 * smoothstep(.12, .0, abs(r - .62))); gl_FragColor = vec4(mix(vec3(.75, .2, .05), vec3(1., .82, .62), k * (1. - r * .6)) * a + .012, 1.); }' })); d.position.set(s * .56, .04, 6.72); add(d); glow.push(d);
    const f = new T.Mesh(new T.CylinderGeometry(.3, .05, 1, 28, 24, true).translate(0, -.5, 0).rotateX(-Math.PI / 2), new T.ShaderMaterial({ transparent: true, premultipliedAlpha: true, depthWrite: false, side: T.DoubleSide, uniforms: { t: { value: 0 }, k: { value: 0 } },
      vertexShader: 'varying float z; varying vec3 n, v; uniform float t; void main(){ z = abs(position.z); vec3 p = position; p.xy *= 1. + .13 * cos(z * 34.) * (1. - z) + .03 * sin(t * 70. + z * 20.); vec4 m = modelViewMatrix * vec4(p, 1.); v = normalize(-m.xyz); n = normalize(normalMatrix * vec3(position.xy, 0.)); gl_Position = projectionMatrix * m; }',
      fragmentShader: 'uniform float t, k; varying float z; varying vec3 n, v; void main(){ float e = pow(abs(dot(normalize(n), v)), 1.6), d = .5 + .5 * cos(z * 34.), a = k * e * pow(1. - z, 1.3) * (.35 + .65 * d) * (.92 + .08 * sin(t * 90.)); gl_FragColor = vec4(mix(vec3(.72, .66, .95), vec3(1., .5, .18), smoothstep(0., .4, z)) * a, 0.); }' })); f.position.set(s * .56, .04, 7.45); add(f); return f;
  });
  g.rotation.order = 'YXZ'; let t = 0, power = 0; const at = { elevon: 0, kanard: 0, kemudi: 0 };
  return {
    group: g, racks, light,
    /** Tenaga mesin 0 sampai 1. Di atas 0,2 pembakar lanjut menyala. */
    burn(dt, k) { t += dt; power += (k - power) * Math.min(1, dt * 5); const f = Math.max(0, (power - .2) / .8); sky.heat.value = power; glow.forEach(d => { d.material.uniforms.k.value = power; }); flames.forEach(o => { o.visible = f > .02; o.material.uniforms.t.value = t; o.material.uniforms.k.value = f; o.scale.set(1, 1, 1.2 + f * 4.2); }); },
    /** Gerakkan bidang kendali: guling dan angguk antara -1 dan 1. */
    steer(dt, roll, pitch) { moving.forEach(o => { const to = o.kind === 'elevon' ? -roll * o.s * .28 - pitch * .3 : o.kind === 'kanard' ? pitch * .3 : 0; o.v = (o.v || 0) + (to - (o.v || 0)) * Math.min(1, dt * 7); if (o.kind === 'kemudi') o.h.rotation.y = (at.kemudi += (roll * .12 - at.kemudi) * Math.min(1, dt * 5)); else o.h.rotation.x = o.v; }); }
  };
}
/** Kursi lontar, dan parasut yang mengembang. Titik nolnya di kaki penerbang. */
export function chute() {
  const seat = new T.Group(), cloth = new T.Group(), dark = M(0x26303f), box = (w, h, d, x, y, z, m = dark) => { const o = new T.Mesh(new T.BoxGeometry(w, h, d), m); o.position.set(x, y, z); seat.add(o); };
  box(.52, .1, .5, 0, .72, .05); box(.52, 1.1, .12, 0, 1.25, .36); box(.4, .2, .16, 0, 1.75, .36, M(0xd7263d)); box(.08, .5, .08, -.24, .5, .36); box(.08, .5, .08, .24, .5, .36);
  const n = 24, R = 3.4, warna = [M(0xf26a1b, { side: T.DoubleSide }), M(0xf6f4ee, { side: T.DoubleSide })];
  for (let i = 0; i < n; i++) cloth.add(new T.Mesh(new T.SphereGeometry(R, 3, 10, i / n * Math.PI * 2, Math.PI * 2 / n, .06, 1.35).scale(1, .62, 1).translate(0, 5.2, 0), warna[i % 2]));
  const line = new T.MeshBasicMaterial({ color: 0xe8e4da });
  for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2, x = Math.cos(a) * 3.3, z = Math.sin(a) * 3.3, y = 4.15, l = Math.hypot(x, z, y), o = new T.Group(), c = new T.Mesh(new T.CylinderGeometry(.012, .012, l, 4).translate(0, l / 2, 0), line); c.rotation.x = Math.atan2(Math.hypot(x, z), y); o.rotation.y = Math.atan2(x, z); o.position.y = 1.5; o.add(c); cloth.add(o); }
  seat.visible = cloth.visible = false;
  return { seat, cloth };
}
